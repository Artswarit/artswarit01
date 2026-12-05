import { useState, useEffect, useCallback } from 'react';
import { track } from '@/lib/analytics';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import {
  AlertTriangle, CheckCircle, DollarSign, Shield, Clock,
  Wallet, CreditCard, Eye, FileText, ExternalLink, MessageSquare, Send, Scale
} from 'lucide-react';
import { format } from 'date-fns';
import { writeAuditLog } from './auditHelpers';
import { toast } from 'sonner';
import { openSignedStorageUrl } from '@/lib/storage/signedUrl';
import { cn } from '@/lib/utils';
import LogoLoader from '@/components/ui/LogoLoader';
import { useCurrency } from '@/contexts/CurrencyContext';

/* ── Types ── */
interface DisputeItem {
  id: string;
  project_id: string;
  milestone_id: string | null;
  raised_by: string;
  reason: string;
  description: string | null;
  status: string;
  resolution: string | null;
  resolved_at: string | null;
  resolved_by: string | null;
  created_at: string;
  updated_at: string;
  project_title?: string;
  client_id?: string;
  artist_id?: string;
  milestone_title?: string;
  milestone_amount?: number;
  client_name?: string;
  artist_name?: string;
  raised_by_name?: string;
  currency?: string;
}

interface Evidence {
  id: string;
  description: string | null;
  file_url: string | null;
  file_name: string | null;
  created_at: string;
  submitted_by: string;
}

