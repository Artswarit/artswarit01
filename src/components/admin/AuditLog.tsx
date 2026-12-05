import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  Search, FileText, Shield, Clock, RotateCcw, Trash2, Ban,
  EyeOff, UserCheck, UserX, DollarSign, Wallet, CreditCard,
  AlertTriangle, ChevronDown
} from 'lucide-react';
import { readAuditLog, type AuditEntry } from './auditHelpers';
import { format } from 'date-fns';
import LogoLoader from '@/components/ui/LogoLoader';

/* ────────────────────────────────────────────────
   Action config
   ──────────────────────────────────────────────── */
const ACTION_CONFIG: Record<string, { icon: any; color: string; label: string; category: string }> = {
  DISPUTE_NEUTRAL_HOLD:     { icon: Shield, color: 'text-info-text bg-info-muted', label: 'Dispute — funds held', category: 'dispute' },
  DISPUTE_RELEASE_ARTIST:   { icon: Wallet, color: 'text-success-text bg-success-muted', label: 'Dispute — released to artist', category: 'dispute' },
  DISPUTE_REFUND_CLIENT:    { icon: CreditCard, color: 'text-info-text bg-info-muted', label: 'Dispute — refunded to client', category: 'dispute' },
  CONTENT_REMOVED:          { icon: Trash2, color: 'text-destructive bg-destructive/10', label: 'Content removed', category: 'moderation' },
  REPORT_DISMISSED:         { icon: FileText, color: 'text-muted-foreground bg-muted', label: 'Report dismissed', category: 'moderation' },
  USER_WARNING:             { icon: AlertTriangle, color: 'text-warning-text bg-warning-muted', label: 'Warning issued', category: 'user' },
  USER_SHADOWBAN:           { icon: EyeOff, color: 'text-muted-foreground bg-muted', label: 'User shadowbanned', category: 'user' },
  USER_SUSPEND:             { icon: Clock, color: 'text-warning-text bg-warning-muted', label: 'User suspended', category: 'user' },
  USER_PERMANENT_BAN:       { icon: Ban, color: 'text-destructive bg-destructive/10', label: 'User permanently banned', category: 'user' },
  USER_UNBAN_PROBATION:     { icon: RotateCcw, color: 'text-warning-text bg-warning-muted', label: 'User unbanned, on probation', category: 'user' },
  USER_RESTRICTION_LIFTED:  { icon: UserCheck, color: 'text-success-text bg-success-muted', label: 'Restriction lifted', category: 'user' },
};

function getConfig(action: string) {
  return ACTION_CONFIG[action] || {
    icon: FileText, color: 'text-muted-foreground bg-muted', label: action.replace(/_/g, ' '), category: 'other',
  };
}

/* ────────────────────────────────────────────────
   Component
   ──────────────────────────────────────────────── */
