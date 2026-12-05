import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Loader2, Banknote, ArrowDownToLine, CheckCircle2, XCircle, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import KpiCard from "./KpiCard";
import { cn } from "@/lib/utils";

type PaymentRow = {
  id: string;
  amount: number;
  platform_fee: number | null;
  artist_payout: number | null;
  currency: string | null;
  status: string;
  payment_method: string | null;
  client_id: string;
  artist_id: string;
  project_id: string | null;
  created_at: string;
};

type WithdrawalRow = {
  id: string;
  user_id: string;
  amount: number;
  payment_method: string | null;
  status: string;
  processed_at: string | null;
  created_at: string;
};

const statusTone = (s: string) => {
  const v = s.toLowerCase();
  if (["success", "approved", "completed", "paid"].includes(v)) return "bg-success-muted text-success-text border-success/20";
  if (["pending", "processing", "review"].includes(v)) return "bg-warning-muted text-warning-text border-warning/20";
  if (["failed", "rejected", "cancelled"].includes(v)) return "bg-destructive/10 text-destructive border-destructive/20";
  return "bg-muted text-muted-foreground border-border";
};

export default function AdminFinance() {
  const { toast } = useToast();
  const [tab, setTab] = useState<"payments" | "withdrawals">("payments");
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [acting, setActing] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    const [p, w] = await Promise.all([
      supabase.from("payments").select("*").order("created_at", { ascending: false }).limit(200),
      supabase.from("withdrawals").select("*").order("created_at", { ascending: false }).limit(200),
    ]);
    if (p.data) setPayments(p.data as PaymentRow[]);
    if (w.data) setWithdrawals(w.data as WithdrawalRow[]);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const kpis = useMemo(() => {
    const gross = payments.filter(p => p.status === "success").reduce((a, b) => a + Number(b.amount || 0), 0);
    const fees = payments.filter(p => p.status === "success").reduce((a, b) => a + Number(b.platform_fee || 0), 0);
    const pendingW = withdrawals.filter(w => w.status === "pending").length;
    const paidW = withdrawals.filter(w => ["approved", "completed", "paid"].includes(w.status)).reduce((a, b) => a + Number(b.amount || 0), 0);
    return { gross, fees, pendingW, paidW };
  }, [payments, withdrawals]);

  const updateWithdrawal = async (id: string, status: "approved" | "rejected") => {
    setActing(id);
    const { error } = await supabase
      .from("withdrawals")
      .update({ status, processed_at: new Date().toISOString() })
      .eq("id", id);
    setActing(null);
    if (error) {
      toast({ title: "Update failed", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: `Withdrawal ${status}`, description: `Marked ${id.slice(0, 8)} as ${status}.` });
    setWithdrawals(prev => prev.map(w => w.id === id ? { ...w, status, processed_at: new Date().toISOString() } : w));
  };

  const filteredPayments = payments.filter(p =>
    !search || p.id.includes(search) || p.client_id.includes(search) || p.artist_id.includes(search)
  );
  const filteredWithdrawals = withdrawals.filter(w =>
    !search || w.id.includes(search) || w.user_id.includes(search)
  );

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard label="Gross payments" value={`$${kpis.gross.toFixed(0)}`} icon={Banknote} />
        <KpiCard label="Platform fees" value={`$${kpis.fees.toFixed(0)}`} delta={{ value: "earned", tone: "positive" }} />
        <KpiCard label="Pending withdrawals" value={kpis.pendingW} delta={{ value: "awaiting review", tone: kpis.pendingW > 0 ? "warn" : "neutral" }} icon={ArrowDownToLine} />
        <KpiCard label="Paid out" value={`$${kpis.paidW.toFixed(0)}`} />
      </div>

      <div className="flex items-center justify-between gap-3 flex-wrap rounded-xl border border-border/60 bg-muted/20 p-2">
        <div className="inline-flex p-1 bg-muted/50 rounded-full">
          {(["payments", "withdrawals"] as const).map(t => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={cn(
                "px-4 min-h-10 text-xs font-medium rounded-full capitalize transition-colors ease-apple",
                tab === t ? "bg-background shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"
              )}
            >
              {t}
            </button>
          ))}
        </div>
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            aria-label="Search payments and withdrawals by ID"
            placeholder="Search by ID…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 h-11 text-xs"
          />
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16 text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin" />
        </div>
      ) : tab === "payments" ? (
        <div className="border border-border/60 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-muted/40 text-muted-foreground">
                <tr>
                  <th className="text-left px-4 py-3 font-medium uppercase tracking-wider text-[10px]">ID</th>
                  <th className="text-right px-4 py-3 font-medium uppercase tracking-wider text-[10px]">Amount</th>
                  <th className="text-right px-4 py-3 font-medium uppercase tracking-wider text-[10px]">Fee</th>
                  <th className="text-right px-4 py-3 font-medium uppercase tracking-wider text-[10px]">Payout</th>
                  <th className="text-left px-4 py-3 font-medium uppercase tracking-wider text-[10px]">Status</th>
                  <th className="text-left px-4 py-3 font-medium uppercase tracking-wider text-[10px]">Method</th>
                  <th className="text-left px-4 py-3 font-medium uppercase tracking-wider text-[10px]">Date</th>
                </tr>
              </thead>
              <tbody>
                {filteredPayments.length === 0 ? (
                  <tr><td colSpan={7} className="px-4 py-10 text-center">
                    <p className="text-sm font-medium text-foreground">{search ? `No payments match “${search}”` : "No payments yet"}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {search ? "Try a different payment, client or artist ID." : "Payments appear here as soon as a client pays an artist."}
                    </p>
                    {search ? (
                      <Button variant="outline" size="sm" className="mt-4 min-h-11" onClick={() => setSearch("")}>Clear search</Button>
                    ) : null}
                  </td></tr>
                ) : filteredPayments.map(p => (
                  <tr key={p.id} className="border-t border-border/40 hover:bg-muted/20">
                    <td className="px-4 py-3 font-mono text-caption2">{p.id.slice(0, 8)}</td>
                    <td className="px-4 py-3 text-right tabular-nums">${Number(p.amount).toFixed(2)}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-muted-foreground">${Number(p.platform_fee || 0).toFixed(2)}</td>
                    <td className="px-4 py-3 text-right tabular-nums">${Number(p.artist_payout || 0).toFixed(2)}</td>
                    <td className="px-4 py-3"><Badge variant="outline" className={cn("text-[10px] font-medium border capitalize", statusTone(p.status))}>{p.status}</Badge></td>
                    <td className="px-4 py-3 text-muted-foreground">{p.payment_method || "—"}</td>
                    <td className="px-4 py-3 text-muted-foreground tabular-nums text-caption2">{new Date(p.created_at).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="border border-border/60 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-muted/40 text-muted-foreground">
                <tr>
                  <th className="text-left px-4 py-3 font-medium uppercase tracking-wider text-[10px]">ID</th>
                  <th className="text-left px-4 py-3 font-medium uppercase tracking-wider text-[10px]">Artist</th>
                  <th className="text-right px-4 py-3 font-medium uppercase tracking-wider text-[10px]">Amount</th>
                  <th className="text-left px-4 py-3 font-medium uppercase tracking-wider text-[10px]">Method</th>
                  <th className="text-left px-4 py-3 font-medium uppercase tracking-wider text-[10px]">Status</th>
                  <th className="text-left px-4 py-3 font-medium uppercase tracking-wider text-[10px]">Requested</th>
                  <th className="text-left px-4 py-3 font-medium uppercase tracking-wider text-[10px]">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredWithdrawals.length === 0 ? (
                  <tr><td colSpan={7} className="px-4 py-10 text-center">
                    <p className="text-sm font-medium text-foreground">{search ? `No withdrawals match “${search}”` : "No withdrawals yet"}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {search ? "Try a different withdrawal or artist ID." : "Artist payout requests land here for review."}
                    </p>
                    {search ? (
                      <Button variant="outline" size="sm" className="mt-4 min-h-11" onClick={() => setSearch("")}>Clear search</Button>
                    ) : null}
                  </td></tr>
                ) : filteredWithdrawals.map(w => (
                  <tr key={w.id} className="border-t border-border/40 hover:bg-muted/20">
                    <td className="px-4 py-3 font-mono text-caption2">{w.id.slice(0, 8)}</td>
                    <td className="px-4 py-3 font-mono text-caption2 text-muted-foreground">{w.user_id.slice(0, 8)}</td>
                    <td className="px-4 py-3 text-right tabular-nums">${Number(w.amount).toFixed(2)}</td>
                    <td className="px-4 py-3 text-muted-foreground">{w.payment_method || "—"}</td>
                    <td className="px-4 py-3"><Badge variant="outline" className={cn("text-[10px] font-medium border capitalize", statusTone(w.status))}>{w.status}</Badge></td>
                    <td className="px-4 py-3 text-muted-foreground tabular-nums text-caption2">{new Date(w.created_at).toLocaleDateString()}</td>
                    <td className="px-4 py-3">
                      {w.status === "pending" ? (
                        <div className="flex items-center gap-2 min-w-[14rem]">
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="mr-auto min-h-11 px-3 text-caption2 text-destructive hover:text-destructive hover:bg-destructive/10"
                                disabled={acting === w.id}
                              >
                                <XCircle className="h-4 w-4 mr-1.5" />Reject
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>Reject this withdrawal of ${Number(w.amount).toFixed(2)}?</AlertDialogTitle>
                                <AlertDialogDescription>
                                  Withdrawal {w.id.slice(0, 8)} for artist {w.user_id.slice(0, 8)} will be marked rejected and the
                                  artist will not be paid. This cannot be undone — the artist has to request the payout again.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Keep pending</AlertDialogCancel>
                                <AlertDialogAction
                                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                  onClick={() => updateWithdrawal(w.id, "rejected")}
                                >
                                  Reject withdrawal
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                          <Button
                            size="sm"
                            variant="outline"
                            className="min-h-11 px-3 text-caption2"
                            disabled={acting === w.id}
                            onClick={() => updateWithdrawal(w.id, "approved")}
                          >
                            <CheckCircle2 className="h-4 w-4 mr-1.5" />Approve ${Number(w.amount).toFixed(2)}
                          </Button>
                        </div>
                      ) : (
                        <span className="text-caption2 text-muted-foreground tabular-nums">
                          {w.processed_at ? new Date(w.processed_at).toLocaleDateString() : "—"}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
