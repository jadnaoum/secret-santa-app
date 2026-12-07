import { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { SetupGuide } from "@/components/setup-guide";
import { RefreshWhenVisible } from "@/components/refresh-when-visible";
import { Snow } from "@/components/festive";
import { getActiveParticipantForMember, getMemberByToken } from "@/lib/db";

const getMember = cache(getMemberByToken);

export async function generateMetadata({
  params,
}: {
  params: Promise<{ token: string }>;
}): Promise<Metadata> {
  const { token } = await params;
  const member = await getMember(token);
  return member ? { manifest: `/m/${token}/manifest` } : {};
}

export default async function MemberPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const member = await getMember(token);
  if (!member) notFound();

  // This is the page the home-screen app opens, so it also leads to the
  // person's reveal while a draw is on.
  const activeParticipant = await getActiveParticipantForMember(member.id);
  // Once they've seen their match, the reveal is all the app shows them.
  if (activeParticipant?.has_revealed) redirect(`/p/${activeParticipant.token}`);

  return (
    <div
      className="isolate min-h-dvh flex flex-col items-center justify-center p-6 text-center gap-6"
      style={{ background: "linear-gradient(180deg, #0A1324 0%, #0F1D38 55%, #1A3260 100%)" }}
    >
      <RefreshWhenVisible />
      <Snow />
      <div className="relative space-y-1">
        <p
          className="uppercase tracking-widest"
          style={{ fontSize: 11, color: "rgba(184, 208, 240, 0.4)" }}
        >
          Secret Santa
        </p>
        <h1 className="text-2xl font-extrabold text-white">
          Hi, {member.name}! 👋
        </h1>
      </div>

      {activeParticipant ? (
        <>
          <Link
            href={`/p/${activeParticipant.token}`}
            replace
            className="ss-glow relative w-full max-w-xs text-center space-y-2 block"
            style={{
              background: "linear-gradient(135deg, #7B3333, #5C1A1A)",
              border: "1px solid rgba(255, 217, 61, 0.3)",
              borderRadius: 14,
              padding: "24px 20px",
            }}
          >
            <div className="text-5xl">
              <span className="ss-wiggle">🎁</span>
            </div>
            <p className="text-base font-bold text-white">The draw is ready!</p>
            <p className="font-semibold" style={{ fontSize: 14, color: "#FFD93D" }}>
              Tap to see who you got →
            </p>
          </Link>
          {/* Invisible now; still refreshes their notification token */}
          <SetupGuide
            memberToken={token}
            hasInstalled={member.has_installed}
            hasNotifications={member.has_notifications}
            drawReady
          />
        </>
      ) : (
        // Setting up: this card + the two steps. All set: a waiting card instead.
        <SetupGuide
          memberToken={token}
          hasInstalled={member.has_installed}
          hasNotifications={member.has_notifications}
          intro={
            <div
              className="relative text-center space-y-3 max-w-xs"
              style={{
                border: "1px dashed rgba(184, 208, 240, 0.15)",
                borderRadius: 14,
                padding: "30px 20px",
              }}
            >
              <div className="text-5xl">
                <span className="ss-bob">🎅</span>
              </div>
              <p className="text-base font-semibold text-white">Get ready for Secret Santa!</p>
            </div>
          }
        />
      )}
    </div>
  );
}
