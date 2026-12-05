
import React from "react";
import { Users, Heart, Eye, Star } from "lucide-react";

interface StatCardProps {
  type: "followers" | "likes" | "views" | "rating";
  value: number;
  label: string;
}

const StatCard: React.FC<StatCardProps> = ({ type, value, label }) => {
  const formatValue = (val: number) => {
    if (type === "rating") {
      return val.toFixed(1);
    }
    if (val >= 1000000) {
      return `${(val / 1000000).toFixed(1)}M`;
    }
    if (val >= 1000) {
      return `${(val / 1000).toFixed(1)}K`;
    }
    return val.toString();
  };

  const getIcon = () => {
    const iconProps = { className: "h-5 w-5 text-white/85", "aria-hidden": true } as const;
    switch (type) {
      case "followers":
        return <Users {...iconProps} />;
      case "likes":
        return <Heart {...iconProps} />;
      case "views":
        return <Eye {...iconProps} />;
      case "rating":
        return <Star {...iconProps} />;
      default:
        return null;
    }
  };

  return (
    // Value and icon share one line, label sits under it — the figure is
    // what you came for, so it carries the weight and the label stays quiet.
    <div className="liquid-glass-dark flex min-w-0 flex-col items-center justify-center rounded-2xl px-3 py-3.5">
      <div className="flex items-center gap-2">
        {getIcon()}
        <span className="truncate text-title2 font-bold tabular-nums tracking-tight text-white">
          {formatValue(value)}
        </span>
      </div>
      <span className="mt-0.5 w-full truncate text-center text-footnote font-medium text-white/80">
        {label}
      </span>
    </div>
  );
};

export default StatCard;
