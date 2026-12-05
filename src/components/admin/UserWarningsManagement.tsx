import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { AlertTriangle, Plus, Ban, ShieldAlert, Clock, CheckCircle } from 'lucide-react';
import { format } from 'date-fns';
import LogoLoader from '@/components/ui/LogoLoader';
import { RetryableError } from '@/components/shared/RetryableError';

interface Warning {
  id: string;
  user_id: string;
  type: string;
  reason: string;
  issued_by: string | null;
  expires_at: string | null;
  is_active: boolean;
  created_at: string;
}

const WARNING_TYPES = [
  { value: 'warning', label: 'Warning', icon: AlertTriangle, color: 'text-warning' },
  { value: 'suspension', label: 'Temporary suspension', icon: Clock, color: 'text-warning' },
  { value: 'ban', label: 'Permanent ban', icon: Ban, color: 'text-destructive' }
];

export function UserWarningsManagement() {
  const { user } = useAuth();
  const [warnings, setWarnings] = useState<Warning[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [processing, setProcessing] = useState(false);

  // Form state
  const [userId, setUserId] = useState('');
  const [warningType, setWarningType] = useState('');
  const [reason, setReason] = useState('');
  const [expiresIn, setExpiresIn] = useState('');

  useEffect(() => {
    fetchWarnings();
  }, []);

  const fetchWarnings = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const { data, error } = await supabase
        .from('user_warnings')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setWarnings(data || []);
    } catch (error: any) {
      setLoadError(error);
      toast.error('Failed to load warnings');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleIssueWarning = async () => {
    if (!userId || !warningType || !reason) {
      toast.error('Please fill in all required fields');
      return;
    }

    setProcessing(true);
    try {
      let expiresAt = null;
      if (expiresIn && warningType === 'suspension') {
        const days = parseInt(expiresIn);
        const date = new Date();
        date.setDate(date.getDate() + days);
        expiresAt = date.toISOString();
      }

      const { error } = await supabase
        .from('user_warnings')
        .insert({
          user_id: userId,
          type: warningType,
          reason,
          issued_by: user?.id,
          expires_at: expiresAt,
          is_active: true
        });

      if (error) throw error;

      // Send notification to user
      await supabase.from('notifications').insert({
        user_id: userId,
        title: warningType === 'ban' ? 'Account Banned' : 'Account Warning',
        message: reason,
        type: 'warning',
        metadata: { warningType }
      });

      toast.success('Warning issued successfully');
      fetchWarnings();
      setDialogOpen(false);
      resetForm();
    } catch (error: any) {
      toast.error(error.message || 'Failed to issue warning');
      console.error(error);
    } finally {
      setProcessing(false);
    }
  };

  const handleDeactivateWarning = async (warningId: string) => {
    try {
      const { error } = await supabase
        .from('user_warnings')
        .update({ is_active: false })
        .eq('id', warningId);

      if (error) throw error;

      toast.success('Warning deactivated');
      fetchWarnings();
    } catch (error: any) {
      toast.error('Failed to deactivate warning');
    }
  };

  const resetForm = () => {
    setUserId('');
    setWarningType('');
    setReason('');
    setExpiresIn('');
  };

  const issueLabel =
    warningType === 'ban' ? 'Ban this user permanently'
    : warningType === 'suspension' ? `Suspend for ${expiresIn || '0'} days`
    : warningType === 'warning' ? 'Issue warning'
    : 'Issue warning';

  // Name what the action does and whether it can be undone, before it is taken.
  const issueConsequence =
    warningType === 'ban'
      ? 'The user loses access to their account, listings and conversations straight away. A ban has no expiry — it stays until an admin deactivates it here.'
      : warningType === 'suspension'
      ? 'The user is locked out until the suspension expires. Any active warning or suspension on the account is replaced.'
      : null;

  const getTypeBadge = (type: string, isActive: boolean) => {
    const config = WARNING_TYPES.find(t => t.value === type) || WARNING_TYPES[0];
    const Icon = config.icon;
    
    return (
      <Badge className={`gap-1 ${!isActive ? 'opacity-50' : ''} ${
        type === 'ban' ? 'bg-destructive/10 text-destructive' :
        type === 'suspension' ? 'bg-warning-muted text-warning-text' :
        'bg-warning-muted text-warning-text'
      }`}>
        <Icon className="h-3 w-3" />
        {config.label}
        {!isActive && ' (inactive)'}
      </Badge>
    );
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <LogoLoader text="Loading warnings…" />
      </div>
    );
  }

  if (loadError) {
    return (
      <RetryableError
        title="Couldn't load warnings"
        error={loadError}
        onRetry={fetchWarnings}
        loading={loading}
      />
    );
  }

  const activeWarnings = warnings.filter(w => w.is_active);
  const inactiveWarnings = warnings.filter(w => !w.is_active);

  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <ShieldAlert className="h-5 w-5" />
                User Warnings & Penalties
              </CardTitle>
              <CardDescription>
                Issue, review and lift warnings, suspensions and bans
              </CardDescription>
            </div>
            <Button onClick={() => setDialogOpen(true)}>
              <Plus className="h-4 w-4 mr-1" />
              Issue warning
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {warnings.length === 0 ? (
            <div className="text-center py-10">
              <p className="text-sm font-semibold text-foreground">No warnings issued yet</p>
              <p className="mt-1 text-xs text-muted-foreground">Warnings, suspensions and bans you issue are listed here with their expiry.</p>
              <Button variant="outline" size="sm" className="mt-4 min-h-11" onClick={() => setDialogOpen(true)}>
                Issue the first warning
              </Button>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>User ID</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Reason</TableHead>
                  <TableHead>Expires</TableHead>
                  <TableHead>Issued</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {warnings.map((warning) => (
                  <TableRow key={warning.id} className={!warning.is_active ? 'opacity-60' : ''}>
                    <TableCell className="font-mono text-xs">
                      {warning.user_id.substring(0, 8)}...
                    </TableCell>
                    <TableCell>{getTypeBadge(warning.type, warning.is_active)}</TableCell>
                    <TableCell className="max-w-[200px] truncate">{warning.reason}</TableCell>
                    <TableCell>
                      {warning.expires_at 
                        ? format(new Date(warning.expires_at), 'MMM d, yyyy')
                        : warning.type === 'ban' ? 'Never' : '-'
                      }
                    </TableCell>
                    <TableCell>
                      {format(new Date(warning.created_at), 'MMM d, yyyy')}
                    </TableCell>
                    <TableCell>
                      {warning.is_active && (
                        <Button 
                          variant="ghost" 
                          size="sm"
                          className="min-h-11"
                          onClick={() => handleDeactivateWarning(warning.id)}
                        >
                          <CheckCircle className="h-4 w-4 mr-1" />
                          Lift restriction
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Issue Warning Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Issue a warning</DialogTitle>
            <DialogDescription>
              Issue a warning, suspension, or ban to a user
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="userId">User ID *</Label>
              <Input
                id="userId"
                placeholder="Enter user UUID"
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="warning-type">Warning type *</Label>
              <Select value={warningType} onValueChange={setWarningType}>
                <SelectTrigger>
                  <SelectValue placeholder="Select type" />
                </SelectTrigger>
                <SelectContent>
                  {WARNING_TYPES.map((type) => (
                    <SelectItem key={type.value} value={type.value}>
                      <div className="flex items-center gap-2">
                        <type.icon className={`h-4 w-4 ${type.color}`} />
                        {type.label}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {warningType === 'suspension' && (
              <div className="space-y-2">
                <Label htmlFor="expiresIn">Suspension duration in days</Label>
                <Input
                  id="expiresIn"
                  type="number"
                  min="1"
                  placeholder="e.g., 7"
                  value={expiresIn}
                  onChange={(e) => setExpiresIn(e.target.value)}
                />
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="reason">Reason *</Label>
              <Textarea
                id="reason"
                placeholder="Why this action was taken — written to the audit log"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={3}
              />
            </div>
          </div>

          {issueConsequence ? (
            <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-3">
              <p className="text-xs text-destructive leading-[1.5]">{issueConsequence}</p>
            </div>
          ) : null}

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              variant={warningType === 'ban' || warningType === 'suspension' ? 'destructive' : 'default'}
              onClick={handleIssueWarning}
              loading={processing}
              loadingText="Issuing…"
              disabled={!userId || !warningType || !reason}
            >
              {issueLabel}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
