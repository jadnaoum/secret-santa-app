"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { triggerDraw } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { ChevronLeft, Gift } from "lucide-react";
import type { FamilyMember } from "@/lib/db";


const cardStyle: React.CSSProperties = {
  background: "rgba(184, 208, 240, 0.10)",
  border: "1px solid rgba(184, 208, 240, 0.15)",
  borderRadius: 14,
  padding: "14px 16px",
};

export function NewDrawForm({
  members,
  withVideo,
  organizerToken,
}: {
  members: FamilyMember[];
  /** Members who have a finished reveal video: ticked to start with. */
  withVideo: string[];
  organizerToken: string;
}) {
  const hasVideo = new Set(withVideo);
  const router = useRouter();
  const [drawName, setDrawName] = useState("");
  const [selected, setSelected] = useState<Set<string>>(() => new Set(withVideo));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const result = await triggerDraw(organizerToken, drawName, [...selected]);

    if (result?.error) {
      setError(result.error);
      setLoading(false);
    }
    // On success, triggerDraw redirects
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-lg mx-auto px-4 py-8">

      {/* Back */}
      <button
        type="button"
        onClick={() => router.back()}
        className="flex items-center gap-1 text-sm transition-colors"
        style={{ color: "rgba(184, 208, 240, 0.6)" }}
      >
        <ChevronLeft size={16} /> Back
      </button>

      {/* Header */}
      <div className="text-center space-y-2">
        <div className="text-4xl">🎅</div>
        <h1 className="font-extrabold text-white" style={{ fontSize: 24 }}>
          New Secret Santa
        </h1>
      </div>

      {/* Draw name */}
      <div className="space-y-1.5">
        <Label
          htmlFor="drawName"
          style={{ fontSize: 12, color: "rgba(184, 208, 240, 0.6)" }}
        >
          Name this draw
        </Label>
        <Input
          id="drawName"
          placeholder="e.g. Christmas 2026"
          value={drawName}
          onChange={(e) => setDrawName(e.target.value)}
          required
          autoFocus
        />
      </div>

      {/* Participant selection */}
      <div style={cardStyle}>
        <div className="mb-3 flex items-end justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-white">Select participants</p>
            <p style={{ fontSize: 12, color: "rgba(184, 208, 240, 0.4)" }}>
              {selected.size} of {members.length} selected
            </p>
          </div>
          <div className="flex gap-3 text-xs" style={{ color: "#B8D0F0" }}>
            <button type="button" onClick={() => setSelected(new Set(members.map((m) => m.id)))}>
              All
            </button>
            <button type="button" onClick={() => setSelected(new Set())}>
              None
            </button>
          </div>
        </div>
        <div className="space-y-1">
          {members.map((member) => (
            <label
              key={member.id}
              className="flex items-center gap-3 px-3 py-2.5 cursor-pointer rounded-[10px] transition-colors"
              style={{
                background: selected.has(member.id)
                  ? "rgba(184, 208, 240, 0.08)"
                  : "transparent",
              }}
            >
              <Checkbox
                checked={selected.has(member.id)}
                onCheckedChange={() => toggle(member.id)}
              />
              <div className="flex items-center gap-2 flex-1 min-w-0">
                <div
                  className="flex items-center justify-center shrink-0 font-bold"
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: "50%",
                    background: "rgba(184, 208, 240, 0.08)",
                    color: "rgba(184, 208, 240, 0.4)",
                    fontSize: 12,
                  }}
                >
                  {member.name[0]?.toUpperCase()}
                </div>
                <p className="font-medium text-sm text-white truncate">{member.name}</p>
                {!hasVideo.has(member.id) && (
                  <span className="ml-auto shrink-0" style={{ fontSize: 11, color: "rgba(184, 208, 240, 0.45)" }}>
                    no reveal video
                  </span>
                )}
              </div>
            </label>
          ))}
        </div>
      </div>

      {error && (
        <p className="text-sm text-center" style={{ color: "#FF8A8A" }}>
          {error}
        </p>
      )}

      <Button
        type="submit"
        className="w-full gap-2"
        size="lg"
        disabled={loading || selected.size < 2 || !drawName.trim()}
      >
        <Gift size={18} />
        {loading ? "Triggering…" : `Trigger draw (${selected.size} people)`}
      </Button>

      {selected.size < 2 && (
        <p
          className="text-xs text-center"
          style={{ color: "rgba(184, 208, 240, 0.4)" }}
        >
          Select at least 2 participants.
        </p>
      )}
    </form>
  );
}
