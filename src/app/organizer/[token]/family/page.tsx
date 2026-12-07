import { notFound } from "next/navigation";
import { FamilySection } from "../family-section";
import { getPushTokens, isOrganizer, listFamilyGroups, listFamilyMembers } from "@/lib/db";

export default async function FamilyPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  if (!isOrganizer(token)) notFound();

  const [members, groups] = await Promise.all([listFamilyMembers(), listFamilyGroups()]);
  // Members we can actually reach — they get a "Send test" button.
  const pushTokens = await getPushTokens(members.map((m) => m.id));
  const reachableIds = [...pushTokens.keys()];

  const appUrl = process.env.APP_URL ?? "http://localhost:3000";

  return (
    <div className="max-w-lg mx-auto px-4 py-8">
      <h1 className="font-extrabold mb-6 text-white" style={{ fontSize: 24 }}>
        Family
      </h1>
      <FamilySection
        members={members}
        groups={groups}
        organizerToken={token}
        appUrl={appUrl}
        reachableIds={reachableIds}
      />
    </div>
  );
}
