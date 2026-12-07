import { notFound } from "next/navigation";
import { NewDrawForm } from "./new-draw-form";
import { isOrganizer, listFamilyMembers } from "@/lib/db";
import { hasRevealVideo } from "@/lib/reveal-videos";

export default async function NewDrawPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  if (!isOrganizer(token)) notFound();

  const members = await listFamilyMembers();

  return (
    <div className="min-h-dvh bg-background">
      <div className="max-w-lg mx-auto px-4 py-8">
        <NewDrawForm
          members={members}
          withVideo={members.filter((m) => hasRevealVideo(m.name)).map((m) => m.id)}
          organizerToken={token}
        />
      </div>
    </div>
  );
}
