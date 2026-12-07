// All database access lives here (Firestore via the Admin SDK, server-only).
// Field names are snake_case so pages and components can use rows as-is.
//
// Collections:
//   familyGroups/{id}   name
//   familyMembers/{id}  name, family_group_id, token, has_installed, has_notifications
//   pushTokens/{memberId}  fcm_token   (one per member; set() overwrites, so refreshes always save)
//   draws/{id}          name, status
//   participants/{id}   draw_id, family_member_id, token, name, receiver_id, receiver_name, has_revealed
//   setupEvents/{id}    member_id, name, event, detail, at   (what happened on each setup tap)
//
// Names are copied onto participants when a draw runs, so a draw keeps working
// even if someone is later removed from the family roster.

import { randomUUID, timingSafeEqual } from "node:crypto";
import { getFirestore, type DocumentSnapshot } from "firebase-admin/firestore";
import { getAdminApp } from "@/lib/firebase/admin";
import { performDraw } from "@/lib/draw";

export interface FamilyGroup {
  id: string;
  name: string;
  created_at: string;
}

export interface FamilyMember {
  id: string;
  name: string;
  family_group_id: string | null;
  token: string;
  has_installed: boolean;
  has_notifications: boolean;
  created_at: string;
}

export interface Draw {
  id: string;
  name: string;
  status: "in_progress" | "complete";
  created_at: string;
}

export interface Participant {
  id: string;
  draw_id: string;
  family_member_id: string;
  token: string;
  name: string;
  receiver_id: string;
  receiver_name: string;
  has_revealed: boolean;
  created_at: string;
}

function db() {
  return getFirestore(getAdminApp());
}

const col = {
  groups: () => db().collection("familyGroups"),
  members: () => db().collection("familyMembers"),
  pushTokens: () => db().collection("pushTokens"),
  draws: () => db().collection("draws"),
  participants: () => db().collection("participants"),
  setupEvents: () => db().collection("setupEvents"),
};

function row<T>(snap: DocumentSnapshot): T {
  return { id: snap.id, ...snap.data() } as T;
}

const byName = (a: { name: string }, b: { name: string }) =>
  a.name.localeCompare(b.name);

// ── Organizer ────────────────────────────────────────────────
// Single organizer: their token is the ORGANIZER_TOKEN env var.

