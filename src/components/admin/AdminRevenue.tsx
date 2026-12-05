import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { DollarSign, TrendingUp, AlertTriangle, Wallet } from "lucide-react";
import { AreaChart, Area, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid } from "recharts";
import LogoLoader from "@/components/ui/LogoLoader";
import AdminFilters, { RangeKey } from "./AdminFilters";
import KpiCard from "./KpiCard";
import { usePaymentsSummary, useFailedPayments, useWithdrawalsSummary } from "./hooks/useAdminMetrics";

export default function AdminRevenue() {
  const [range, setRange] = useState<RangeKey>("30d");
  const { data: pay, isLoading } = usePaymentsSummary(range);
  const { data: failed } = useFailedPayments();
  const { data: wd } = useWithdrawalsSummary();

  if (isLoading || !pay) return <div className="h-64 flex items-center justify-center"><LogoLoader text="Loading revenue…" /></div>;

  const fmt = (n: number) => `$${n.toLocaleString(undefined, { maximumFractionDigits: 0 })}`;

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex justify-end"><AdminFilters range={range} onChange={setRange} /></div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <KpiCard label="GMV" value={fmt(pay.gmv)} icon={DollarSign} delta={{ value: `${pay.succeededCount} paid`, tone: "positive" }} />
        <KpiCard label="Net revenue" value={fmt(pay.fees)} icon={TrendingUp} />
        <KpiCard label="Failed payments" value={pay.failedCount} icon={AlertTriangle} delta={pay.failedCount > 0 ? { value: "needs review", tone: "negative" } : undefined} />
        <KpiCard label="Withdrawals" value={fmt(wd?.total || 0)} icon={Wallet} delta={{ value: `${wd?.pending || 0} pending`, tone: "neutral" }} />
      </div>

      <Card className="rounded-xl border border-border/60 shadow-none">
        <CardHeader className="p-5 pb-3 flex flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle className="text-sm font-semibold">Revenue trend</CardTitle>
            <p className="text-caption2 text-muted-foreground mt-0.5">Successful payments · {range}</p>
          </div>
        </CardHeader>
        <CardContent className="h-[280px] p-2 sm:p-5 pt-0">
          {pay.series.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center">
              <p className="text-sm font-medium text-foreground">No payments in this range</p>
              <p className="mt-1 text-xs text-muted-foreground">Widen the date range, or wait for the first successful payment.</p>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={pay.series} margin={{ top: 8, right: 8, left: -10, bottom: 0 }}>
                <defs>
                  <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="hsl(var(--foreground))" stopOpacity={0.15} />
                    <stop offset="100%" stopColor="hsl(var(--foreground))" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} strokeOpacity={0.08} />
                <XAxis dataKey="date" fontSize={10} axisLine={false} tickLine={false} stroke="currentColor" opacity={0.5} />
                <YAxis fontSize={10} axisLine={false} tickLine={false} stroke="currentColor" opacity={0.5} />
                <Tooltip contentStyle={{ borderRadius: 8, border: "1px solid hsl(var(--border))", fontSize: 11, background: "hsl(var(--card))" }} />
                <Area type="monotone" dataKey="value" stroke="hsl(var(--foreground))" fill="url(#rev)" strokeWidth={1.5} />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      <Card className="rounded-xl border border-border/60 shadow-none overflow-hidden">
        <CardHeader className="p-5 pb-3">
          <CardTitle className="text-sm font-semibold">Recent failed payments</CardTitle>
          <p className="text-caption2 text-muted-foreground mt-0.5">Last 20 failures</p>
        </CardHeader>
        <CardContent className="p-0">
          {!failed?.length ? (
            <div className="px-6 py-10 text-center">
              <p className="text-sm font-medium text-foreground">No failed payments</p>
              <p className="mt-1 text-xs text-muted-foreground">Every payment in this window went through — nothing to chase.</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead numeric className="text-caption2">Amount</TableHead>
                  <TableHead className="text-caption2">Method</TableHead>
                  <TableHead className="text-caption2">Reason</TableHead>
                  <TableHead className="text-caption2">When</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {failed.map((p: any) => (
                  <TableRow key={p.id}>
                    <TableCell numeric className="text-xs font-semibold whitespace-nowrap">${Number(p.amount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} <span className="text-muted-foreground font-normal">{p.currency}</span></TableCell>
                    <TableCell><Badge variant="outline" className="text-[10px] font-normal">{p.payment_method || "—"}</Badge></TableCell>
                    <TableCell className="text-xs text-muted-foreground max-w-[260px] truncate">{p.error_message || "—"}</TableCell>
                    <TableCell className="text-xs text-muted-foreground tabular-nums">{new Date(p.created_at).toLocaleString()}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
