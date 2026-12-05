import React from 'react';
import { createPortal } from 'react-dom';
import { cn } from "@/lib/utils";
import { Lock } from "lucide-react";
import { getDashboardTabs } from "./dashboardTabs";

interface DashboardMobileNavProps {
  activeTab: string;
  onTabChange: (value: string) => void;
  role: 'artist' | 'client';
  isLocked?: boolean; // Whether non-account tabs are locked
}

const DashboardMobileNav = ({
  activeTab,
  onTabChange,
  role,
  isLocked = false
}: DashboardMobileNavProps) => {

  // Mobile tab list is derived from the same config the desktop dashboards
  // use, so the two surfaces cannot silently fall out of sync when a new
  // top-level tab is added. See src/components/dashboard/dashboardTabs.ts.
  const tabs = getDashboardTabs(role).map((t) => ({
    value: t.value,
    label: t.mobileLabel,
    icon: t.icon,
  }));

  // Portalled to <body> — this nav is `fixed bottom-0`, but every route is
  // wrapped in App.tsx's PageTransition, a framer-motion div with
  // `style={{ willChange: "opacity, transform" }}`. Per spec, `will-change:
  // transform` creates a containing block for `position: fixed`
  // descendants, so without the portal this nav is "fixed" to the bottom of
  // that (very tall, page-length) wrapper instead of the viewport — it
  // renders far below the fold and the user has to scroll all the way down
  // to reach it. Portalling escapes that subtree so the existing `fixed
  // bottom-0` rule finally does what it was written to do.
  return createPortal(
    <nav
      aria-label="Dashboard sections"
      className="pb-safe fixed bottom-0 left-0 right-0 z-[100] sm:hidden"
    >
      {/* Surface — tokenised: no raw white, no hardcoded shadow. */}
      <div className="pointer-events-none absolute inset-0 border-t border-border/60 bg-card/90 shadow-token-lg backdrop-blur-2xl" />

      <div className="relative flex items-stretch gap-1 px-2 py-2">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.value;
          const isTabLocked = isLocked && tab.value !== 'account' && tab.value !== 'overview';

          return (
            <button
              key={tab.value}
              type="button"
              onClick={() => !isTabLocked && onTabChange(tab.value)}
              disabled={isTabLocked}
              aria-current={isActive ? "page" : undefined}
              title={isTabLocked ? "Finish your profile to unlock this section" : undefined}
              className={cn(
                // Every tab is a full 44×44 target and an equal share of the bar,
                // so nothing shifts and nothing needs horizontal scrolling.
                "relative flex min-h-[44px] min-w-[44px] flex-1 flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5",
                "transition-colors duration-200 ease-apple focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                isActive ? "text-primary" : "text-muted-foreground",
                isTabLocked && "cursor-not-allowed opacity-40",
              )}
            >
              {isActive && (
                <span className="absolute -top-2 h-1 w-8 rounded-full bg-primary" />
              )}

              <span
                className={cn(
                  "grid h-7 w-7 place-items-center rounded-lg transition-colors duration-200 ease-apple",
                  isActive && "bg-primary/10",
                )}
              >
                {/* One stroke weight across the set — a heavier active icon reads as a different icon. */}
                <Icon className="size-icon-lg" />
              </span>

              <span className="whitespace-nowrap text-caption2 font-medium leading-none">
                {tab.label}
              </span>

              {isTabLocked && (
                <Lock className="absolute right-1 top-1 size-icon-xs text-muted-foreground" />
              )}
            </button>
          );
        })}
      </div>
    </nav>,
    document.body
  );
};

export default DashboardMobileNav;
