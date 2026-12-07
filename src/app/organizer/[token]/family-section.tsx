"use client";

import { useActionState, useRef, useState, useTransition } from "react";
import {
  addFamilyMember,
  removeFamilyMember,
  addFamilyGroup,
  removeFamilyGroup,
  sendTestNotification,
} from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Plus, X, Copy, Bell } from "lucide-react";
import type { FamilyMember, FamilyGroup } from "@/lib/db";


const sectionLabelStyle: React.CSSProperties = {
  fontSize: 11,
  fontWeight: 600,
  textTransform: "uppercase",
  letterSpacing: "1.5px",
  color: "rgba(184, 208, 240, 0.4)",
};

const cardStyle: React.CSSProperties = {
  background: "rgba(184, 208, 240, 0.10)",
  border: "1px solid rgba(184, 208, 240, 0.15)",
  borderRadius: 14,
  padding: "14px 16px",
};

const smallButtonStyle: React.CSSProperties = {
  background: "rgba(184, 208, 240, 0.08)",
  border: "1px solid rgba(184, 208, 240, 0.10)",
  color: "rgba(184, 208, 240, 0.5)",
};

const dividerStyle: React.CSSProperties = {
  height: 1,
  background: "rgba(184, 208, 240, 0.06)",
  margin: "24px 0",
};

export function FamilySection({
  members,
  groups,
  organizerToken,
  appUrl,
  reachableIds,
}: {
  members: FamilyMember[];
  groups: FamilyGroup[];
  organizerToken: string;
  appUrl: string;
  reachableIds: string[];
}) {
  return (
    <div className="space-y-0">
      <FamilyGroupsSection groups={groups} organizerToken={organizerToken} />
      <div style={dividerStyle} />
      <FamilyMembersSection
        members={members}
        groups={groups}
        organizerToken={organizerToken}
        appUrl={appUrl}
        reachableIds={reachableIds}
      />
    </div>
  );
}

// ── Family Groups ─────────────────────────────────────────────

function FamilyGroupsSection({
  groups,
  organizerToken,
}: {
  groups: FamilyGroup[];
  organizerToken: string;
}) {
  const formRef = useRef<HTMLFormElement>(null);

  const [state, action, pending] = useActionState(
    async (_prev: { error: string | null }, formData: FormData) => {
      const result = await addFamilyGroup(organizerToken, formData);
      if (!result.error) formRef.current?.reset();
      return result;
    },
    { error: null }
  );

  return (
    <div className="space-y-3">
      <p style={sectionLabelStyle}>Family Groups</p>
      <p style={{ fontSize: 12, color: "rgba(184, 208, 240, 0.4)" }}>
        People in the same group won&apos;t be drawn for each other.
      </p>

      <form ref={formRef} action={action} className="flex gap-2">
        <Input
          name="name"
          placeholder="e.g. The Smiths"
          required
          className="flex-1"
        />
        <Button type="submit" disabled={pending} variant="secondary" className="gap-1">
          <Plus size={14} />
          {pending ? "Adding…" : "Add"}
        </Button>
      </form>

      {state?.error && (
        <p className="text-sm" style={{ color: "#FF8A8A" }}>
          {state.error}
        </p>
      )}

      {groups.length > 0 && (
        <ul className="space-y-2">
          {groups.map((group) => (
            <GroupRow key={group.id} group={group} organizerToken={organizerToken} />
          ))}
        </ul>
      )}
    </div>
  );
}

function GroupRow({
  group,
  organizerToken,
}: {
  group: FamilyGroup;
  organizerToken: string;
}) {
  const [pending, startTransition] = useTransition();

  return (
    <li
      className={`flex items-center justify-between transition-opacity ${pending ? "opacity-50" : ""}`}
      style={cardStyle}
    >
      <span className="text-sm font-medium text-white">{group.name}</span>
      <button
        onClick={() =>
          startTransition(() => removeFamilyGroup(organizerToken, group.id))
        }
        disabled={pending}
        className="transition-colors"
        style={{ color: "rgba(184, 208, 240, 0.4)" }}
        aria-label={`Remove ${group.name}`}
      >
        <X size={16} />
      </button>
    </li>
  );
}

// ── Family Members ────────────────────────────────────────────

