import { useState, useRef, useEffect } from 'react';
import { track } from '@/lib/analytics';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { buildStorageRef } from '@/lib/storage/signedUrl';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { AlertTriangle, Upload, X, FileText, Image, Video, Music } from 'lucide-react';
import { Progress } from '@/components/ui/progress';
import { uploadFileWithProgress } from '@/lib/uploadWithProgress';

interface Milestone {
  id: string;
  title: string;
  status: string;
  paid_at: string | null;
}

interface MilestoneSubmissionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  milestone: Milestone;
  projectId: string;
  autoApproveDays?: number;
  onSuccess: () => void;
}

interface UploadedFile {
  file: File;
  preview: string;
}

export function MilestoneSubmissionDialog({
  open,
  onOpenChange,
  milestone,
  projectId,
  autoApproveDays = 3,
  onSuccess
}: MilestoneSubmissionDialogProps) {
  const { user } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [notes, setNotes] = useState(() => {
    try {
      const draft = localStorage.getItem(`milestone_draft_${milestone?.id}`);
      return draft || '';
    } catch {
      return '';
    }
  });
  const [files, setFiles] = useState<UploadedFile[]>([]);
  const [agreed, setAgreed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  // Peak-end rule: the flow ends on a screen naming what was sent and what
  // happens next, instead of a toast that fades behind the dialog.
  const [sent, setSent] = useState<{ files: number; final: boolean } | null>(null);
  // Per-file byte-level upload progress (key = file index, value = 0–100).
  const [progress, setProgress] = useState<Record<number, number>>({});

  useEffect(() => {
    if (milestone?.id) {
      if (notes) {
        localStorage.setItem(`milestone_draft_${milestone.id}`, notes);
      } else {
        localStorage.removeItem(`milestone_draft_${milestone.id}`);
      }
    }
  }, [notes, milestone?.id]);

  const isCompleted = milestone.status === 'COMPLETED';
  const isFinalUpload = isCompleted;

  const MAX_FILE_SIZE_MB = 50;

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(e.target.files || []);
    const oversized = selectedFiles.filter(f => f.size > MAX_FILE_SIZE_MB * 1024 * 1024);
    if (oversized.length > 0) {
      toast.error(`Files over ${MAX_FILE_SIZE_MB}MB are not allowed: ${oversized.map(f => f.name).join(', ')}`);
      return;
    }
    const newFiles = selectedFiles.map(file => ({
      file,
      preview: URL.createObjectURL(file)
    }));
    setFiles(prev => [...prev, ...newFiles]);
  };

  const removeFile = (index: number) => {
    setFiles(prev => {
      const updated = [...prev];
      URL.revokeObjectURL(updated[index].preview);
      updated.splice(index, 1);
      return updated;
    });
  };

  const getFileIcon = (type: string) => {
    if (type.startsWith('image/')) return <Image className="h-4 w-4" />;
    if (type.startsWith('video/')) return <Video className="h-4 w-4" />;
    if (type.startsWith('audio/')) return <Music className="h-4 w-4" />;
    return <FileText className="h-4 w-4" />;
  };

  const handleSubmit = async (e?: React.MouseEvent) => {
    // Prevent default to fix mobile refresh issue
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    
    if (!isFinalUpload && !agreed) {
      toast.error('Please acknowledge the file protection warning');
      return;
    }

    if (files.length === 0) {
      toast.error('Please upload at least one file');
      return;
    }

    setSubmitting(true);

    try {
      // Create submission record
      const { data: submission, error: submissionError } = await supabase
        .from('milestone_submissions')
        .insert({
          milestone_id: milestone.id,
          submitted_by: user?.id,
          notes,
          is_final: isFinalUpload
        })
        .select()
        .single();

      if (submissionError) throw submissionError;

      // Upload files (sequential to keep per-file progress unambiguous)
      setProgress({});
      for (let i = 0; i < files.length; i++) {
        const { file } = files[i];
        const filePath = `${user?.id}/${milestone.id}/${Date.now()}-${file.name}`;

        await uploadFileWithProgress({
          bucket: 'milestone-submissions',
          path: filePath,
          file,
          onProgress: ({ percent }) => {
            setProgress((prev) => (prev[i] === percent ? prev : { ...prev, [i]: percent }));
          },
        });

        // Canonical storage reference — the bucket is private, so readers must
        // resolve this through getSignedStorageUrl before opening it.
        const fileRef = buildStorageRef('milestone-submissions', filePath);

        // Save file record
        await supabase.from('submission_files').insert({
          submission_id: submission.id,
          file_name: file.name,
          file_url: fileRef,
          file_type: file.type,
          file_size: file.size,
          is_preview: !isFinalUpload
        });
      }

      // Update milestone status based on submission type
      if (!isFinalUpload) {
        const autoApproveAt = new Date();
        autoApproveAt.setDate(autoApproveAt.getDate() + autoApproveDays);
        const { error: statusError } = await supabase
          .from('project_milestones')
          .update({
            status: 'REVIEW_PENDING',
            submitted_at: new Date().toISOString(),
            auto_approve_at: autoApproveAt.toISOString()
          })
          .eq('id', milestone.id);

        if (statusError) throw statusError;

        // Tell the client there is work waiting on them. Nothing notified them
        // before, so a submission could sit unreviewed until the artist chased
        // it manually. Best-effort: a notification failure must not fail the
        // submission that already succeeded.
        try {
          const { data: project } = await supabase
            .from('projects')
            .select('client_id, title')
            .eq('id', projectId)
            .maybeSingle();

          if (project?.client_id) {
            await supabase.from('notifications').insert({
              user_id: project.client_id,
              type: 'milestone_submitted',
              title: 'Milestone ready for review',
              message: `"${milestone.title}" has been submitted for your review on ${project.title ?? 'your project'}.`,
              metadata: { milestone_id: milestone.id, project_id: projectId }
            });
          }
        } catch (notifyError) {
          console.error('Failed to notify client of milestone submission:', notifyError);
        }
      } else {
        // Final deliverables submitted → mark milestone complete
        await supabase
          .from('project_milestones')
          .update({
            status: 'COMPLETED',
            submitted_at: new Date().toISOString()
          })
          .eq('id', milestone.id);
        // Log activity
        await supabase.from('project_activity_logs').insert({
          project_id: projectId,
          milestone_id: milestone.id,
          user_id: user?.id,
          action: 'milestone_completed',
          details: { milestoneId: milestone.id }
        });
      }

      track('milestone_delivered', {
        milestone_id: milestone.id,
        project_id: projectId,
        is_final: isFinalUpload,
        file_count: files.length,
      });
      setSent({ files: files.length, final: isFinalUpload });
      onSuccess();
      resetForm();
    } catch (error: any) {
      toast.error(error.message || 'Failed to submit milestone');
      console.error(error);
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setNotes('');
    setFiles([]);
    setAgreed(false);
    setProgress({});
    localStorage.removeItem(`milestone_draft_${milestone?.id}`);
  };

  if (sent) {
    return (
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (!next) setSent(null);
          onOpenChange(next);
        }}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{sent.final ? 'Final files uploaded' : 'Sent for review'}</DialogTitle>
            <DialogDescription>
              {sent.files} file{sent.files === 1 ? '' : 's'} {sent.final ? 'added to' : 'sent to the client for'} “{milestone.title}”.
              {sent.final
                ? ' The client can download them from the project at any time.'
                : ` They have ${autoApproveDays} day${autoApproveDays === 1 ? '' : 's'} to approve or ask for changes; it approves automatically after that, and the payout is released.`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              onClick={() => {
                setSent(null);
                onOpenChange(false);
              }}
            >
              Back to the project
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {isFinalUpload ? 'Upload final files' : 'Send this milestone for review'}
          </DialogTitle>
          <DialogDescription>
            {isFinalUpload 
              ? 'Upload the full-quality final files for this milestone.'
              : `Submit your work for "${milestone.title}" for client review.`
            }
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* File Protection Warning - Only show for preview submissions */}
          {!isFinalUpload && (
            <Alert variant="destructive" className="bg-destructive/10 border-destructive/30">
              <AlertTriangle className="h-5 w-5" />
              <AlertTitle className="text-destructive">Before you upload</AlertTitle>
              <AlertDescription className="text-destructive/90 space-y-2">
                <p>Funds are <strong>held in escrow</strong> — payout happens after client approval.</p>
                <p>Do <strong>NOT</strong> upload full-quality or final files yet.</p>
                <p>Upload only:</p>
                <ul className="list-disc list-inside ml-2 mt-1">
                  <li>Watermarked versions</li>
                  <li>Low-resolution previews</li>
                  <li>Sample clips</li>
                  <li>Blurred or partial files</li>
                </ul>
              </AlertDescription>
            </Alert>
          )}

          {/* Notes */}
          <div className="space-y-2">
            <Label htmlFor="notes">Notes for the client (optional)</Label>
            <Textarea
              id="notes"
              placeholder="e.g., Concept 2 uses the alternate colourway you asked for"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
            />
          </div>

          {/* File Upload */}
          <div className="space-y-2">
            <Label htmlFor="submission-files">Files *</Label>
            <div
              className="border-2 border-dashed rounded-lg p-8 text-center cursor-pointer hover:border-primary/50 transition-colors"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">
                Click to upload files or drag and drop
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                Images, videos, audio, documents supported
              </p>
            </div>
            <input
              ref={fileInputRef}
              id="submission-files"
              type="file"
              multiple
              className="sr-only"
              onChange={handleFileSelect}
              accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.psd,.ai,.zip"
            />
          </div>

          {/* File List */}
          {files.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm font-medium">Selected files ({files.length})</p>
              <div className="space-y-2 max-h-40 overflow-y-auto">
                {files.map((uploadedFile, index) => {
                  const pct = progress[index];
                  const showProgress = submitting && typeof pct === 'number';
                  return (
                    <div key={index} className="p-2 bg-muted rounded-lg space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          {getFileIcon(uploadedFile.file.type)}
                          <span className="text-sm truncate">{uploadedFile.file.name}</span>
                          <span className="text-xs text-muted-foreground">
                            ({(uploadedFile.file.size / 1024 / 1024).toFixed(2)} MB)
                          </span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {showProgress && (
                            <span className="text-[10px] font-mono text-muted-foreground tabular-nums">
                              {pct}%
                            </span>
                          )}
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6"
                            onClick={() => removeFile(index)}
                            disabled={submitting}
                            aria-label="Remove file"
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                      {showProgress && (
                        <Progress value={pct} className="h-1" aria-label={`Upload progress for ${uploadedFile.file.name}`} />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Agreement Checkbox - Only for preview submissions */}
          {!isFinalUpload && (
            <div className="flex items-start space-x-2 p-3 bg-muted rounded-lg">
              <Checkbox
                id="agreement"
                checked={agreed}
                onCheckedChange={(checked) => setAgreed(checked === true)}
              />
              <label
                htmlFor="agreement"
                className="text-sm cursor-pointer leading-relaxed"
              >
                I understand and agree that I am uploading <strong>preview/watermarked content only</strong>. 
                I will not upload full-quality files until after payment is received.
              </label>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={submitting || (!isFinalUpload && !agreed) || files.length === 0}
            loading={submitting}
            loadingText="Uploading…"
          >
            {isFinalUpload
              ? `Upload ${files.length || ''} final file${files.length === 1 ? '' : 's'}`.replace('  ', ' ')
              : 'Send for review'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
