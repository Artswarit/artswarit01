import * as React from "react";
import { cn } from "@/lib/utils";
import { TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { DashboardTab } from "../dashboardTabs";

export interface DashboardTabBarProps {
  tabs: readonly DashboardTab[];
  /** Optional per-tab numeric badge, keyed by tab value. */
  badges?: Record<string, number | undefined>;
  className?: string;
}

/**
 * Refined desktop segmented control for the dashboards.
 *
 * Replaces the previous heavy pill bar (shadow-xl, oversized radii, uppercase
 * micro-type) with a calm single-surface segment: quiet track, one solid
 * active segment, consistent 44px hit height, sticky-safe.
 */
export const DashboardTabBar: React.FC<DashboardTabBarProps> = ({ tabs, badges, className }) => {
  return (
    <TabsList
      className={cn(
        // Inner radius = outer − padding: rounded-xl (16) track, p-1 (4), rounded-lg (12) segment.
        //
        // No border, card background or shadow of its own: this sits inside the
        // dashboard's sticky glass bar, and giving it all three made it read as
        // a separate rounded card floating on top of that bar rather than part
        // of it. The bar is the surface; the track just holds the segments.
        //
        // `w-auto`, not `w-full`. With `w-full` here and `flex-1` on each
        // segment the six tabs stretched across the full 1400px container, so
        // on a wide screen they sat marooned a couple of hundred pixels apart.
        // Sized to their content they stay a readable group at the left, which
        // is also where the navbar's own items start.
        "h-auto w-auto max-w-full items-stretch gap-0.5 rounded-xl p-1",
        "flex overflow-x-auto no-scrollbar",
        className,
      )}
    >
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const badge = badges?.[tab.value];
        return (
          <TabsTrigger
            key={tab.value}
            value={tab.value}
            className={cn(
              // 40px hit height. This bar is `sm:` and up only — a desktop
              // pointer target has a 24px floor, not the 44px a finger needs —
              // and at 44px plus the track's padding the row was the tallest
              // thing on the page before any content had been read.
              // Weight never changes on selection (it reflows the row).
              "relative flex min-h-10 min-w-max shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-3 text-subhead font-medium leading-none",
              "text-muted-foreground transition-[background-color,color,box-shadow] duration-200 ease-apple",
              "hover:bg-muted/70 hover:text-foreground",
              "data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-token-sm",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background",
            )}
          >
            <Icon className="size-icon-sm shrink-0" />
            <span>{tab.label}</span>
            {badge ? (
              <span className="ml-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-destructive px-1.5 text-caption2 font-semibold leading-none tabular-nums text-destructive-foreground">
                {badge > 99 ? "99+" : badge}
              </span>
            ) : null}
          </TabsTrigger>
        );
      })}
    </TabsList>
  );
};

export default DashboardTabBar;