/* ── Component ── */
export default function DisputeSettlement() {
  const { user } = useAuth();
  const { formatPrice, userCurrencySymbol } = useCurrency();
  const [disputes, setDisputes] = useState<DisputeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDispute, setSelectedDispute] = useState<DisputeItem | null>(null);
  const [evidence, setEvidence] = useState<Evidence[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  
  // Action states
  const [resolution, setResolution] = useState('');
  const [processing, setProcessing] = useState(false);
  const [adminMessage, setAdminMessage] = useState('');
  
  // Custom Settlement Mode
  const [customMode, setCustomMode] = useState(false);
  const [customArtistPayout, setCustomArtistPayout] = useState<string>('0');
  const [customClientRefund, setCustomClientRefund] = useState<string>('0');

  const fetchDisputes = useCallback(async () => {
    setLoading(true);
    try {
      const { data: rawDisputes, error } = await supabase
        .from('disputes')
        .select(`
          *,
          project:projects(title, client_id, artist_id, budget, currency),
          milestone:project_milestones(title, amount)
        `)
        .order('created_at', { ascending: false });

      if (error) throw error;

      const userIds = new Set<string>();
      (rawDisputes || []).forEach((d: any) => {
        if (d.raised_by) userIds.add(d.raised_by);
        if (d.project?.client_id) userIds.add(d.project.client_id);
        if (d.project?.artist_id) userIds.add(d.project.artist_id);
      });

      let nameMap: Record<string, string> = {};
      if (userIds.size > 0) {
        const { data: profiles } = await supabase
          .from('profiles')
          .select('id, full_name')
          .in('id', Array.from(userIds));
        (profiles || []).forEach((p: any) => { nameMap[p.id] = p.full_name || p.id.slice(0, 8); });
      }

      const mapped: DisputeItem[] = (rawDisputes || []).map((d: any) => ({
        ...d,
        project_title: d.project?.title,
        client_id: d.project?.client_id,
        artist_id: d.project?.artist_id,
        milestone_title: d.milestone?.title,
        milestone_amount: d.milestone?.amount || d.project?.budget || 0,
        currency: d.project?.currency || 'USD',
        client_name: nameMap[d.project?.client_id] || d.project?.client_id?.slice(0, 8),
        artist_name: nameMap[d.project?.artist_id] || d.project?.artist_id?.slice(0, 8),
        raised_by_name: nameMap[d.raised_by] || d.raised_by?.slice(0, 8),
      }));

      setDisputes(mapped);
    } catch (err) {
      toast.error('Failed to load disputes');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDisputes();
    const channel = supabase
      .channel('admin-disputes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'disputes' }, fetchDisputes)
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [fetchDisputes]);

  const fetchEvidence = async (disputeId: string) => {
    try {
      const { data } = await supabase.from('dispute_evidence').select('*').eq('dispute_id', disputeId).order('created_at');
      setEvidence(data || []);
    } catch { setEvidence([]); }
  };

  const openDetails = async (d: DisputeItem) => {
    setSelectedDispute(d);
    setResolution('');
    setAdminMessage('');
    setCustomMode(false);
    // Default effect: an amount where a wrong guess costs real money is never
    // preselected, so both split fields start empty.
    setCustomArtistPayout('');
    setCustomClientRefund('');
    await fetchEvidence(d.id);
    setDialogOpen(true);
  };

  /* ── Communications ── */
  const handleSendMessage = async () => {
    if (!selectedDispute || !adminMessage.trim()) return;
    setProcessing(true);
    try {
      const msg = `Official Platform Dispute Update: ${adminMessage}`;
      if (selectedDispute.client_id) {
        await supabase.from('notifications').insert({ user_id: selectedDispute.client_id, title: 'Admin Dispute Message', message: msg, type: 'info' });
      }
      if (selectedDispute.artist_id) {
        await supabase.from('notifications').insert({ user_id: selectedDispute.artist_id, title: 'Admin Dispute Message', message: msg, type: 'info' });
      }
      await writeAuditLog(user?.id || 'system', 'ADMIN_DISPUTE_MESSAGE_SENT', selectedDispute.id, adminMessage);
      toast.success('Official communication broadcasted to client and artist.');
      setAdminMessage('');
    } catch (err) {
      toast.error('Failed to dispatch message');
    } finally { setProcessing(false); }
  };

  /* ── Settlements ── */
  const completeSettlement = async (d: DisputeItem, res: string, status: string, artistPayout: number, clientRefund: number, logType: string) => {
    setProcessing(true);
    try {
      const { data, error } = await supabase.functions.invoke('resolve-dispute', {
        body: {
          disputeId: d.id,
          resolution: res,
          status,
          artistPayout,
          clientRefund,
          logType
        }
      });

      if (error || data?.error) {
        throw new Error(error?.message || data?.error || 'Settlement failed to complete execution.');
      }

      toast.success('Dispute resolved securely. Financial transfers initiated.');

      const ctx = {
        dispute_id: d.id,
        project_id: d.project_id,
        milestone_id: d.milestone_id,
        artist_id: d.artist_id,
        client_id: d.client_id,
        currency: d.currency ?? 'USD',
        resolution: res,
      };
      track('dispute_resolved', { ...ctx, status, artist_payout: artistPayout, client_refund: clientRefund });
      if (status === 'resolved_cancelled' && clientRefund > 0) {
        track('refund_processed', { ...ctx, amount: clientRefund });
      } else if (status === 'resolved_split') {
        if (clientRefund > 0) track('partial_refund_processed', { ...ctx, refund_amount: clientRefund, payout_amount: artistPayout });
        if (artistPayout > 0) track('escrow_released_after_dispute', { ...ctx, amount: artistPayout, release_type: 'split' });
      } else if (status === 'resolved_approved' && artistPayout > 0) {
        track('escrow_released_after_dispute', { ...ctx, amount: artistPayout, release_type: 'full_to_artist' });
      }

      fetchDisputes();
      setDialogOpen(false);
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || 'Settlement failed securely');
    } finally { setProcessing(false); }
  };

  const handleNeutralHold = async (d: DisputeItem) => {
    if (!resolution.trim()) return;
    setProcessing(true);
    try {
      await supabase.from('disputes').update({ status: 'under_review', updated_at: new Date().toISOString() }).eq('id', d.id);
      await writeAuditLog(user?.id || 'system', 'DISPUTE_NEUTRAL_HOLD', d.id, resolution);
      track('dispute_review_started', {
        dispute_id: d.id,
        project_id: d.project_id,
        milestone_id: d.milestone_id,
        artist_id: d.artist_id,
        client_id: d.client_id,
        reason: resolution,
      });
      toast.success('Funds placed on Neutral Hold block');
      fetchDisputes();
      setDialogOpen(false);
    } catch (err) {
      toast.error('Hold failed');
    } finally { setProcessing(false); }
  };

  const statusBadge = (s: string) => {
    const map: Record<string, { cls: string; label: string }> = {
      open:               { cls: 'bg-warning-muted text-warning-text border-warning/30', label: 'Open' },
      under_review:       { cls: 'bg-info-muted text-info-text border-info/30', label: 'Funds on hold' },
      resolved_approved:  { cls: 'bg-success-muted text-success-text border-success/30', label: 'Released to artist' },
      resolved_revision:  { cls: 'bg-warning-muted text-warning-text border-warning/30', label: 'Revision requested' },
      resolved_cancelled: { cls: 'bg-info-muted text-info-text border-info/30', label: 'Refunded to client' },
      resolved_split:     { cls: 'bg-accent text-accent-foreground border-primary/30', label: 'Split' },
    };
    const c = map[s] || map.open;
    return <Badge className={`${c.cls} border text-[10px]`}>{c.label}</Badge>;
  };

  const fmt = (n: number) => formatPrice(n);
  const splitTotal = Number(customArtistPayout || 0) + Number(customClientRefund || 0);
  const splitIsValid = splitTotal > 0 && splitTotal <= (selectedDispute?.milestone_amount || 0);
  const isResolved = (s: string) => s.startsWith('resolved');
  const activeDisputes = disputes.filter(d => !isResolved(d.status));
  const resolvedDisputes = disputes.filter(d => isResolved(d.status));

  if (loading) return <div className="flex items-center justify-center p-12"><LogoLoader text="Loading disputes…" /></div>;

  return (
    <>
      <Card className="border shadow-sm">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-warning-muted"><DollarSign className="h-6 w-6 text-warning" /></div>
            <div>
              <CardTitle className="text-xl font-bold">Disputes</CardTitle>
              <CardDescription className="text-xs">Hold funds, split payouts and settle conflicts between clients and artists.</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
            {[
              { label: 'All disputes', value: disputes.length, icon: FileText, color: 'text-muted-foreground' },
              { label: 'Open', value: activeDisputes.length, icon: AlertTriangle, color: 'text-warning' },
              { label: 'Funds on hold', value: disputes.filter(d => d.status === 'under_review').length, icon: Shield, color: 'text-info' },
              { label: 'Settled', value: resolvedDisputes.length, icon: CheckCircle, color: 'text-success' },
            ].map(s => (
              <div key={s.label} className="p-4 rounded-2xl bg-muted/30 border border-muted text-center">
                <s.icon className={`h-5 w-5 mx-auto ${s.color}`} />
                <p className="mt-2 text-2xl font-black text-foreground leading-[1.2] tabular-nums">{s.value}</p>
                <p className="mt-[11px] text-caption2 font-bold uppercase tracking-widest text-muted-foreground leading-[1.4]">{s.label}</p>
              </div>
            ))}
          </div>

          <Tabs defaultValue="active" className="w-full">
            <TabsList className="w-full bg-muted/40 p-1 mb-4 h-auto rounded-xl">
              <TabsTrigger value="active" className="flex-1 min-h-11 text-sm font-bold">Open ({activeDisputes.length})</TabsTrigger>
              <TabsTrigger value="resolved" className="flex-1 min-h-11 text-sm font-bold">Settled ({resolvedDisputes.length})</TabsTrigger>
            </TabsList>

            <TabsContent value="active" className="space-y-4 animate-in fade-in slide-in-from-top-2 duration-500">
               {activeDisputes.length === 0 ? (
                 <div className="text-center py-20 rounded-[2.5rem] border-2 border-dashed border-muted bg-muted/5">
                   <div className="w-16 h-16 rounded-full bg-success-muted flex items-center justify-center mx-auto mb-4">
                      <Shield className="h-8 w-8 text-success" />
                   </div>
                   <p className="text-sm font-semibold text-foreground">No open disputes</p>
                   <p className="mt-1 text-xs text-muted-foreground">Every escrow balance is settled. Nothing needs a decision right now.</p>
                 </div>
               ) : activeDisputes.map(d => (
                 <div key={d.id} className={cn(
                    "group relative bg-card border rounded-[2rem] p-6 sm:p-8 transition-all hover:shadow-2xl hover:shadow-primary/5 hover:border-primary/20",
                    d.status === 'under_review' ? 'border-l-8 border-l-info' : 'border-l-8 border-l-warning'
                 )}>
                   <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
                     <div className="space-y-4 flex-1">
                       <div className="flex items-center gap-3 flex-wrap">
                         <h4 className="font-black text-lg sm:text-xl tracking-tight leading-none">{d.project_title || 'Project'}</h4>
                         {statusBadge(d.status)}
                       </div>
                       
                       <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div className="space-y-1">
                             <p className="text-caption2 font-black uppercase tracking-widest text-muted-foreground opacity-60">Held in escrow</p>
                             <p className="flex items-baseline gap-2 text-lg font-black text-primary tabular-nums">{fmt(d.milestone_amount || 0)} <span className="text-caption2 font-bold text-muted-foreground bg-muted/50 px-2 py-0.5 rounded">{d.milestone_title || 'Deposit'}</span></p>
                          </div>
                          <div className="space-y-1">
                             <p className="text-caption2 font-black uppercase tracking-widest text-muted-foreground opacity-60">Raised</p>
                             <p className="text-xs font-bold text-foreground/80 flex items-center gap-2 pt-1">
                                <Clock className="h-3 w-3" />
                                Raised {format(new Date(d.created_at), 'MMM d, h:mm a')}
                             </p>
                          </div>
                       </div>

                       <div className="flex flex-wrap items-center gap-3 p-3 rounded-2xl bg-muted/30 border border-muted/50">
                          <div className="flex items-center gap-2 pr-3 border-r border-muted/50 last:border-0 truncate">
                             <div className="w-5 h-5 rounded-full bg-info-muted flex items-center justify-center text-caption2 font-black text-info-text">CL</div>
                             <span className="text-caption2 font-bold text-foreground">Client: {d.client_name}</span>
                          </div>
                          <div className="flex items-center gap-2 pr-3 border-r border-muted/50 last:border-0 truncate">
                             <div className="w-5 h-5 rounded-full bg-success-muted flex items-center justify-center text-caption2 font-black text-success-text">AR</div>
                             <span className="text-caption2 font-bold text-foreground">Artist: {d.artist_name}</span>
                          </div>
                          <div className="flex items-center gap-2 truncate">
                             <div className="w-5 h-5 rounded-full bg-warning-muted flex items-center justify-center text-caption2 font-black text-warning-text">RB</div>
                             <span className="text-caption2 font-bold text-foreground">Raised by: {d.raised_by_name}</span>
                          </div>
                       </div>
                     </div>

                     <div className="w-full lg:w-auto flex flex-col gap-2 pt-2 lg:pt-0">
                        <Button onClick={() => openDetails(d)} className="h-12 px-8 rounded-xl sm:rounded-2xl bg-primary hover:bg-primary/90 text-primary-foreground font-black text-sm shadow-token-brand tap-scale transition-colors" size="lg">
                           Review and settle
                        </Button>
                        <p className="text-center text-caption2 text-muted-foreground">Decide where {fmt(d.milestone_amount || 0)} goes</p>
                     </div>
                   </div>
                 </div>
               ))}
            </TabsContent>

            <TabsContent value="resolved" className="space-y-4">
              {resolvedDisputes.length === 0 ? (
                <div className="text-center py-10">
                  <p className="text-sm font-semibold text-foreground">Nothing settled yet</p>
                  <p className="mt-1 text-xs text-muted-foreground">Once you settle a dispute, the decision and its payouts stay here as a record.</p>
                </div>
              ) : resolvedDisputes.map(d => (
                <div key={d.id} className="bg-card border rounded-2xl p-4 opacity-75 hover:opacity-100 transition-opacity">
                  <div className="flex items-center justify-between gap-4">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="font-bold text-sm truncate">{d.project_title}</h4>
                        {statusBadge(d.status)}
                      </div>
                      <p className="text-xs text-muted-foreground line-clamp-1">{d.resolution}</p>
                    </div>
                    <Button variant="secondary" size="sm" onClick={() => openDetails(d)} className="shrink-0 rounded-lg min-h-11">View decision</Button>
                  </div>
                </div>
              ))}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {/* ── Detail Arbitration Dialog ── */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <div className="flex justify-between items-start">
              <div>
                <DialogTitle className="text-xl font-black flex items-center gap-2"><DollarSign className="h-5 w-5" /> Settle dispute</DialogTitle>
                <DialogDescription className="mt-1">Read the evidence before you move money. Settlements are final.</DialogDescription>
              </div>
            </div>
          </DialogHeader>

          {selectedDispute && (
            <div className="space-y-6 pt-2">
              {/* Financial Dashboard */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div><p className="text-caption2 font-bold uppercase tracking-widest text-muted-foreground leading-[1.4]">Held in escrow</p><p className="mt-[11px] text-2xl font-black text-primary leading-[1.2] tabular-nums">{fmt(selectedDispute.milestone_amount || 0)}</p></div>
                <div><p className="text-caption2 font-bold uppercase tracking-widest text-muted-foreground leading-[1.4]">Status</p><div className="mt-[11px]">{statusBadge(selectedDispute.status)}</div></div>
                <div><p className="text-caption2 font-bold uppercase tracking-widest text-muted-foreground leading-[1.4]">Client</p><p className="mt-[11px] font-semibold text-sm">{selectedDispute.client_name}</p></div>
                <div><p className="text-caption2 font-bold uppercase tracking-widest text-muted-foreground leading-[1.4]">Artist</p><p className="mt-[11px] font-semibold text-sm">{selectedDispute.artist_name}</p></div>
              </div>

              {/* Dispute Reason & Evidence */}
              <div className="grid md:grid-cols-2 gap-6 items-start border-y py-6">
                <div>
                  <h4 className="font-bold text-sm mb-2 flex items-center gap-2"><AlertTriangle className="h-4 w-4 text-warning" /> Why it was raised</h4>
                  <div className="p-4 rounded-xl bg-muted/40 text-sm leading-relaxed text-foreground">
                    <p className="font-bold mb-1 opacity-80">{selectedDispute.reason.replace(/_/g, ' ')}</p>
                    {selectedDispute.description || 'No additional statements provided.'}
                  </div>
                </div>

                <div>
                  <h4 className="font-bold text-sm mb-2 flex items-center gap-2"><FileText className="h-4 w-4 text-info" /> Evidence ({evidence.length})</h4>
                  <div className="space-y-2">
                    {evidence.length === 0 ? (
                      <div className="p-6 bg-muted/20 border border-dashed rounded-xl text-center">
                        <p className="text-sm font-semibold text-foreground">No evidence uploaded</p>
                        <p className="mt-1 text-xs text-muted-foreground">Ask the client and the artist for files before you settle.</p>
                      </div>
                    ) : (
                      evidence.map(e => (
                        <div key={e.id} className="flex items-center justify-between p-3 border rounded-xl bg-card shadow-sm">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="p-1.5 bg-primary/10 rounded-lg text-primary"><FileText className="h-4 w-4" /></div>
                            <div className="min-w-0"><p className="text-sm font-semibold truncate">{e.file_name || 'Evidence file'}</p><p className="text-[10px] text-muted-foreground">{format(new Date(e.created_at), 'MMM d, yyyy')}</p></div>
                          </div>
                          {/* file_url is a canonical reference into a private
                              bucket, so it is exchanged for a signed URL on
                              click rather than used as a plain href. */}
                          {e.file_url && (
                            <Button
                              variant="secondary"
                              size="icon"
                              className="h-8 w-8 shrink-0 rounded-lg"
                              aria-label="Open evidence file in new tab"
                              onClick={async () => {
                                const ok = await openSignedStorageUrl(e.file_url, 'milestone-submissions');
                                if (!ok) toast.error('Could not open evidence file');
                              }}
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>

              {/* 🚨 NEW FEATURE: Admin Communicator */}
              {!isResolved(selectedDispute.status) && (
                <div className="bg-accent/60 border border-primary/20 p-5 rounded-2xl">
                  <h4 className="font-bold text-sm text-accent-foreground mb-3 flex items-center gap-2"><MessageSquare className="h-4 w-4" /> Message both parties</h4>
                  <p className="text-xs text-muted-foreground mb-3">Ask for more evidence or send a warning. It lands on the client&rsquo;s and the artist&rsquo;s dashboards straight away.</p>
                  <div className="flex flex-col sm:flex-row gap-3">
                    <Label htmlFor="dispute-message" className="sr-only">Message to the client and the artist</Label>
                    <Input id="dispute-message" placeholder="What you need from them" value={adminMessage} onChange={e => setAdminMessage(e.target.value)} className="flex-1 bg-card h-11 border-primary/20" />
                    <Button className="h-11 px-6 shrink-0 rounded-xl" disabled={!adminMessage.trim() || processing} onClick={handleSendMessage}><Send className="h-4 w-4 mr-2" /> Send to both</Button>
                  </div>
                </div>
              )}

              {/* Resolution Form */}
              {isResolved(selectedDispute.status) ? (
                <div className="p-5 rounded-2xl bg-success-muted border border-success/30">
                  <p className="text-caption2 text-success font-black uppercase tracking-widest">Final decision</p>
                  <p className="text-sm mt-2 font-medium">{selectedDispute.resolution}</p>
                </div>
              ) : (
                <div className="space-y-6">
                  <div className="space-y-2">
                    <Label htmlFor="dispute-resolution" className="font-black text-sm flex items-center justify-between">
                      <span>Why you settled it this way</span>
                      <span className="text-destructive text-xs font-bold">Required</span>
                    </Label>
                    <Textarea id="dispute-resolution" placeholder="This is written to the audit trail and cannot be edited later." value={resolution} onChange={e => setResolution(e.target.value)} rows={3} className="text-sm border-primary/20 bg-background resize-none focus-visible:ring-primary/40 rounded-xl" />
                  </div>

                  {/* Settlement Buttons */}
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h4 className="font-bold text-sm">Move the money</h4>
                      <Button variant="ghost" size="sm" onClick={() => setCustomMode(!customMode)} className={cn("text-xs min-h-11", customMode ? 'text-primary bg-accent' : 'text-muted-foreground')}>
                        <Scale className="h-4 w-4 mr-1.5" /> {customMode ? 'Use a preset split' : 'Split it another way'}
                      </Button>
                    </div>

                    {!customMode ? (
                      <div className="flex flex-col sm:flex-row items-stretch gap-3">
                        <Button variant="outline" className="sm:mr-auto h-auto min-h-11 py-4 px-5 flex flex-col items-center justify-center gap-1 rounded-2xl" onClick={() => handleNeutralHold(selectedDispute)} disabled={processing || !resolution.trim()}>
                          <Shield className="h-5 w-5 mb-1" />
                          <span className="font-bold text-sm">Hold the funds</span>
                          <span className="text-caption2 text-muted-foreground">Decide later</span>
                        </Button>

                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button variant="outline" className="h-auto min-h-11 py-4 px-5 flex flex-col items-center justify-center gap-1 rounded-2xl border-success/40 text-success-text hover:bg-success-muted hover:text-success-text" disabled={processing || !resolution.trim()}>
                              <Wallet className="h-5 w-5 mb-1" />
                              <span className="font-bold text-sm">Pay artist {fmt(Math.round((selectedDispute.milestone_amount || 0) * 0.85))}</span>
                              <span className="text-caption2 opacity-80">85% of escrow</span>
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Pay {fmt(Math.round((selectedDispute.milestone_amount || 0) * 0.85))} to {selectedDispute.artist_name}?</AlertDialogTitle>
                              <AlertDialogDescription>
                                That amount leaves escrow for the artist and {selectedDispute.client_name} is refunded nothing.
                                The dispute closes and your reason is written to the audit log. This transfer cannot be undone.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction onClick={() => completeSettlement(selectedDispute, resolution, 'resolved_approved', Math.round((selectedDispute.milestone_amount || 0) * 0.85), 0, 'DISPUTE_RELEASE_ARTIST')}>
                                Pay artist {fmt(Math.round((selectedDispute.milestone_amount || 0) * 0.85))}
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>

                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button variant="outline" className="h-auto min-h-11 py-4 px-5 flex flex-col items-center justify-center gap-1 rounded-2xl border-info/40 text-info-text hover:bg-info-muted hover:text-info-text" disabled={processing || !resolution.trim()}>
                              <CreditCard className="h-5 w-5 mb-1" />
                              <span className="font-bold text-sm">Refund client {fmt(selectedDispute.milestone_amount || 0)}</span>
                              <span className="text-caption2 opacity-80">100% of escrow</span>
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Refund {fmt(selectedDispute.milestone_amount || 0)} to {selectedDispute.client_name}?</AlertDialogTitle>
                              <AlertDialogDescription>
                                The whole escrow balance goes back to the client and {selectedDispute.artist_name} is paid nothing for this milestone.
                                The dispute closes and your reason is written to the audit log. This refund cannot be undone.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction onClick={() => completeSettlement(selectedDispute, resolution, 'resolved_cancelled', 0, selectedDispute.milestone_amount || 0, 'DISPUTE_REFUND_CLIENT')}>
                                Refund client {fmt(selectedDispute.milestone_amount || 0)}
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    ) : (
                      <div className="p-4 border border-primary/20 bg-accent/40 rounded-2xl space-y-4 animate-in fade-in slide-in-from-top-2">
                        <div className="flex flex-wrap justify-between items-baseline gap-2 text-xs font-bold mb-2">
                          <span className="tabular-nums">Available in escrow: {fmt(selectedDispute.milestone_amount || 0)}</span>
                          <span className="text-muted-foreground font-normal">The two amounts together cannot exceed it.</span>
                        </div>
                        <div className="flex flex-col sm:flex-row gap-4">
                          <div className="flex-1 space-y-1.5">
                            <Label htmlFor="split-artist" className="text-xs font-bold">Artist payout ({userCurrencySymbol})</Label>
                            <Input id="split-artist" type="number" min="0" placeholder="0" value={customArtistPayout} onChange={e => setCustomArtistPayout(e.target.value)} className="tabular-nums text-lg font-bold" />
                          </div>
                          <div className="flex-1 space-y-1.5">
                            <Label htmlFor="split-client" className="text-xs font-bold">Client refund ({userCurrencySymbol})</Label>
                            <Input id="split-client" type="number" min="0" placeholder="0" value={customClientRefund} onChange={e => setCustomClientRefund(e.target.value)} className="tabular-nums text-lg font-bold" />
                          </div>
                        </div>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button className="w-full h-12 rounded-xl text-base font-bold" disabled={processing || !resolution.trim() || !splitIsValid}>
                              <Scale className="h-5 w-5 mr-2" /> Split {fmt(splitTotal)}
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Split {fmt(splitTotal)} of escrow?</AlertDialogTitle>
                              <AlertDialogDescription>
                                {fmt(Number(customArtistPayout || 0))} goes to {selectedDispute.artist_name} and {fmt(Number(customClientRefund || 0))} back to {selectedDispute.client_name}.
                                The dispute closes and your reason is written to the audit log. This split cannot be undone.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction onClick={() => completeSettlement(selectedDispute, `Split: ${resolution}`, 'resolved_split', Number(customArtistPayout || 0), Number(customClientRefund || 0), 'DISPUTE_CUSTOM_SPLIT')}>
                                Split {fmt(splitTotal)}
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
