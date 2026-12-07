"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, FolderClock, Users } from "lucide-react";

export function BottomNav({ token }: { token: string }) {
  const pathname = usePathname();

  const items = [
    { label: "Home", href: `/organizer/${token}`, Icon: Home },
    { label: "Previous", href: `/organizer/${token}/draws`, Icon: FolderClock },
    { label: "Family", href: `/organizer/${token}/family`, Icon: Users },
  ];

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 flex"
      style={{
        background: "rgba(10, 19, 36, 0.95)",
        backdropFilter: "blur(12px)",
        borderTop: "1px solid rgba(184, 208, 240, 0.1)",
        padding: "10px 0 20px",
      }}
    >
      {items.map(({ label, href, Icon }) => {
        const active = pathname === href;
        return (
          <Link
            key={href}
            href={href}
            className="flex-1 flex flex-col items-center gap-1 transition-colors"
            style={{
              color: active ? "#FFD93D" : "rgba(184, 208, 240, 0.4)",
            }}
          >
            <Icon
              size={20}
              strokeWidth={active ? 2.2 : 1.5}
              color={active ? "#FFD93D" : "rgba(184, 208, 240, 0.4)"}
            />
            <span
              style={{
                fontSize: 10,
                letterSpacing: "0.3px",
                fontWeight: active ? 700 : 500,
              }}
            >
              {label}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
