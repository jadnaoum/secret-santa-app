import { notFound } from "next/navigation";
import { BottomNav } from "./bottom-nav";
import { RememberOrganizer } from "./remember-organizer";
import { isOrganizer } from "@/lib/db";

export default async function OrganizerLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  if (!isOrganizer(token)) notFound();

  return (
    <div className="min-h-dvh pb-20">
      <RememberOrganizer token={token} />
      {children}
      <BottomNav token={token} />
    </div>
  );
}
