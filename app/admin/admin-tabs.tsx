"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, UsersRound, Activity } from "lucide-react";

const TABS = [
  { label: "Overview", href: "/admin", icon: BarChart3 },
  { label: "Traffic", href: "/admin/traffic", icon: Activity },
  { label: "Accounts", href: "/admin/accounts", icon: UsersRound },
];

export function AdminTabs() {
  const pathname = usePathname();

  return (
    <nav aria-label="Admin sections" className="flex gap-1 overflow-x-auto overscroll-x-contain [scrollbar-width:none] sm:gap-1.5" role="navigation">
      {TABS.map((tab) => {
        const active = tab.href === "/admin" ? pathname === "/admin" : pathname.startsWith(tab.href);
        const Icon = tab.icon;

        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={`group relative -mb-px inline-flex shrink-0 items-center gap-2 rounded-t-xl border-b-2 px-2.5 py-2.5 text-[12px] sm:px-4 sm:py-3 sm:text-[13px] font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent-violet/70 ${
              active
                ? "border-accent-violet bg-accent-violet/[0.065] text-foreground"
                : "border-transparent text-muted-foreground hover:bg-white/[0.025] hover:text-foreground"
            }`}
          >
            <Icon
              className={`size-4 transition-colors duration-200 ${active ? "text-accent-violet" : "text-muted-foreground group-hover:text-accent-cyan"}`}
              aria-hidden="true"
            />
            {tab.label}
            {active && <span aria-hidden="true" className="ml-0.5 size-1.5 rounded-full bg-accent-cyan shadow-[0_0_10px_rgba(88,212,255,0.45)]" />}
          </Link>
        );
      })}
    </nav>
  );
}
