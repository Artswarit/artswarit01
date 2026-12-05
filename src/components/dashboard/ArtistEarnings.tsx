import React, { useState, useEffect, useCallback, useMemo, lazy, Suspense } from "react";
import { useNavigate } from "react-router-dom";
import { escapeHtml, csvCell } from '@/lib/security/escape';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Download, Crown, Lock } from "lucide-react";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useCurrency } from "@/contexts/CurrencyContext";
import { useArtistPlan } from "@/hooks/useArtistPlan";
import { FeatureLimitBanner } from "@/components/premium/FeatureLimitBanner";

// Lazy load heavy chart components
const LazyEarningsChart = lazy(() => import("./earnings/EarningsChart"));

interface Transaction {
  id: string;
  amount: number;
  currency: string;
  status: 'completed' | 'pending' | 'failed';
  created_at: string;
  title: string;
  type: 'artwork' | 'milestone';
  category: 'Sale' | 'Payout';
  buyer_id: string | null;
}

interface ArtistEarningsProps {
  isLoading: boolean;
}

const ArtistEarnings = ({ isLoading }: ArtistEarningsProps) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { isProArtist, loading: planLoading } = useArtistPlan(user?.id);
  const { formatPrice, convertPrice } = useCurrency();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState("year");
  const [showAll, setShowAll] = useState(false);
  const [showUpgradePrompt, setShowUpgradePrompt] = useState(false);

  const [exportingCsv, setExportingCsv] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);

  const handleCsvExport = async () => {
    if (!isProArtist) { navigate('/artist-dashboard?tab=membership'); return; }
    if (exportingCsv || transactions.length === 0) return;
    setExportingCsv(true);
    try {
      const headers = ['ID', 'Date', 'Type', 'Item', 'Amount', 'Currency', 'Status'];
      const rows = transactions.map(t => [
        t.id,
        new Date(t.created_at).toLocaleDateString(),
        t.category,
        t.title,
        Number(t.amount).toFixed(2),
        t.currency || 'USD',
        t.status
      ]);
      const csv = [headers, ...rows].map(r => r.map(csvCell).join(',')).join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `artswarit-earnings-${new Date().toISOString().split('T')[0]}.csv`;
      link.click();
      URL.revokeObjectURL(url);
    } finally {
      setExportingCsv(false);
    }
  };

  const handlePdfExport = async () => {
    if (!isProArtist) { navigate('/artist-dashboard?tab=membership'); return; }
    if (exportingPdf) return;
    setExportingPdf(true);
    try {
      // Build a print-ready page in a new window
      const rows = transactions.map(t => `
        <tr>
          <td>${escapeHtml(t.id.slice(0, 8))}&hellip;</td>
          <td>${new Date(t.created_at).toLocaleDateString()}</td>
          <td>${escapeHtml(t.category)}</td>
          <td>${escapeHtml(t.title)}</td>
          <td>${Number(t.amount).toFixed(2)} ${escapeHtml(t.currency || 'USD')}</td>
          <td>${t.status === 'completed' ? 'Completed' : 'Pending'}</td>
        </tr>`).join('');
      const html = `<!DOCTYPE html><html><head><title>Artswarit Earnings Report</title>
        <style>body{font-family:sans-serif;padding:32px}h1{font-size:20px;margin-bottom:16px}table{width:100%;border-collapse:collapse}th,td{border:1px solid #e2e8f0;padding:8px 12px;text-align:left;font-size:13px}th{background:#f8fafc;font-weight:700}</style>
        </head><body>
        <h1>Artswarit — Earnings Report (${new Date().toLocaleDateString()})</h1>
        <p>Total transactions: ${transactions.length}</p>
        <table><thead><tr><th>ID</th><th>Date</th><th>Type</th><th>Item</th><th>Amount</th><th>Status</th></tr></thead>
        <tbody>${rows}</tbody></table></body></html>`;
      const win = window.open('', '_blank');
      if (win) { win.document.write(html); win.document.close(); win.print(); }
    } finally {
      setExportingPdf(false);
    }
  };

  const fetchTransactions = useCallback(async (signal?: AbortSignal) => {
    if (!user?.id) return;

    try {
      // Fetch both Artwork transactions and Milestone payments
      const [transactionsRes, paymentsRes] = await Promise.all([
        supabase
          .from('transactions')
          .select('*, artworks(title)')
          .eq('seller_id', user.id)
          .abortSignal(signal),
        supabase
          .from('payments')
          .select('*, milestone:milestone_id(title)')
          .eq('artist_id', user.id)
          .abortSignal(signal)
      ]);

      const isAbortError = (error: any) => 
        error?.name === 'AbortError' || 
        error?.message?.includes('signal is aborted');

      if (transactionsRes.error && !isAbortError(transactionsRes.error)) throw transactionsRes.error;
      if (paymentsRes.error && !isAbortError(paymentsRes.error)) throw paymentsRes.error;

      // Transform transactions (Artwork sales)
      const artworkTransactions: Transaction[] = (transactionsRes.data || []).map((t: any) => ({
        id: t.id,
        amount: Number(t.amount),
        currency: t.currency || 'USD', // Transactions table lacks currency, defaulting to USD
        created_at: t.created_at,
        status: t.status === 'success' || t.status === 'completed' ? 'completed' : t.status === 'pending' ? 'pending' : 'failed',
        title: t.artworks?.title || 'Artwork Sale',
        type: 'artwork',
        category: 'Sale',
        buyer_id: t.buyer_id
      }));

      // Transform payments (Milestone payouts)
      const milestonePayments: Transaction[] = (paymentsRes.data || []).map((p: any) => ({
        id: p.id,
        amount: Number(p.artist_payout || p.amount),
        currency: p.currency || 'USD',
        created_at: p.created_at,
        status: p.status === 'success' || p.status === 'completed' ? 'completed' : p.status === 'pending' ? 'pending' : 'failed',
        title: p.milestone?.title || 'Milestone Payout',
        type: 'milestone',
        category: 'Payout',
        buyer_id: p.client_id
      }));

      // Merge and sort
      const merged = [...artworkTransactions, ...milestonePayments].sort((a, b) => 
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );

      setTransactions(merged);
    } catch (err: any) {
      if (err.name === 'AbortError' || err.message?.includes('signal is aborted')) return;
      console.error('Error fetching unified transactions:', err);
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    const controller = new AbortController();
    fetchTransactions(controller.signal);
    return () => controller.abort();
  }, [fetchTransactions]);

  // Realtime subscription
  useEffect(() => {
    if (!user?.id) return;

    const controller = new AbortController();

    const channel = supabase
      .channel(`transactions-realtime:${user?.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'transactions',
          filter: `seller_id=eq.${user.id}`
        },
        () => {
          if (!controller.signal.aborted) {
            fetchTransactions(controller.signal);
          }
        }
      )
      .subscribe();

    return () => {
      controller.abort();
      supabase.removeChannel(channel);
    };
  }, [user?.id, fetchTransactions]);

  // Generate monthly data from transactions
  const monthlyData = useMemo(() => {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const currentYear = new Date().getFullYear();
    
    const monthlyTotals = months.map((name, index) => {
      const monthTransactions = transactions.filter(t => {
        const date = new Date(t.created_at);
        return date.getMonth() === index && 
               date.getFullYear() === currentYear && 
               t.status === 'completed';
      });
      
      const earnings = monthTransactions.reduce((sum, t) => sum + convertPrice(Number(t.amount), t.currency || 'USD'), 0);
      return { name, earnings };
    });
    
    return monthlyTotals;
  }, [transactions, convertPrice]);

  const { totalEarnings, pendingEarnings, avgPerSale, completedCount } = useMemo(() => {
    const completed = transactions.filter(t => t.status === 'completed');
    const pending = transactions.filter(t => t.status === 'pending');

    const total = completed.reduce((sum, t) => sum + convertPrice(Number(t.amount), t.currency || 'USD'), 0);
    const pendingTotal = pending.reduce((sum, t) => sum + convertPrice(Number(t.amount), t.currency || 'USD'), 0);
    const avg = completed.length > 0 ? Math.round(total / completed.length) : 0;

    return {
      totalEarnings: total,
      pendingEarnings: pendingTotal,
      avgPerSale: avg,
      completedCount: completed.length
    };
  }, [transactions, convertPrice]);

  if (isLoading || loading) {
    return (
      <div className="space-y-6">
        <div className="h-10 w-48 bg-muted animate-pulse rounded-md"></div>
        <div className="h-64 bg-muted animate-pulse rounded-md"></div>
        <div className="h-64 bg-muted animate-pulse rounded-md"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6 sm:space-y-10 animate-in fade-in duration-700">
      {showUpgradePrompt && !isProArtist && (
        <FeatureLimitBanner 
          title="Unlock financial reports"
          description="Upgrade to Pro to export PDF reports and CSV data for your earnings."
          onUpgrade={() => navigate('/artist-dashboard?tab=membership')}
        />
      )}
      
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 sm:gap-6">
        <div className="space-y-1">
          <h2 className="font-medium text-xl sm:text-2xl lg:text-3xl flex items-center gap-2 sm:gap-3 tracking-tight">
            Earnings and analytics
            {isProArtist && <Crown className="h-4 w-4 sm:h-6 sm:w-6 text-warning fill-warning animate-pulse" />}
          </h2>
          <p className="text-muted-foreground text-[10px] sm:text-sm font-medium">Track your revenue and export reports</p>
        </div>
        <div className="flex flex-col xs:flex-row w-full xs:w-auto gap-2 sm:gap-3">
          <Button 
            variant="outline" 
            size="lg"
            className="flex-1 sm:flex-none h-12 rounded-xl sm:rounded-2xl flex items-center gap-2 font-bold transition-[box-shadow,background-color,border-color,color,fill,stroke] hover:bg-primary/5 border-primary/10 focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
            loading={exportingPdf}
            loadingText="Preparing PDF…"
            onClick={handlePdfExport}
          >
            <span className="text-[10px] sm:text-sm whitespace-nowrap">Download PDF report</span>
          </Button>
          <Button 
            variant="outline" 
            size="lg"
            className="flex-1 xs:flex-none h-11 sm:h-12 rounded-xl sm:rounded-2xl flex items-center justify-center gap-2 font-bold transition-[box-shadow,background-color,border-color,color,fill,stroke] hover:bg-primary/5 border-primary/10 focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1"
            loading={exportingCsv}
            loadingText="Exporting…"
            onClick={handleCsvExport}
          >
            {isProArtist ? <Download className="h-3 w-3 sm:h-4 sm:w-4" /> : <Lock className="h-3 w-3 sm:h-4 sm:w-4" />}
            <span className="text-[10px] sm:text-sm whitespace-nowrap">Export CSV</span>
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
        <Card className="border-primary/10 hover:border-primary/30 transition-[background-color,border-color,color,fill,stroke] rounded-3xl sm:rounded-[2rem] bg-background/50 backdrop-blur-md overflow-hidden group">
          <CardHeader className="pb-1 sm:pb-2 pt-4 sm:pt-8 px-4 sm:px-8">
            <CardTitle className="text-caption2 sm:text-xs font-medium text-muted-foreground uppercase tracking-[0.07em] opacity-60">
              Total earnings
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 sm:px-8 pb-4 sm:pb-8">
            <div className="text-2xl sm:text-4xl font-medium text-foreground tracking-tighter tabular-nums group-hover:scale-105 transition-transform origin-left duration-500">
              {formatPrice(totalEarnings)}
            </div>
            {/* Tip 18: the gap under a stacked number equals the label's own font size (10px mobile / 14px desktop). */}
            <p className="text-[10px] sm:text-sm text-muted-foreground mt-2.5 sm:mt-3.5 font-medium">Lifetime revenue</p>
          </CardContent>
        </Card>
        
        <Card className="border-primary/10 hover:border-primary/30 transition-[background-color,border-color,color,fill,stroke] rounded-3xl sm:rounded-[2rem] bg-background/50 backdrop-blur-md overflow-hidden group">
          <CardHeader className="pb-1 sm:pb-2 pt-4 sm:pt-8 px-4 sm:px-8">
            <CardTitle className="text-caption2 sm:text-xs font-medium text-muted-foreground uppercase tracking-[0.07em] opacity-60">
              Pending payments
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 sm:px-8 pb-4 sm:pb-8">
            <div className="text-2xl sm:text-4xl font-medium text-warning tracking-tighter tabular-nums group-hover:scale-105 transition-transform origin-left duration-500">
              {formatPrice(pendingEarnings)}
            </div>
            <p className="text-[10px] sm:text-sm text-muted-foreground mt-2.5 sm:mt-3.5 font-medium">Processing cycle</p>
          </CardContent>
        </Card>
        
        <Card className="border-primary/10 hover:border-primary/30 transition-[background-color,border-color,color,fill,stroke] rounded-3xl sm:rounded-[2rem] bg-background/50 backdrop-blur-md overflow-hidden group sm:col-span-2 lg:col-span-1">
          <CardHeader className="pb-1 sm:pb-2 pt-4 sm:pt-8 px-4 sm:px-8">
            <CardTitle className="text-caption2 sm:text-xs font-medium text-muted-foreground uppercase tracking-[0.07em] opacity-60">
              Average per sale
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 sm:px-8 pb-4 sm:pb-8">
            <div className="text-2xl sm:text-4xl font-medium text-primary tracking-tighter tabular-nums group-hover:scale-105 transition-transform origin-left duration-500">
              {formatPrice(avgPerSale)}
            </div>
            <p className="text-[10px] sm:text-sm text-muted-foreground mt-2.5 sm:mt-3.5 font-medium">From {completedCount} sales</p>
          </CardContent>
        </Card>
      </div>

      <Suspense fallback={<div className="h-[350px] sm:h-[450px] bg-muted/20 animate-pulse rounded-[2rem] flex items-center justify-center border-2 border-dashed border-muted">Loading chart...</div>}>
        <LazyEarningsChart data={monthlyData} period={period} onPeriodChange={setPeriod} />
      </Suspense>

      <Card className="border-primary/10 rounded-[2rem] overflow-hidden bg-background/50 backdrop-blur-md">
        <CardHeader className="p-6 sm:p-10 border-b border-primary/10 bg-primary/5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <CardTitle className="text-xl sm:text-2xl font-medium tracking-tight">Recent transactions</CardTitle>
              <CardDescription className="text-sm font-medium">Your latest earnings from artwork sales</CardDescription>
            </div>
            {transactions.length > 0 && (
              <Button variant="ghost" size="sm" onClick={() => setShowAll(!showAll)} className="w-fit font-bold text-primary hover:bg-primary/5 rounded-xl px-4 min-h-[48px] active:scale-95 transition-[transform,background-color,border-color,color,fill,stroke]">
                {showAll ? 'Show fewer' : `Show all ${transactions.length} transactions`}
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="hidden sm:block overflow-x-auto">
            <Table className="border-collapse">
              <TableHeader>
                <TableRow className="bg-muted/30 hover:bg-muted/30">
                  <TableHead className="h-auto px-8 py-5 font-medium text-[10px] uppercase tracking-[0.07em] text-muted-foreground/70">Date</TableHead>
                  <TableHead className="h-auto px-8 py-5 font-medium text-[10px] uppercase tracking-[0.07em] text-muted-foreground/70">Type</TableHead>
                  <TableHead className="h-auto px-8 py-5 font-medium text-[10px] uppercase tracking-[0.07em] text-muted-foreground/70">Item</TableHead>
                  <TableHead numeric className="h-auto px-8 py-5 font-medium text-[10px] uppercase tracking-[0.07em] text-muted-foreground/70">Amount</TableHead>
                  <TableHead className="h-auto px-8 py-5 font-medium text-[10px] uppercase tracking-[0.07em] text-muted-foreground/70">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="divide-y divide-border/10">
                {transactions.length === 0 ? (
                  <TableRow className="hover:bg-transparent">
                    <TableCell colSpan={5} className="px-8 py-16">
                      <div className="mx-auto flex max-w-sm flex-col items-center gap-2 text-center">
                        <p className="font-medium text-foreground">No transactions yet</p>
                        <p className="text-sm text-muted-foreground">
                          Sales and milestone payouts land here as soon as a client pays you.
                        </p>
                        <Button
                          variant="outline"
                          className="mt-2 rounded-xl"
                          onClick={() => navigate('/artist-dashboard?tab=works')}
                        >
                          Add an artwork to sell
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  (showAll ? transactions : transactions.slice(0, 10)).map(transaction => (
                    <TableRow key={transaction.id} className="group hover:bg-primary/[0.02]">
                      <TableCell className="px-8 py-6 text-sm font-normal text-foreground/80 tabular-nums">{new Date(transaction.created_at).toLocaleDateString()}</TableCell>
                      <TableCell className="px-8 py-6">
                        <span className={cn(
                          "inline-flex items-center rounded-lg px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-wider",
                          transaction.type === "artwork"
                            ? "bg-info-muted text-info-text"
                            : "bg-primary/10 text-primary"
                        )}>
                          {transaction.type}
                        </span>
                      </TableCell>
                      <TableCell className="max-w-[200px] truncate px-8 py-6 text-sm font-medium text-foreground">{transaction.title}</TableCell>
                      <TableCell numeric className="px-8 py-6 font-medium text-foreground">{formatPrice(Number(transaction.amount), transaction.currency || 'USD')}</TableCell>
                      <TableCell className="px-8 py-6">
                        <span className={cn(
                          "inline-flex items-center rounded-xl px-4 py-1.5 text-xs font-medium uppercase tracking-wider",
                          transaction.status === "completed"
                            ? "bg-success-muted text-success-text"
                            : "bg-warning-muted text-warning-text"
                        )}>
                          {transaction.status === "completed" ? "Completed" : "Pending"}
                        </span>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          {/* Mobile Card-based List */}
          <div className="sm:hidden divide-y divide-border/10">
            {transactions.length === 0 ? (
              <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
                <p className="font-medium text-foreground">No transactions yet</p>
                <p className="text-sm text-muted-foreground">
                  Sales and milestone payouts land here as soon as a client pays you.
                </p>
                <Button
                  variant="outline"
                  className="mt-2 rounded-xl"
                  onClick={() => navigate('/artist-dashboard?tab=works')}
                >
                  Add an artwork to sell
                </Button>
              </div>
            ) : (
              (showAll ? transactions : transactions.slice(0, 8)).map(transaction => (
                <div key={transaction.id} className="p-6 space-y-4 hover:bg-muted/30 transition-colors">
                  <div className="flex items-start justify-between">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className={cn(
                          "inline-flex items-center rounded-lg px-2 py-0.5 text-caption2 font-medium uppercase tracking-wider",
                          transaction.type === "artwork" 
                            ? "bg-info-muted text-info-text" 
                            : "bg-primary/10 text-primary"
                        )}>
                          {transaction.type}
                        </span>
                        <div className="font-mono text-[10px] text-muted-foreground uppercase tracking-[0.07em]">
                          {new Date(transaction.created_at).toLocaleDateString()}
                        </div>
                      </div>
                      <div className="text-sm font-bold text-foreground line-clamp-1">
                        {transaction.title}
                      </div>
                    </div>
                    <span className={cn(
                      "inline-flex items-center rounded-lg px-3 py-1 text-[10px] font-medium uppercase tracking-wider",
                      transaction.status === "completed" 
                        ? "bg-success-muted text-success-text" 
                        : "bg-warning-muted text-warning-text"
                    )}>
                      {transaction.status === "completed" ? "Completed" : "Pending"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-muted-foreground/60 uppercase tracking-[0.07em]">Amount</span>
                    <span className="text-lg font-medium text-foreground tabular-nums">
                      {formatPrice(Number(transaction.amount), transaction.currency || 'USD')}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </CardContent>
        {transactions.length > 8 && !showAll && (
          <CardFooter className="border-t border-border/10 p-6 sm:p-8 flex justify-center bg-muted/5">
            <Button variant="outline" onClick={() => setShowAll(true)} className="w-full sm:w-auto font-medium text-xs uppercase tracking-[0.07em] h-12 rounded-2xl border-primary/20 hover:bg-primary/5">
              Show all {transactions.length} transactions
            </Button>
          </CardFooter>
        )}
      </Card>
    </div>
  );
};

export default ArtistEarnings;