function FamilyMembersSection({
  members,
  groups,
  organizerToken,
  appUrl,
  reachableIds,
}: {
  members: FamilyMember[];
  groups: FamilyGroup[];
  organizerToken: string;
  appUrl: string;
  reachableIds: string[];
}) {
  const formRef = useRef<HTMLFormElement>(null);

  const [state, action, pending] = useActionState(
    async (_prev: { error: string | null }, formData: FormData) => {
      const result = await addFamilyMember(organizerToken, formData);
      if (!result.error) formRef.current?.reset();
      return result;
    },
    { error: null }
  );

  return (
    <div className="space-y-4">
      <p style={sectionLabelStyle}>Family Members</p>

      {members.length > 0 && <ReadySummary members={members} />}

      {/* Add member form card */}
      <div style={cardStyle}>
        <p className="text-sm font-semibold text-white mb-3">Add a member</p>
        <form ref={formRef} action={action} className="space-y-3">
          <div className="space-y-1.5">
            <Label
              htmlFor="name"
              style={{ fontSize: 12, color: "rgba(184, 208, 240, 0.6)" }}
            >
              Name
            </Label>
            <Input id="name" name="name" placeholder="e.g. Sarah" required />
          </div>
          {groups.length > 0 && (
            <div className="space-y-1.5">
              <Label
                htmlFor="family_group_id"
                style={{ fontSize: 12, color: "rgba(184, 208, 240, 0.6)" }}
              >
                Family group (optional)
              </Label>
              <select
                id="family_group_id"
                name="family_group_id"
                className="w-full text-sm text-white rounded-[8px] px-3 py-2 outline-none focus:ring-2"
                style={{
                  background: "rgba(184, 208, 240, 0.10)",
                  border: "1px solid rgba(184, 208, 240, 0.14)",
                  color: "white",
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  ["--ring-color" as any]: "rgba(184, 208, 240, 0.15)",
                }}
              >
                <option value="" style={{ background: "#0A1324" }}>
                  No group
                </option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id} style={{ background: "#0A1324" }}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          {state?.error && (
            <p className="text-sm" style={{ color: "#FF8A8A" }}>
              {state.error}
            </p>
          )}
          <Button type="submit" className="w-full gap-2" disabled={pending}>
            <Plus size={15} />
            {pending ? "Adding…" : "Add member"}
          </Button>
        </form>
      </div>

      {members.length > 0 && (
        <ul className="space-y-2">
          {members.map((member) => (
            <MemberRow
              key={member.id}
              member={member}
              groups={groups}
              organizerToken={organizerToken}
              appUrl={appUrl}
              reachable={reachableIds.includes(member.id)}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function ReadySummary({ members }: { members: FamilyMember[] }) {
  const ready = members.filter((m) => m.has_installed && m.has_notifications).length;
  const allReady = ready === members.length;
  return (
    <div
      style={{
        ...cardStyle,
        background: allReady ? "rgba(107, 203, 119, 0.12)" : cardStyle.background,
      }}
    >
      <p className="text-sm font-semibold text-white">
        {ready} of {members.length} ready
      </p>
      <p style={{ fontSize: 12, color: "rgba(184, 208, 240, 0.5)" }}>
        {allReady
          ? "Everyone has the app and notifications on."
          : "Ready means 📲 app on their home screen and 🔔 notifications on. Their personal page keeps showing them how until both are done."}
      </p>
    </div>
  );
}

function MemberRow({
  member,
  groups,
  organizerToken,
  appUrl,
  reachable,
}: {
  member: FamilyMember;
  groups: FamilyGroup[];
  organizerToken: string;
  appUrl: string;
  reachable: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [copied, setCopied] = useState(false);
  const [testPending, startTest] = useTransition();
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  function handleTest() {
    setTestResult(null);
    startTest(async () => {
      const result = await sendTestNotification(organizerToken, member.id);
      setTestResult(
        result.error
          ? { ok: false, message: result.error }
          : { ok: true, message: `Sent! Ask ${member.name} if it arrived.` }
      );
    });
  }
  const group = groups.find((g) => g.id === member.family_group_id);
  const link = `${appUrl}/m/${member.token}`;

  function handleCopy() {
    navigator.clipboard.writeText(link).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  const isActive = member.has_installed;

  return (
    <li
      className={`space-y-2 transition-opacity ${pending ? "opacity-50" : ""}`}
      style={cardStyle}
    >
      <div className="flex items-center gap-3">
        {/* Avatar */}
        <div
          className="flex items-center justify-center shrink-0 font-bold"
          style={{
            width: 36,
            height: 36,
            borderRadius: "50%",
            background: isActive
              ? "linear-gradient(135deg, #1E3A6A, #24457A)"
              : "rgba(184, 208, 240, 0.08)",
            color: isActive ? "#B8D0F0" : "rgba(184, 208, 240, 0.3)",
            fontSize: 14,
          }}
        >
          {member.name[0]?.toUpperCase()}
        </div>

        {/* Name + group */}
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-white truncate">{member.name}</p>
          {group && (
            <p style={{ fontSize: 12, color: "rgba(184, 208, 240, 0.4)" }}>
              {group.name}
            </p>
          )}
        </div>

        {/* Status indicators */}
        <div
          className="flex gap-1.5 shrink-0 text-sm"
          title={`${member.has_installed ? "On home screen" : "Not on home screen yet"} · ${member.has_notifications ? "Notifications on" : "Notifications off"}`}
        >
          <span style={{ opacity: member.has_installed ? 1 : 0.25 }}>📲</span>
          <span style={{ opacity: member.has_notifications ? 1 : 0.25 }}>🔔</span>
        </div>

        {/* Remove button */}
        <button
          onClick={() =>
            startTransition(() => removeFamilyMember(organizerToken, member.id))
          }
          disabled={pending}
          className="transition-colors shrink-0"
          style={{ color: "rgba(184, 208, 240, 0.4)" }}
          aria-label={`Remove ${member.name}`}
        >
          <X size={16} />
        </button>
      </div>

      <div className="flex gap-2">
        <button
          onClick={handleCopy}
          className="flex-1 flex items-center gap-2 px-3 py-1.5 rounded-[8px] transition-colors text-left text-xs"
          style={smallButtonStyle}
        >
          <Copy size={12} />
          {copied ? "Copied!" : "Copy personal link"}
        </button>
        {reachable && (
          <button
            onClick={handleTest}
            disabled={testPending}
            className="flex items-center gap-2 px-3 py-1.5 rounded-[8px] transition-colors text-xs"
            style={smallButtonStyle}
          >
            <Bell size={12} />
            {testPending ? "Sending…" : "Send test"}
          </button>
        )}
      </div>

      {testResult && (
        <p className="text-xs" style={{ color: testResult.ok ? "#6BCB77" : "#FF8A8A" }}>
          {testResult.message}
        </p>
      )}
    </li>
  );
}
