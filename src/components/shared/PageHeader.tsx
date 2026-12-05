import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Canonical page / section header.
 *
 * Pattern derived from dashboards and content pages (Explore, Categories,
 * DashboardHeader). It keeps hierarchy clear without oversized display type.
 *
 * NOT a replacement for marketing hero sections — those keep bespoke layouts.
 */
export interface PageHeaderProps {
  title: string;
  description?: React.ReactNode;
  eyebrow?: React.ReactNode;
  actions?: React.ReactNode;
  align?: "left" | "center";
  size?: "sm" | "md" | "lg";
  className?: string;
}

const sizeMap = {
  sm: "text-lg sm:text-xl",
  md: "text-xl sm:text-2xl",
  lg: "text-2xl sm:text-3xl",
} as const;

export const PageHeader: React.FC<PageHeaderProps> = ({
  title,
  description,
  eyebrow,
  actions,
  align = "left",
  size = "md",
  className,
}) => {
  const alignment = align === "center" ? "items-center text-center" : "items-start text-left";
  return (
    <header
      className={cn(
        "w-full flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between",
        className,
      )}
    >
      {/* 8px under the heading; the space above it comes from the page's own
          section padding, which is always larger. */}
      <div className={cn("flex flex-col gap-2", alignment)}>
        {eyebrow ? (
          <div className="text-xs uppercase tracking-[0.18em] text-muted-foreground font-semibold">
            {eyebrow}
          </div>
        ) : null}
        <h1
          className={cn(
            "font-semibold tracking-tight text-foreground text-balance leading-tight",
            sizeMap[size],
          )}
        >
          {title}
        </h1>
        {description ? (
          // Capped measure + balanced rag: a description under a header should
          // never run the full page width.
          <p className="max-w-2xl text-sm leading-6 text-muted-foreground text-pretty">
            {description}
          </p>
        ) : null}
      </div>
      {actions ? (
        <div className="flex flex-wrap items-center gap-2 sm:gap-3 sm:shrink-0">{actions}</div>
      ) : null}
    </header>
  );
};

export default PageHeader;
