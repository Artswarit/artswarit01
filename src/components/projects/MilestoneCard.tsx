import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Calendar, Play, Upload, Eye, AlertTriangle, FileText, RotateCcw, Lock, CreditCard, CheckCircle, Clock, Download } from 'lucide-react';
import { format } from 'date-fns';
import { useCurrencyFormat } from '@/hooks/useCurrencyFormat';
import { PayMilestoneButton } from '@/components/payments/PayMilestoneButton';
import { ArtistEarningsBanner } from '@/components/payments/ArtistEarningsBanner';
import { supabase } from '@/integrations/supabase/client';
import { openSignedStorageUrl } from '@/lib/storage/signedUrl';
import { toast } from 'sonner';

interface Milestone {
  id: string;
  title: string;
  description: string | null;
  deliverables: string | null;
  amount: number;
  due_date: string | null;
  status: string;
  sort_order: number;
  revision_count: number;
  max_revisions: number;
  submitted_at: string | null;
  approved_at: string | null;
  paid_at: string | null;
  auto_approve_at: string | null;
}

interface MilestoneCardProps {
  milestone: Milestone;
  index: number;
  isClient: boolean;
  isArtist: boolean;
  isLocked: boolean;
  canStart: boolean;
  startBlockedReason?: 'project_not_accepted' | 'payment_not_enabled' | null;
  artistKycEnabled?: boolean;
  artistId?: string;
  projectStatus?: string;
  onStart: () => void;
  onSubmit: () => void;
  onReview: () => void;
  onDispute: () => void;
  onPaymentSuccess?: () => void;
  getStatusBadge: (status: string) => React.ReactNode;
  onEnablePayments?: () => void;
  exchangeRate?: number;
  /** How many milestones the project has, so each card can say "step N of M". */
  total?: number;
}

