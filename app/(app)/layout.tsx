"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/warmup", label: "Warmup" },
  { href: "/log", label: "Log" },
  { href: "/training", label: "Training" },
  { href: "/insights", label: "Insights" },
] as const;

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="flex min-h-screen flex-col">
      {/* Push content above fixed nav */}
      <div className="flex-1 pb-16">{children}</div>

      <nav
        aria-label="Main navigation"
        className="fixed bottom-0 left-0 right-0 z-50 flex h-16 items-stretch border-t border-border bg-background"
      >
        {TABS.map(({ href, label }) => {
          const active = pathname === href || pathname.startsWith(href + "/");
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`flex flex-1 flex-col items-center justify-center gap-0.5 py-2 text-xs font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                active
                  ? "text-primary"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <span>{label}</span>
              <span
                aria-hidden="true"
                className={`h-0.5 w-4 rounded-full transition-colors ${
                  active ? "bg-primary" : "bg-transparent"
                }`}
              />
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