export default function AuditLog() {
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterCategory, setFilterCategory] = useState('all');
  const [visibleCount, setVisibleCount] = useState(25);

  const loadLog = useCallback(async () => {
    setLoading(true);
    const data = await readAuditLog();
    setEntries(data);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadLog();
    // Realtime: auto-refresh when new audit entries are inserted
    const channel = supabase
      .channel('admin-audit-log')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'admin_audit_logs' }, () => { loadLog(); })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [loadLog]);

  /* ── Filter & search ── */
  const filtered = entries.filter(e => {
    const matchesSearch = !search.trim() ||
      e.action.toLowerCase().includes(search.toLowerCase()) ||
      e.reason.toLowerCase().includes(search.toLowerCase()) ||
      e.target_id.toLowerCase().includes(search.toLowerCase()) ||
      e.admin_id.toLowerCase().includes(search.toLowerCase());
    const matchesCategory = filterCategory === 'all' || getConfig(e.action).category === filterCategory;
    return matchesSearch && matchesCategory;
  });

  const visible = filtered.slice(0, visibleCount);

  if (loading) return (
    <div className="flex items-center justify-center p-12">
      <LogoLoader text="Loading audit logs…" />
    </div>
  );

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-muted">
            <FileText className="h-5 w-5 text-muted-foreground" />
          </div>
          <div>
            <CardTitle className="text-xl font-bold">Audit history</CardTitle>
            <CardDescription className="text-xs">
              Every action an administrator has taken, oldest to newest.
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {/* Non-deletable notice */}
        <div className="p-3 rounded-xl bg-warning-muted border border-warning/30 mb-6 flex items-start gap-2">
          <Shield className="h-4 w-4 text-warning mt-0.5 shrink-0" />
          <div>
            <p className="text-xs font-bold text-warning">Permanent record</p>
            <p className="text-[10px] text-warning mt-0.5">
              Entries here cannot be edited or deleted, by anyone.
            </p>
          </div>
        </div>

        {/* Search & Filter */}
        <div className="flex flex-col sm:flex-row gap-3 mb-5">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              aria-label="Search the audit log" placeholder="Search actions, reasons or IDs…"
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="pl-9 text-sm"
            />
          </div>
          <Select value={filterCategory} onValueChange={setFilterCategory}>
            <SelectTrigger className="w-full sm:w-44">
              <SelectValue placeholder="All categories" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All categories</SelectItem>
              <SelectItem value="dispute">Disputes</SelectItem>
              <SelectItem value="moderation">Moderation</SelectItem>
              <SelectItem value="user">User actions</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="outline" size="sm" onClick={loadLog} className="shrink-0">
            <RotateCcw className="h-4 w-4 mr-1" /> Refresh
          </Button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-4 gap-2 mb-5">
          <div className="p-2 rounded-lg bg-muted/50 border text-center">
            <p className="text-lg font-black tabular-nums leading-[1.2]">{entries.length}</p>
            <p className="text-caption2 font-bold uppercase tracking-widest text-muted-foreground">Total</p>
          </div>
          <div className="p-2 rounded-lg bg-muted/50 border text-center">
            <p className="text-lg font-black text-warning tabular-nums leading-[1.2]">{entries.filter(e => getConfig(e.action).category === 'dispute').length}</p>
            <p className="text-caption2 font-bold uppercase tracking-widest text-muted-foreground">Disputes</p>
          </div>
          <div className="p-2 rounded-lg bg-muted/50 border text-center">
            <p className="text-lg font-black text-destructive tabular-nums leading-[1.2]">{entries.filter(e => getConfig(e.action).category === 'moderation').length}</p>
            <p className="text-caption2 font-bold uppercase tracking-widest text-muted-foreground">Moderation</p>
          </div>
          <div className="p-2 rounded-lg bg-muted/50 border text-center">
            <p className="text-lg font-black text-info tabular-nums leading-[1.2]">{entries.filter(e => getConfig(e.action).category === 'user').length}</p>
            <p className="text-caption2 font-bold uppercase tracking-widest text-muted-foreground">User</p>
          </div>
        </div>

        {/* Log entries */}
        {filtered.length === 0 ? (
          <div className="text-center py-12">
            <FileText className="h-12 w-12 mx-auto mb-3 text-muted-foreground/30" />
            <p className="text-sm font-bold text-foreground">
              {search.trim() || filterCategory !== 'all' ? 'No entries match your search' : 'No log entries yet'}
            </p>
            <p className="text-xs mt-1 text-muted-foreground">
              {search.trim() || filterCategory !== 'all'
                ? 'Try another term, or widen the category filter.'
                : 'Entries appear here as soon as an administrator acts in one of the other panels.'}
            </p>
            {search.trim() || filterCategory !== 'all' ? (
              <Button
                variant="outline"
                size="sm"
                className="mt-4 min-h-11"
                onClick={() => { setSearch(''); setFilterCategory('all'); }}
              >
                Clear filters
              </Button>
            ) : null}
          </div>
        ) : (
          <div className="space-y-2">
            {visible.map((entry, i) => {
              const config = getConfig(entry.action);
              const Icon = config.icon;
              return (
                <div
                  key={entry.id || i}
                  className="flex items-start gap-3 p-3 rounded-xl border bg-card hover:bg-muted/20 transition-colors"
                >
                  {/* Icon */}
                  <div className={`p-1.5 rounded-lg ${config.color} shrink-0 mt-0.5`}>
                    <Icon className="h-4 w-4" />
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-bold text-xs">{config.label}</p>
                      <Badge variant="outline" className="text-caption2 font-mono">{entry.action}</Badge>
                    </div>
                    <p className="text-xs text-foreground leading-relaxed">{entry.reason}</p>

                    {/* Metadata */}
                    {entry.metadata && Object.keys(entry.metadata).length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-1">
                        {Object.entries(entry.metadata).slice(0, 5).map(([k, v]) => (
                          <Badge key={k} variant="outline" className="text-caption2 font-mono bg-muted/50">
                            {k}: {typeof v === 'object' ? JSON.stringify(v) : String(v)}
                          </Badge>
                        ))}
                      </div>
                    )}

                    {/* Footer */}
                    <div className="flex items-center gap-4 text-[10px] text-muted-foreground mt-1">
                      <span>Admin: <b className="font-mono">{entry.admin_id.slice(0, 12)}…</b></span>
                      <span>Target: <b className="font-mono">{entry.target_id.slice(0, 12)}…</b></span>
                      <span>{format(new Date(entry.created_at), 'MMM d, yyyy · HH:mm:ss')}</span>
                    </div>
                  </div>
                </div>
              );
            })}

            {/* Load More */}
            {visibleCount < filtered.length && (
              <div className="text-center pt-4">
                <Button variant="outline" size="sm" onClick={() => setVisibleCount(v => v + 25)}>
                  <ChevronDown className="h-4 w-4 mr-1" />
                  Load More ({filtered.length - visibleCount} remaining)
                </Button>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