export function MilestoneCard({
  milestone,
  index,
  isClient,
  isArtist,
  isLocked,
  canStart,
  startBlockedReason,
  artistKycEnabled = false,
  artistId,
  projectStatus = 'pending',
  onStart,
  onSubmit,
  onReview,
  onDispute,
  onPaymentSuccess,
  getStatusBadge,
  onEnablePayments,
  exchangeRate,
  total
}: MilestoneCardProps) {
  const { format: formatCurrency } = useCurrencyFormat();
  
  // Status flags (separate from the isLocked prop, which refers to project-level lock)
  const normalizedStatus = (milestone.status || 'LOCKED').toUpperCase();
  // 'PENDING' is the legacy pre-escrow value and means "not funded yet", so it
  // belongs with WAITING_FUNDS only. It used to be counted as LOCKED as well,
  // which made the two flags true at once for the same row: the card claimed
  // the milestone was waiting on an earlier step AND offered to fund it.
  const isLockedStatus = normalizedStatus === 'LOCKED';
  const isWaitingFunds = normalizedStatus === 'WAITING_FUNDS' || normalizedStatus === 'PENDING';
  const isActive = normalizedStatus === 'ACTIVE' || normalizedStatus === 'IN_PROGRESS';
  const isReviewPending = normalizedStatus === 'REVIEW_PENDING' || normalizedStatus === 'SUBMITTED';
  const isRevisionRequested = normalizedStatus === 'REVISION_REQUESTED';
  const isCompleted = normalizedStatus === 'COMPLETED' || normalizedStatus === 'PAID' || normalizedStatus === 'APPROVED';
  const isDisputed = normalizedStatus === 'DISPUTED';

  // Clients can fund milestones only when waiting for funds (escrow)
  const canFund = isClient && isWaitingFunds && !isDisputed;

  return (
    <Card className={cn(
      "transition-all duration-300 border-muted/20 shadow-sm hover:shadow-md rounded-2xl overflow-hidden",
      isCompleted ? 'border-emerald-500/20 bg-emerald-500/5' : '',
      isDisputed ? 'border-destructive/20 bg-destructive/5' : ''
    )}>
      <CardHeader className="pb-4 pt-5 px-4 sm:px-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3 sm:gap-4">
            <div className={cn(
              "shrink-0 w-8 h-8 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center text-xs sm:text-sm font-black transition-colors",
              isCompleted ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/20' : 'bg-muted/80 text-muted-foreground'
            )}>
              {index + 1}
            </div>
            <div className="min-w-0">
              {total ? (
                <p className="text-caption2 font-bold uppercase tracking-wider text-muted-foreground">
                  Step {index + 1} of {total}
                </p>
              ) : null}
              <CardTitle className="text-base sm:text-lg font-bold tracking-tight leading-tight">{milestone.title}</CardTitle>
            </div>
          </div>
          <div className="flex items-center gap-2 sm:self-center ml-11 sm:ml-0">
            {getStatusBadge(milestone.status)}
            <Badge variant="outline" className="bg-background/50 backdrop-blur-sm border-muted/20 font-black text-caption2 px-3 py-1 rounded-lg">
              {formatCurrency(milestone.amount, 'USD', exchangeRate)}
            </Badge>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {milestone.description && (
          <p className="text-sm text-muted-foreground">{milestone.description}</p>
        )}

        {milestone.deliverables && (
          <div className="space-y-1">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Deliverables</p>
            <p className="text-sm">{milestone.deliverables}</p>
          </div>
        )}

        <div className="flex flex-wrap gap-x-6 gap-y-3 text-xs sm:text-sm font-medium text-muted-foreground/70">
          {milestone.due_date && (
            <div className="flex items-center gap-2">
              <Calendar className="h-3.5 w-3.5 text-primary/60" />
              <span>Due {format(new Date(milestone.due_date), 'MMM d, yyyy')}</span>
            </div>
          )}
          {milestone.revision_count > 0 && (
            <div className="flex items-center gap-2">
              <RotateCcw className="h-3.5 w-3.5 text-primary/60" />
              <span>Revisions: {milestone.revision_count}/{milestone.max_revisions}</span>
            </div>
          )}
          {milestone.auto_approve_at && isReviewPending && (
            <div className="flex items-center gap-2 text-warning-text pr-2 bg-warning-muted/40 rounded-full">
              <div className="w-2 h-2 rounded-full bg-warning animate-pulse ml-1.5" />
              <span>Auto-approves {format(new Date(milestone.auto_approve_at), 'MMM d, yyyy')}</span>
            </div>
          )}
          {milestone.paid_at && (
            <div className="flex items-center gap-2 text-emerald-600 px-2.5 py-1 bg-emerald-500/5 rounded-full border border-emerald-500/10">
              <CheckCircle className="h-3.5 w-3.5" />
              <span className="font-bold uppercase tracking-tight text-[10px]">
                Paid {format(new Date(milestone.paid_at), 'MMM d, yyyy')}
              </span>
            </div>
          )}
        </div>

        {/* Artist Earnings Banner - Shows upgrade prompt for Starter artists */}
        {isArtist && artistId && (
          <ArtistEarningsBanner
            milestoneAmount={milestone.amount}
            milestoneStatus={milestone.status}
            artistId={artistId}
          />
        )}

        {/* Client info when milestone is ready to review */}
        {isClient && isReviewPending && (
          <div className="flex items-center gap-2 p-3 bg-warning-muted rounded-lg border border-warning/20">
            <Eye className="h-4 w-4 text-warning" />
            <p className="text-sm text-warning">
              Artist has submitted work. Please review and approve or request revisions.
            </p>
          </div>
        )}

        {/* Artist blocked from starting - Project not accepted */}
        {isArtist && startBlockedReason === 'project_not_accepted' && isWaitingFunds && (
          <div className="flex items-center gap-2 p-3 bg-warning-muted rounded-lg border border-warning/20">
            <CheckCircle className="h-4 w-4 text-warning" />
            <p className="text-sm text-warning">
              You must accept this project before starting milestones.
            </p>
          </div>
        )}

        {/* Artist blocked from starting - Payment not enabled */}
        {isArtist && startBlockedReason === 'payment_not_enabled' && projectStatus === 'accepted' && isWaitingFunds && (
          <div className="flex items-center justify-between gap-2 p-3 bg-warning-muted rounded-lg border border-warning/20">
            <div className="flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-warning" />
              <p className="text-sm text-warning">
                Enable payment details to start milestones and receive payouts.
              </p>
            </div>
            {onEnablePayments && (
              <Button size="sm" variant="outline" onClick={onEnablePayments} className="shrink-0">
                Set up payouts
              </Button>
            )}
          </div>
        )}

        {/* Workflow Status Message */}
        {isArtist && isActive && (
          <div className="flex items-center gap-2 p-3 bg-info-muted rounded-lg border border-info/20">
            <Play className="h-4 w-4 text-info" />
            <p className="text-sm text-info">
              Milestone funded and active. Submit your work for review when ready.
            </p>
          </div>
        )}

        {isClient && isActive && (
          <div className="flex items-center gap-2 p-3 bg-info-muted rounded-lg border border-info/20">
            <Play className="h-4 w-4 text-info" />
            <p className="text-sm text-info">
              Artist is working on this milestone.
            </p>
          </div>
        )}

        {/* A locked milestone had no explanation at all: `isLockedStatus` was
            computed and never rendered, so the card showed a title, an amount
            and nothing else. To a client that looks identical to a Fund button
            that failed to appear, which is exactly how it was reported. Say
            why it is locked instead. */}
        {isLockedStatus && (
          <div className="flex items-center gap-2 p-3 bg-muted rounded-lg">
            <Lock className="h-4 w-4 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              {isClient
                ? 'Unlocks once the previous milestone is approved and paid.'
                : 'Unlocks once the client approves and pays the previous milestone.'}
            </p>
          </div>
        )}

        {/* Dropped the `index === 0` guard: the Fund button itself has no such
            condition, so on a later milestone the button appeared with no
            accompanying explanation. */}
        {isClient && isWaitingFunds && (
          <div className="flex items-center gap-2 p-3 bg-muted rounded-lg">
            <Clock className="h-4 w-4 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              Waiting for you to fund this milestone so the artist can start.
            </p>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-3 pt-6 border-t border-muted/10">
          {/* Artist Actions */}
          {isArtist && (
            <>
              {(isActive || isRevisionRequested) && (
                <Button size="sm" onClick={onSubmit} className="bg-primary hover:bg-primary/90">
                  <Upload className="h-4 w-4 mr-1" />
                  Send work for review
                </Button>
              )}
              {isCompleted && (
                <Button size="sm" variant="outline" onClick={onSubmit}>
                  <Upload className="h-4 w-4 mr-1" />
                  Upload final files
                </Button>
              )}
            </>
          )}

          {/* Client Actions */}
          {isClient && (
            <>
              {isReviewPending && (
                <Button size="sm" onClick={onReview} className="bg-primary hover:bg-primary/90">
                  <Eye className="h-4 w-4 mr-1" />
                  Review submission
                </Button>
              )}
              {canFund && (
                <PayMilestoneButton
                  milestoneId={milestone.id}
                  amount={milestone.amount}
                  milestoneTitle={milestone.title}
                  onSuccess={onPaymentSuccess}
                  exchangeRate={exchangeRate}
                />
              )}
              {isCompleted && (
                <Button size="sm" variant="outline" onClick={async () => {
                  try {
                    const { data: submissions } = await supabase
                      .from('milestone_submissions')
                      .select('id')
                      .eq('milestone_id', milestone.id)
                      .order('created_at', { ascending: false })
                      .limit(1);
                    if (!submissions || submissions.length === 0) {
                      toast.info('No files available for download yet.');
                      return;
                    }
                    const { data: files } = await supabase
                      .from('submission_files')
                      .select('file_url, file_name')
                      .eq('submission_id', submissions[0].id);
                    if (!files || files.length === 0) {
                      toast.info('No files found in this submission.');
                      return;
                    }
                    // `file_url` is a stored canonical reference, not a
                    // fetchable link — the bucket is private, so each one must
                    // be exchanged for a short-lived signed URL before opening.
                    let failed = 0;
                    for (const file of files) {
                      const ok = await openSignedStorageUrl(file.file_url, 'milestone-submissions');
                      if (!ok) failed += 1;
                    }
                    if (failed > 0) {
                      toast.error(
                        failed === files.length
                          ? 'Could not open the files. Please try again.'
                          : `${failed} of ${files.length} files could not be opened.`
                      );
                    }
                  } catch (err) {
                    toast.error('Failed to fetch files');
                  }
                }}>
                  <Download className="h-4 w-4 mr-1" />
                  Download files
                </Button>
              )}
            </>
          )}

          {/* Dispute Button - only after submission (review/revision states).
              It is destructive, so it sits at the far end of the row, away
              from the button that approves or submits the work. */}
          {!isCompleted && !isDisputed && (isClient || isArtist) && (isReviewPending || isRevisionRequested) && (
            <Button
              size="sm"
              variant="ghost"
              onClick={onDispute}
              className="ml-auto text-destructive hover:bg-destructive/10 hover:text-destructive"
            >
              <AlertTriangle className="h-4 w-4 mr-1" />
              Raise a dispute
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
