"use client";

import { useTransition, useState } from "react";
import { Button } from "@/components/ui/button";
import { Bell, Copy, Trash2 } from "lucide-react";
import { resendNotification, remindAll, deleteDraw } from "@/app/actions";

export interface ParticipantRow {
  id: string;
  token: string;
  name: string;
  familyGroup: string | null;
  hasInstalled: boolean;
  hasNotifications: boolean;
  hasRevealed: boolean;
  hasFcmToken: boolean;
}

interface Props {
  organizerToken: string;
  drawId: string;
  drawName: string;
  participants: ParticipantRow[];
  appUrl: string;
}

export function DrawStatusClient({
  organizerToken,
  drawId,
  drawName,
  participants,
  appUrl,
}: Props) {
  const totalInstalled = participants.filter((p) => p.hasInstalled).length;
  const totalNotifs = participants.filter((p) => p.hasNotifications).length;
  const totalRevealed = participants.filter((p) => p.hasRevealed).length;
  const reachable = participants.filter((p) => p.hasFcmToken).length;
  const n = participants.length;

  const [remindPending, startRemind] = useTransition();
  const [remindError, setRemindError] = useState<string | null>(null);

  const [deletePending, startDelete] = useTransition();

  function handleDelete() {
    const ok = window.confirm(
      `Delete "${drawName}"? Everyone's match and reveal link for this draw will be gone. This can't be undone.`
    );
    if (ok) startDelete(() => deleteDraw(organizerToken, drawId));
  }

  function handleRemindAll() {
    startRemind(async () => {
      const result = await remindAll(organizerToken, drawId);
      setRemindError(result?.error ?? null);
    });
  }

  return (
    <div className="space-y-6">
      {/* Summary stats */}
      <div className="grid grid-cols-3 gap-3 text-center">
        <StatCard emoji="📲" label="Installed" value={totalInstalled} total={n} />
        <StatCard emoji="🔔" label="Notifications on" value={totalNotifs} total={n} />
        <StatCard emoji="👀" label="Seen their match" value={totalRevealed} total={n} />
      </div>

      {/* Remind all */}
      <div className="space-y-1">
        <Button
          variant="destructive"
          className="w-full"
          onClick={handleRemindAll}
          disabled={remindPending}
        >
          <Bell size={15} />
          {remindPending ? "Sending…" : `Send the "ready" notification again (${reachable})`}
        </Button>
        <p className="text-xs text-center" style={{ color: "rgba(184, 208, 240, 0.5)" }}>
          Sends “🎅 Your Secret Santa is ready! Tap to see who you got” to the {reachable}{" "}
          {reachable === 1 ? "person" : "people"} with notifications on. Everyone else needs their
          link sent by you (Copy link below).
        </p>
        {remindError && (
          <p className="text-xs text-center" style={{ color: "#FF8A8A" }}>
            {remindError}
          </p>
        )}
      </div>

      {/* Participant list */}
      <ul className="space-y-2">
        {participants.map((p) => (
          <ParticipantItem
            key={p.id}
            participant={p}
            organizerToken={organizerToken}
            appUrl={appUrl}
            drawName={drawName}
          />
        ))}
      </ul>

      {/* Delete — mainly for clearing out test draws */}
      <button
        onClick={handleDelete}
        disabled={deletePending}
        className="w-full flex items-center justify-center gap-2 py-2 text-sm"
        style={{ color: "rgba(255, 138, 138, 0.8)" }}
      >
        <Trash2 size={14} />
        {deletePending ? "Deleting…" : "Delete this draw"}
      </button>
    </div>
  );
}

function StatCard({
  emoji,
  label,
  value,
  total,
}: {
  emoji: string;
  label: string;
  value: number;
  total: number;
}) {
  return (
    <div
      className="text-center space-y-1 px-3 py-3"
      style={{
        background: "rgba(184, 208, 240, 0.10)",
        border: "1px solid rgba(184, 208, 240, 0.15)",
        borderRadius: 14,
      }}
    >
      <p className="text-xl">{emoji}</p>
      <p className="font-extrabold text-white leading-none" style={{ fontSize: 22 }}>
        {value}
        <span style={{ fontSize: 13, fontWeight: 500, color: "rgba(184, 208, 240, 0.4)" }}>
          /{total}
        </span>
      </p>
      <p style={{ fontSize: 11, color: "rgba(184, 208, 240, 0.4)" }}>{label}</p>
    </div>
  );
}

function ParticipantItem({
  participant: p,
  organizerToken,
  appUrl,
  drawName,
}: {
  participant: ParticipantRow;
  organizerToken: string;
  appUrl: string;
  drawName: string;
}) {
  const [pending, startTransition] = useTransition();
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const link = `${appUrl}/p/${p.token}`;

  function handleCopy() {
    navigator.clipboard.writeText(link).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  function handleResend() {
    setError(null);
    startTransition(async () => {
      const result = await resendNotification(organizerToken, p.token);
      if (result?.error) setError(result.error);
    });
  }

  // Status indicator dots
  const indicators = [
    { active: p.hasInstalled, title: "Added to home screen", activeLabel: "📲", inactiveLabel: "📲" },
    { active: p.hasNotifications, title: "Notifications on", activeLabel: "🔔", inactiveLabel: "🔔" },
    { active: p.hasRevealed, title: "Seen their match", activeLabel: "👀", inactiveLabel: "👀" },
  ];

  return (
    <li
      className="px-4 py-3 space-y-2"
      style={{
        background: "rgba(184, 208, 240, 0.10)",
        border: "1px solid rgba(184, 208, 240, 0.15)",
        borderRadius: 14,
      }}
    >
      <div className="flex items-center justify-between gap-3">
        {/* Avatar + name */}
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="flex items-center justify-center shrink-0 font-bold"
            style={{
              width: 36,
              height: 36,
              borderRadius: "50%",
              background: "rgba(184, 208, 240, 0.08)",
              color: "rgba(184, 208, 240, 0.3)",
              fontSize: 14,
            }}
          >
            {p.name[0]?.toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-white truncate">{p.name}</p>
            {p.familyGroup && (
              <p style={{ fontSize: 12, color: "rgba(184, 208, 240, 0.4)" }}>
                {p.familyGroup}
              </p>
            )}
          </div>
        </div>

        {/* Status indicators */}
        <div className="flex items-center gap-2 shrink-0">
          {indicators.map(({ active, title, activeLabel, inactiveLabel }) => (
            <span
              key={title}
              title={title}
              style={{ fontSize: 14, opacity: active ? 1 : 0.25 }}
            >
              {active ? activeLabel : inactiveLabel}
            </span>
          ))}
        </div>
      </div>

      {/* Action button */}
      <div className="flex gap-2">
        {p.hasFcmToken ? (
          <Button
            size="sm"
            variant="secondary"
            className="flex-1"
            onClick={handleResend}
            disabled={pending}
          >
            <Bell size={13} />
            {pending ? "Sending…" : `Send ${p.name} the "ready" notification again`}
          </Button>
        ) : (
          <Button
            size="sm"
            variant="outline"
            className="flex-1"
            onClick={handleCopy}
          >
            <Copy size={13} />
            {copied ? "Copied! Paste it in WhatsApp" : `No notifications: copy ${p.name}'s link to send`}
          </Button>
        )}
      </div>

      {error && (
        <p className="text-xs" style={{ color: "#FF8A8A" }}>
          {error}
        </p>
      )}
    </li>
  );
}
