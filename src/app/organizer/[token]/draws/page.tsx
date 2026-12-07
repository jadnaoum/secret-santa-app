import { notFound } from "next/navigation";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Gift, Clock } from "lucide-react";
import { isOrganizer, listDraws } from "@/lib/db";

export default async function PreviousDrawsPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  if (!isOrganizer(token)) notFound();

  const draws = await listDraws();

  return (
    <div className="max-w-lg mx-auto px-4 py-8">
      <h1
        className="font-extrabold mb-6 text-white"
        style={{ fontSize: 24 }}
      >
        Previous Draws
      </h1>

      {draws.length === 0 ? (
        <div
          className="text-center py-8"
          style={{
            border: "1px dashed rgba(184, 208, 240, 0.1)",
            borderRadius: 14,
            padding: "30px 20px",
          }}
        >
          <Clock
            size={32}
            style={{ color: "rgba(184, 208, 240, 0.25)", margin: "0 auto 8px" }}
          />
          <p style={{ color: "rgba(184, 208, 240, 0.25)", fontSize: 14 }}>
            No draws yet.
          </p>
        </div>
      ) : (
        <ul className="space-y-2">
          {draws.map((draw) => {
            const isActive = draw.status === "in_progress";
            return (
              <li key={draw.id}>
                <Link
                  href={`/organizer/${token}/draws/${draw.id}`}
                  className="flex items-center gap-3 px-4 py-3 transition-opacity hover:opacity-80"
                  style={{
                    background: "rgba(184, 208, 240, 0.10)",
                    border: "1px solid rgba(184, 208, 240, 0.15)",
                    borderRadius: 14,
                  }}
                >
                  {isActive ? (
                    <Gift size={18} style={{ color: "#FFD93D", flexShrink: 0 }} />
                  ) : (
                    <Clock
                      size={18}
                      style={{ color: "rgba(184, 208, 240, 0.4)", flexShrink: 0 }}
                    />
                  )}
                  <p className="flex-1 font-semibold text-white text-sm">
                    {draw.name}
                  </p>
                  <Badge variant={isActive ? "warning" : "secondary"}>
                    {isActive ? "In Progress" : "Complete"}
                  </Badge>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
