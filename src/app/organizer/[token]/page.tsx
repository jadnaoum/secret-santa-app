import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Gift } from "lucide-react";
import { isOrganizer, listDraws } from "@/lib/db";

export default async function OrganizerHome({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  if (!isOrganizer(token)) notFound();

  const activeDraw = (await listDraws()).find((d) => d.status === "in_progress");
  if (activeDraw) {
    redirect(`/organizer/${token}/draws/${activeDraw.id}`);
  }

  const organizerName = process.env.ORGANIZER_NAME;

  return (
    <div className="min-h-[calc(100dvh-5rem)] flex flex-col items-center justify-center p-6 gap-8">
      <div className="text-center space-y-2">
        <div className="text-5xl mb-2">🎅</div>
        <h1 className="text-2xl font-extrabold text-white">Secret Santa</h1>
        <p style={{ color: "rgba(184, 208, 240, 0.7)", fontSize: 14 }}>
          {organizerName ? `Hi, ${organizerName}` : "Hi there"}
        </p>
      </div>

      <p style={{ color: "rgba(184, 208, 240, 0.4)", fontSize: 14 }}>
        No active draw right now.
      </p>

      <Link href={`/organizer/${token}/draws/new`}>
        <Button size="lg" className="gap-2">
          <Gift size={18} />
          Start a Secret Santa
        </Button>
      </Link>
    </div>
  );
}
