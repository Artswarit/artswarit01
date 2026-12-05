import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Server, Webhook, ShieldAlert, CreditCard } from "lucide-react";
import LogoLoader from "@/components/ui/LogoLoader";
import KpiCard from "./KpiCard";
import { useSystemHealth, useAuthSecurity } from "./hooks/useAdminMetrics";

export default function AdminSystem() {
  const { data, isLoading } = useSystemHealth();
  const { data: sec } = useAuthSecurity();

  if (isLoading || !data) return <div className="h-64 flex items-center justify-center"><LogoLoader text="Checking system health…" /></div>;

  const totalFn = data.functions.reduce((s, f) => s + f.ok + f.fail, 0);
  const totalFnFail = data.functions.reduce((s, f) => s + f.fail, 0);
  const subActive = data.subscriptions.active || 0;
  const subCancelled = (data.subscriptions.cancelled || 0) + (data.subscriptions.past_due || 0);

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <KpiCard label="Function calls 24h" value={totalFn.toLocaleString()} icon={Server} delta={{ value: `${totalFnFail} failed`, tone: totalFnFail > 0 ? "warn" : "positive" }} />
        <KpiCard label="Webhooks 24h" value={`${data.webhookOk}/${data.webhookOk + data.webhookFail}`} icon={Webhook} delta={{ value: `${data.webhookFail} failed`, tone: data.webhookFail > 0 ? "warn" : "positive" }} />
        <KpiCard label="Suspicious 24h" value={sec?.suspicious ?? 0} icon={ShieldAlert} delta={{ value: `${sec?.sessions24h ?? 0} sessions`, tone: (sec?.suspicious ?? 0) > 0 ? "negative" : "neutral" }} />
        <KpiCard label="Active subscriptions" value={subActive} icon={CreditCard} delta={{ value: `${subCancelled} inactive`, tone: "neutral" }} />
      </div>

      <Card className="rounded-xl border border-border/60 shadow-none overflow-hidden">
        <CardHeader className="p-5 pb-3 flex flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <Server className="h-4 w-4 text-muted-foreground" /> Edge function health
            </CardTitle>
            <p className="text-caption2 text-muted-foreground mt-0.5">Last 24 hours · by function</p>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {!data.functions.length ? (
            <div className="px-6 py-10 text-center">
              <p className="text-sm font-medium text-foreground">No function activity in the last 24 hours</p>
              <p className="mt-1 text-xs text-muted-foreground">Nothing has called an edge function. Check back after the next request.</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-caption2">Function</TableHead>
                  <TableHead numeric className="text-caption2">Success</TableHead>
                  <TableHead numeric className="text-caption2">Failed</TableHead>
                  <TableHead numeric className="text-caption2">Rate</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.functions.map((f) => {
                  const total = f.ok + f.fail;
                  const rate = total ? Math.round((f.ok / total) * 100) : 100;
                  return (
                    <TableRow key={f.name}>
                      <TableCell className="font-medium text-xs">{f.name}</TableCell>
                      <TableCell numeric className="text-xs">{f.ok}</TableCell>
                      <TableCell numeric className="text-xs">{f.fail}</TableCell>
                      <TableCell numeric>
                        <span className={`text-xs font-mono font-semibold ${rate >= 95 ? "text-success" : rate >= 80 ? "text-warning" : "text-destructive"}`}>{rate}%</span>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