export function isOrganizer(token: string): boolean {
  const expected = process.env.ORGANIZER_TOKEN;
  if (!expected || !token) return false;
  const a = Buffer.from(token);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

// ── Family groups ────────────────────────────────────────────

export async function listFamilyGroups(): Promise<FamilyGroup[]> {
  const snap = await col.groups().get();
  return snap.docs.map((d) => row<FamilyGroup>(d)).sort(byName);
}

export async function addFamilyGroup(name: string): Promise<{ error: string | null }> {
  const existing = await col.groups().where("name", "==", name).limit(1).get();
  if (!existing.empty) return { error: "A group with that name already exists." };
  await col.groups().add({ name, created_at: new Date().toISOString() });
  return { error: null };
}

export async function removeFamilyGroup(groupId: string) {
  const members = await col.members().where("family_group_id", "==", groupId).get();
  const batch = db().batch();
  members.docs.forEach((d) => batch.update(d.ref, { family_group_id: null }));
  batch.delete(col.groups().doc(groupId));
  await batch.commit();
}

// ── Family members ───────────────────────────────────────────

export async function listFamilyMembers(): Promise<FamilyMember[]> {
  const snap = await col.members().get();
  return snap.docs.map((d) => row<FamilyMember>(d)).sort(byName);
}

export async function getMembersByIds(ids: string[]): Promise<FamilyMember[]> {
  if (ids.length === 0) return [];
  const snaps = await db().getAll(...ids.map((id) => col.members().doc(id)));
  return snaps.filter((s) => s.exists).map((s) => row<FamilyMember>(s));
}

export async function getMemberByToken(token: string): Promise<FamilyMember | null> {
  if (!token) return null;
  const snap = await col.members().where("token", "==", token).limit(1).get();
  return snap.empty ? null : row<FamilyMember>(snap.docs[0]);
}

export async function addFamilyMember(name: string, familyGroupId: string | null) {
  await col.members().add({
    name,
    family_group_id: familyGroupId,
    token: randomUUID(),
    has_installed: false,
    has_notifications: false,
    created_at: new Date().toISOString(),
  });
}

export async function removeFamilyMember(memberId: string) {
  const batch = db().batch();
  batch.delete(col.members().doc(memberId));
  batch.delete(col.pushTokens().doc(memberId));
  await batch.commit();
}

export async function updateMemberFlags(
  memberId: string,
  flags: Partial<Pick<FamilyMember, "has_installed" | "has_notifications">>
) {
  try {
    await col.members().doc(memberId).update(flags);
  } catch {
    // Member was removed from the roster — nothing to update.
  }
}

// ── Push tokens ──────────────────────────────────────────────

export async function savePushToken(memberId: string, fcmToken: string) {
  await col.pushTokens().doc(memberId).set({
    fcm_token: fcmToken,
    updated_at: new Date().toISOString(),
  });
}

/** Map of family member id → FCM token, for members that have one. */
export async function getPushTokens(memberIds: string[]): Promise<Map<string, string>> {
  const result = new Map<string, string>();
  if (memberIds.length === 0) return result;
  const snaps = await db().getAll(...memberIds.map((id) => col.pushTokens().doc(id)));
  for (const s of snaps) {
    const token = s.get("fcm_token");
    if (s.exists && typeof token === "string") result.set(s.id, token);
  }
  return result;
}

export async function deletePushToken(memberId: string) {
  await col.pushTokens().doc(memberId).delete();
}

// ── Draws ────────────────────────────────────────────────────

export async function listDraws(): Promise<Draw[]> {
  const snap = await col.draws().get();
  return snap.docs
    .map((d) => row<Draw>(d))
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export async function getDraw(drawId: string): Promise<Draw | null> {
  if (!drawId) return null;
  const snap = await col.draws().doc(drawId).get();
  return snap.exists ? row<Draw>(snap) : null;
}

/**
 * Runs the draw in memory first, then writes the draw and every participant
 * (with their receiver) in one atomic batch — a failed draw leaves nothing behind.
 * Throws if the family groups make a valid draw impossible.
 */
export async function createDraw(
  name: string,
  memberIds: string[]
): Promise<{ draw: Draw; participants: Participant[] }> {
  const members = await getMembersByIds(memberIds);
  if (members.length < 2) throw new Error("Select at least 2 participants.");

  const pairs = performDraw(
    members.map((m) => ({ id: m.id, constraintGroup: m.family_group_id }))
  );

  const now = new Date().toISOString();
  const drawRef = col.draws().doc();
  const draw: Draw = { id: drawRef.id, name, status: "in_progress", created_at: now };

  // One participant doc per member, created up front so receivers can reference them.
  const refByMember = new Map(members.map((m) => [m.id, col.participants().doc()]));
  const memberById = new Map(members.map((m) => [m.id, m]));

  const participants: Participant[] = pairs.map(({ giverId, receiverId }) => ({
    id: refByMember.get(giverId)!.id,
    draw_id: drawRef.id,
    family_member_id: giverId,
    token: randomUUID(),
    name: memberById.get(giverId)!.name,
    receiver_id: refByMember.get(receiverId)!.id,
    receiver_name: memberById.get(receiverId)!.name,
    has_revealed: false,
    created_at: now,
  }));

  const batch = db().batch();
  batch.set(drawRef, { name: draw.name, status: draw.status, created_at: draw.created_at });
  for (const p of participants) {
    const { id, ...data } = p;
    batch.set(col.participants().doc(id), data);
  }
  await batch.commit();

  return { draw, participants };
}

/** Deletes a draw and all its participants (used to clear out test draws). */
export async function deleteDraw(drawId: string) {
  const participants = await col.participants().where("draw_id", "==", drawId).get();
  const batch = db().batch();
  participants.docs.forEach((d) => batch.delete(d.ref));
  batch.delete(col.draws().doc(drawId));
  await batch.commit();
}

// ── Participants ─────────────────────────────────────────────

/** The member's participant record in the active (in-progress) draw, if there is one. */
export async function getActiveParticipantForMember(
  memberId: string
): Promise<Participant | null> {
  const snap = await col.participants().where("family_member_id", "==", memberId).get();
  const newestFirst = snap.docs
    .map((d) => row<Participant>(d))
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
  for (const p of newestFirst) {
    const draw = await getDraw(p.draw_id);
    if (draw?.status === "in_progress") return p;
  }
  return null;
}

export async function listParticipants(drawId: string): Promise<Participant[]> {
  const snap = await col.participants().where("draw_id", "==", drawId).get();
  return snap.docs.map((d) => row<Participant>(d)).sort(byName);
}

export async function getParticipantByToken(token: string): Promise<Participant | null> {
  if (!token) return null;
  const snap = await col.participants().where("token", "==", token).limit(1).get();
  return snap.empty ? null : row<Participant>(snap.docs[0]);
}

export async function markParticipantRevealed(participantId: string) {
  await col.participants().doc(participantId).update({ has_revealed: true });
}

// ── Setup log ────────────────────────────────────────────────

/** Records what happened when someone tapped a setup button (for troubleshooting). */
export async function addSetupEvent(
  member: FamilyMember,
  event: string,
  detail: Record<string, string | number | boolean | null>
) {
  await col.setupEvents().add({
    member_id: member.id,
    name: member.name,
    event,
    detail,
    at: new Date().toISOString(),
  });
}
