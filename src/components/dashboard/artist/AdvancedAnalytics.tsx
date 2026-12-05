import React from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useArtistPlan } from "@/hooks/useArtistPlan";
import { useAdvancedAnalytics } from "@/hooks/useAdvancedAnalytics";
import LockedFeature from "@/components/premium/LockedFeature";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Eye, Heart, UserPlus, Briefcase, Image as ImageIcon } from "lucide-react";

const STAT_META: Record<
  string,
  { label: string; icon: React.ComponentType<{ className?: string }> }
> = {
  artist_profile_viewed: { label: "Profile views", icon: Eye },
  artwork_viewed: { label: "Artwork views", icon: ImageIcon },
  artwork_liked: { label: "Likes", icon: Heart },
  artist_followed: { label: "New followers", icon: UserPlus },
  commission_requested: { label: "Commission requests", icon: Briefcase },
};

const AdvancedAnalytics: React.FC = () => {
  const { user } = useAuth();
  const { isProArtist, loading: planLoading } = useArtistPlan(user?.id) as any;
  const { data, loading, error } = useAdvancedAnalytics(
    user?.id,
    Boolean(user?.id) && isProArtist,
    30,
  );

  const content = (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight">
          Advanced analytics
        </h2>
        <p className="text-sm text-muted-foreground mt-1">
          Profile traffic, engagement, and discovery sources from the last 30 days.
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {Object.entries(STAT_META).map(([key, meta]) => {
          const Icon = meta.icon;
          const value = data?.totals?.[key] ?? 0;
          return (
            <Card key={key} className="border-border/60">
              <CardContent className="p-4">
                <div className="flex items-center gap-2 text-muted-foreground text-xs">
                  <Icon className="h-3.5 w-3.5" />
                  <span className="truncate">{meta.label}</span>
                </div>
                {/* Tip 18: the gap between a 12px label and its number equals the label's own size. */}
                <div className="mt-3 text-2xl font-semibold tracking-tight tabular-nums">
                  {loading ? <Skeleton className="h-7 w-16" /> : value.toLocaleString()}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card className="border-border/60">
        <CardHeader>
          <CardTitle className="text-base font-semibold">Profile views — 30 days</CardTitle>
        </CardHeader>
        <CardContent className="h-64">
          {loading ? (
            <Skeleton className="h-full w-full" />
          ) : !data?.trend?.length ? (
            <div className="h-full flex flex-col items-center justify-center gap-1 px-6 text-center">
              <p className="text-sm font-medium text-foreground">No profile views yet</p>
              <p className="text-sm text-muted-foreground">
                Views are counted from the day you publish — this chart fills in as people find you.
              </p>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.trend}>
                {/* Flat fill rather than a gradient (law of Prägnanz): one hue, one strength. */}
                <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.15} />
                <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    background: "hsl(var(--card))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: 12,
                    fontSize: 12,
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="views"
                  stroke="hsl(var(--primary))"
                  strokeWidth={2}
                  fill="hsl(var(--primary))"
                  fillOpacity={0.12}
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      <Card className="border-border/60">
        <CardHeader>
          <CardTitle className="text-base font-semibold">Top discovery sources</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-2">
              <Skeleton className="h-6 w-full" />
              <Skeleton className="h-6 w-full" />
              <Skeleton className="h-6 w-2/3" />
            </div>
          ) : !data?.sources?.length ? (
            <div className="space-y-1">
              <p className="text-sm font-medium text-foreground">No discovery sources yet</p>
              <p className="text-sm text-muted-foreground">
                Once visitors arrive, this lists where they came from — search, a profile link, or a share.
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="h-auto pb-2 text-xs">Source</TableHead>
                  <TableHead numeric className="h-auto pb-2 text-xs">Views</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.sources.map((s) => (
                  <TableRow key={s.source}>
                    <TableCell className="px-0 py-3 text-sm capitalize">{s.source}</TableCell>
                    <TableCell numeric className="px-0 py-3 text-sm">
                      {s.count.toLocaleString()}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {error && (
        <p className="text-xs text-destructive">
          Couldn't refresh analytics: {error}
        </p>
      )}
    </div>
  );

  return (
    <LockedFeature
      isLocked={!planLoading && !isProArtist}
      title="Pro analytics"
      description="Track profile views, engagement, and discovery sources in real time. Available on the Premium Artist plan."
    >
      {content}
    </LockedFeature>
  );
};

export default AdvancedAnalytics;
