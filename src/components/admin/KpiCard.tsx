import { cn } from "@/lib/utils";
import type { LucideIcon } from "lucide-react";

interface KpiCardProps {
  label: string;
  value: string | number;
  delta?: { value: string; tone: "positive" | "negative" | "warn" | "neutral" };
  icon?: LucideIcon;
  className?: string;
}

const toneClass: Record<NonNullable<KpiCardProps["delta"]>["tone"], string> = {
  positive: "text-success",
  negative: "text-destructive",
  warn: "text-warning",
  neutral: "text-muted-foreground",
};

export default function KpiCard({ label, value, delta, icon: Icon, className }: KpiCardProps) {
  return (
    <div
      className={cn(
        "p-4 sm:p-5 rounded-xl border border-border/60 bg-card hover:bg-muted/30 transition-colors",
        className
      )}
    >
      <div className="flex items-start justify-between mb-3">
        <p className="text-caption2 font-medium text-muted-foreground uppercase tracking-wider leading-[1.4]">
          {label}
        </p>
        {Icon ? <Icon className="h-4 w-4 text-muted-foreground/60 shrink-0" /> : null}
      </div>
      <div className="flex items-baseline gap-2 flex-wrap">
        <span className="text-xl sm:text-2xl font-semibold text-foreground tracking-tight leading-[1.2] tabular-nums">
          {value}
        </span>
        {delta ? (
          <span className={cn("text-caption2 font-medium leading-[1.4]", toneClass[delta.tone])}>
            {delta.value}
          </span>
        ) : null}
      </div>
    </div>
  );
}
