import { notFound } from "next/navigation";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { DrawStatusClient } from "./draw-status-client";
import {
  getDraw,
  getMembersByIds,
  getPushTokens,
  isOrganizer,
  listFamilyGroups,
  listParticipants,
} from "@/lib/db";

const STATUS_LABEL: Record<string, string> = {
  pending: "Setting up",
  in_progress: "Active",
  complete: "Done",
};

const STATUS_VARIANT: Record<string, "default" | "warning" | "secondary"> = {
  pending: "secondary",
  in_progress: "warning",
  complete: "default",
};

export default async function DrawStatusPage({
  params,
}: {
  params: Promise<{ token: string; drawId: string }>;
}) {
  const { token, drawId } = await params;
  if (!isOrganizer(token)) notFound();

  const draw = await getDraw(drawId);
  if (!draw) notFound();

  const participants = await listParticipants(drawId);
  const memberIds = participants.map((p) => p.family_member_id);

  if (memberIds.length === 0) {
    return (
      <div className="max-w-lg mx-auto px-4 py-8 space-y-6">
        <Link
          href={`/organizer/${token}`}
          className="flex items-center gap-1 text-sm"
          style={{ color: "rgba(184, 208, 240, 0.6)" }}
        >
          <ChevronLeft size={16} /> Back
        </Link>
        <h1 className="text-2xl font-extrabold text-white">{draw.name}</h1>
        <p style={{ color: "rgba(184, 208, 240, 0.4)", fontSize: 14 }}>
          No participants yet.
        </p>
      </div>
    );
  }

  // Readiness lives on family members; names were copied onto participants at draw time
  const [members, groups, pushTokens] = await Promise.all([
    getMembersByIds(memberIds),
    listFamilyGroups(),
    getPushTokens(memberIds),
  ]);

  const memberMap = Object.fromEntries(members.map((m) => [m.id, m]));
  const groupMap = Object.fromEntries(groups.map((g) => [g.id, g.name]));

  const appUrl = process.env.APP_URL ?? "http://localhost:3000";

  const participantRows = participants.map((p) => {
    const member = memberMap[p.family_member_id];
    return {
      id: p.id,
      token: p.token,
      name: p.name,
      familyGroup: member?.family_group_id ? (groupMap[member.family_group_id] ?? null) : null,
      hasInstalled: member?.has_installed ?? false,
      hasNotifications: member?.has_notifications ?? false,
      hasRevealed: p.has_revealed,
      hasFcmToken: pushTokens.has(p.family_member_id),
    };
  });

  return (
    <div className="max-w-lg mx-auto px-4 py-8 space-y-6">
      <Link
        href={`/organizer/${token}`}
        className="flex items-center gap-1 text-sm"
        style={{ color: "rgba(184, 208, 240, 0.6)" }}
      >
        <ChevronLeft size={16} /> Back
      </Link>

      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-extrabold text-white">{draw.name}</h1>
        <Badge variant={STATUS_VARIANT[draw.status] ?? "secondary"}>
          {STATUS_LABEL[draw.status] ?? draw.status}
        </Badge>
      </div>

      <DrawStatusClient
        organizerToken={token}
        drawId={drawId}
        drawName={draw.name}
        participants={participantRows}
        appUrl={appUrl}
      />
    </div>
  );
}
