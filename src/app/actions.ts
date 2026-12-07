"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import * as db from "@/lib/db";
import { sendPushNotification } from "@/lib/firebase/admin";

const appUrl = () => process.env.APP_URL ?? "http://localhost:3000";

/** Dead token (app removed / permission revoked): forget it so the organizer
 *  sees the person as needing to turn notifications back on. */
async function forgetPushToken(memberId: string) {
  await db.deletePushToken(memberId);
  await db.updateMemberFlags(memberId, { has_notifications: false });
}

/** Sends the "your Secret Santa is ready" push to each participant with a token. */
async function notifyParticipants(participants: db.Participant[]) {
  const tokens = await db.getPushTokens(participants.map((p) => p.family_member_id));
  await Promise.all(
    participants
      .filter((p) => tokens.has(p.family_member_id))
      .map(async (p) => {
        const result = await sendPushNotification(tokens.get(p.family_member_id)!, {
          title: "🎅 Your Secret Santa is ready!",
          body: "Tap to see who you got",
          url: `${appUrl()}/p/${p.token}`,
        });
        if (result === "invalid-token") await forgetPushToken(p.family_member_id);
      })
  );
  return tokens.size;
}

// ── Family groups ─────────────────────────────────────────────

export async function addFamilyGroup(organizerToken: string, formData: FormData) {
  if (!db.isOrganizer(organizerToken)) return { error: "Not authorised." };
  const name = (formData.get("name") as string | null)?.trim();
  if (!name) return { error: "Group name is required." };

  const result = await db.addFamilyGroup(name);
  revalidatePath(`/organizer/${organizerToken}/family`);
  return result;
}

export async function removeFamilyGroup(organizerToken: string, groupId: string) {
  if (!db.isOrganizer(organizerToken)) return;
  await db.removeFamilyGroup(groupId);
  revalidatePath(`/organizer/${organizerToken}/family`);
}

// ── Family members ───────────────────────────────────────────

export async function addFamilyMember(organizerToken: string, formData: FormData) {
  if (!db.isOrganizer(organizerToken)) return { error: "Not authorised." };
  const name = (formData.get("name") as string | null)?.trim();
  const familyGroupId = (formData.get("family_group_id") as string | null) || null;
  if (!name) return { error: "Name is required." };

  await db.addFamilyMember(name, familyGroupId);
  revalidatePath(`/organizer/${organizerToken}`, "layout");
  return { error: null };
}

export async function removeFamilyMember(organizerToken: string, memberId: string) {
  if (!db.isOrganizer(organizerToken)) return;
  await db.removeFamilyMember(memberId);
  revalidatePath(`/organizer/${organizerToken}`, "layout");
}

// ── Draws ────────────────────────────────────────────────────

export async function triggerDraw(
  organizerToken: string,
  drawName: string,
  selectedMemberIds: string[]
) {
  if (!db.isOrganizer(organizerToken)) return { error: "Not authorised." };
  if (!drawName?.trim()) return { error: "Give this Secret Santa a name." };
  if (selectedMemberIds.length < 2) return { error: "Select at least 2 participants." };

  let created: Awaited<ReturnType<typeof db.createDraw>>;
  try {
    created = await db.createDraw(drawName.trim(), selectedMemberIds);
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    return { error: `Draw failed: ${message}` };
  }

  await notifyParticipants(created.participants);

  revalidatePath(`/organizer/${organizerToken}`, "layout");
  redirect(`/organizer/${organizerToken}/draws/${created.draw.id}`);
}

// ── Personal pages (/m/[token], /p/[token]) ──────────────────
// Readiness lives on family members — set once, persists across draws.

export async function markRevealed(participantToken: string) {
  const p = await db.getParticipantByToken(participantToken);
  if (p && !p.has_revealed) await db.markParticipantRevealed(p.id);
}

/** Called when the app is opened from the home screen (or the browser reports an install). */
export async function markMemberInstalled(memberToken: string) {
  const m = await db.getMemberByToken(memberToken);
  if (m && !m.has_installed) await db.updateMemberFlags(m.id, { has_installed: true });
}

/** The phone offered to install the app again, so it was removed — clear 📲. */
export async function markMemberUninstalled(memberToken: string) {
  const m = await db.getMemberByToken(memberToken);
  if (m?.has_installed) {
    await db.updateMemberFlags(m.id, { has_installed: false });
    await db.addSetupEvent(m, "uninstall_detected", {});
  }
}

/** 🔔 is only set once there's a push token, so it means "we can actually reach them". */
export async function saveMemberFcmToken(memberToken: string, fcmToken: string) {
  const m = await db.getMemberByToken(memberToken);
  if (!m || !fcmToken) return;
  await db.savePushToken(m.id, fcmToken);
  if (!m.has_notifications) await db.updateMemberFlags(m.id, { has_notifications: true });
}

/** Logs what a setup tap did on the person's phone. Never throws. */
export async function logSetupEvent(
  memberToken: string,
  event: string,
  detail: Record<string, string | number | boolean | null>
) {
  try {
    const m = await db.getMemberByToken(memberToken);
    if (m) await db.addSetupEvent(m, event.slice(0, 40), detail);
  } catch {
    // Logging must never get in the way.
  }
}

// ── Notifications ────────────────────────────────────────────

export async function resendNotification(organizerToken: string, participantToken: string) {
  if (!db.isOrganizer(organizerToken)) return { error: "Not authorised." };

  const p = await db.getParticipantByToken(participantToken);
  if (!p) return { error: "Participant not found." };
  const draw = await db.getDraw(p.draw_id);
  if (!draw) return { error: "Draw not found." };

  const sent = await notifyParticipants([p]);
  if (sent === 0) return { error: "This person hasn't enabled notifications." };
  return { error: null };
}

export async function remindAll(organizerToken: string, drawId: string) {
  if (!db.isOrganizer(organizerToken)) return { error: "Not authorised." };

  const draw = await db.getDraw(drawId);
  if (!draw) return { error: "Draw not found." };

  const participants = await db.listParticipants(drawId);
  const sent = await notifyParticipants(participants);
  if (sent === 0) return { error: "No one has enabled notifications yet." };
  return { error: null };
}

export async function sendTestNotification(organizerToken: string, memberId: string) {
  if (!db.isOrganizer(organizerToken)) return { error: "Not authorised." };

  const [member] = await db.getMembersByIds([memberId]);
  if (!member) return { error: "Family member not found." };
  const fcmToken = (await db.getPushTokens([memberId])).get(memberId);
  if (!fcmToken) return { error: `${member.name} hasn't turned on notifications yet.` };

  const result = await sendPushNotification(fcmToken, {
    title: "🎄 Test from Secret Santa",
    body: "Notifications are working! You'll get one like this when the draw happens.",
    url: `${appUrl()}/m/${member.token}`,
  });
  if (result === "invalid-token") {
    await forgetPushToken(memberId);
    revalidatePath(`/organizer/${organizerToken}`, "layout");
    return {
      error: `${member.name}'s notifications stopped working. Ask them to open their link again.`,
    };
  }
  if (result === "failed") return { error: "Couldn't send. Try again in a minute." };
  return { error: null };
}

export async function deleteDraw(organizerToken: string, drawId: string) {
  if (!db.isOrganizer(organizerToken)) return;
  await db.deleteDraw(drawId);
  revalidatePath(`/organizer/${organizerToken}`, "layout");
  redirect(`/organizer/${organizerToken}`);
}
