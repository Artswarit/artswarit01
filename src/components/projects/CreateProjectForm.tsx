import { useState, useRef, useEffect } from 'react';
import { track } from '@/lib/analytics';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useCurrency } from '@/contexts/CurrencyContext';
import { toast } from 'sonner';
import { buildStorageRef } from '@/lib/storage/signedUrl';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Plus, Trash2, Upload, X, FileText, AlertTriangle, Check, GripVertical, Calendar, TrendingUp } from 'lucide-react';
import { DragDropContext, Droppable, Draggable, DropResult } from '@hello-pangea/dnd';
import { Progress } from '@/components/ui/progress';
import { uploadFileWithProgress } from '@/lib/uploadWithProgress';
import { cn } from '@/lib/utils';

interface MilestoneInput {
  id: string;
  title: string;
  description: string;
  deliverables: string;
  amount: number;
  due_date: string;
}

interface ReferenceFile {
  file: File;
  preview: string;
}

interface CreateProjectFormProps {
  artistId?: string;
  /** Pre-fills the title when the request starts from a specific artist service. */
  initialTitle?: string;
  /** Pre-fills the budget (in the viewer's currency) from a service's starting price. */
  initialBudget?: number;
  onSuccess?: (projectId: string) => void;
  onCancel?: () => void;
}


type ProjectMilestoneStatus = 'WAITING_FUNDS' | 'LOCKED';

interface ProjectMilestoneInsert {
  project_id: string;
  title: string;
  description: string | null;
  deliverables: string | null;
  amount: number;
  amount_usd: number;
  exchange_rate: number;
  currency: string;
  due_date: string | null;
  sort_order: number;
  status: ProjectMilestoneStatus;
  created_by: string;
}

export function CreateProjectForm({ artistId, initialTitle, initialBudget, onSuccess, onCancel }: CreateProjectFormProps) {
  const { user } = useAuth();
  const { userCurrency, userCurrencySymbol, exchangeRates } = useCurrency();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [submitting, setSubmitting] = useState(false);
  // Peak-end rule: the flow ends on a success screen naming what was created,
  // not on a toast that fades over the page the person started from.
  const [created, setCreated] = useState<{ id: string; title: string; milestones: number; total: number; sentToArtist: boolean } | null>(null);
  // Progressive disclosure: the optional milestone fields (description,
  // deliverables, due date) open in place, one named row per milestone.
  const [openDetails, setOpenDetails] = useState<Record<string, boolean>>({});

  // A request that starts from a specific artist service arrives pre-filled, so the
  // generic "create project" draft must not overwrite it.
  const isPrefilled = Boolean(initialTitle || initialBudget);

  // Project fields
  const [title, setTitle] = useState(initialTitle ?? '');
  const [description, setDescription] = useState('');
  const [budget, setBudget] = useState<number>(initialBudget ?? 0);
  const [deadline, setDeadline] = useState('');
  const [referenceFiles, setReferenceFiles] = useState<ReferenceFile[]>([]);
  // Per-file byte-level upload progress (key = file index, value = 0–100).
  const [refProgress, setRefProgress] = useState<Record<number, number>>({});

  // Milestones. When the form is opened against a specific service, seed the
  // first milestone with that price so the budget/milestone totals start out
  // reconciled — the submit button is gated on them matching.
  const [milestones, setMilestones] = useState<MilestoneInput[]>([
    {
      id: crypto.randomUUID(),
      title: initialTitle ?? '',
      description: '',
      deliverables: '',
      amount: initialBudget ?? 0,
      due_date: '',
    }
  ]);

  // Load draft from localStorage on mount. Explicit initial values win over a
  // saved draft: the caller passed them because the user just picked a
  // specific service, so a stale draft must not overwrite that choice.
  useEffect(() => {
    if (isPrefilled) return;
    try {
      const draft = localStorage.getItem('create_project_draft');
      if (draft) {
        const parsed = JSON.parse(draft);
        setTitle(parsed.title || '');
        setDescription(parsed.description || '');
        setBudget(parsed.budget || 0);
        setDeadline(parsed.deadline || '');
        if (parsed.milestones && Array.isArray(parsed.milestones)) {
          setMilestones(parsed.milestones);
        }
      }
    } catch (e) {
      console.error('Failed to load project draft', e);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);


  // Save draft to localStorage on change
  useEffect(() => {
    if (isPrefilled) return;
    const draft = {
      title,
      description,
      budget,
      deadline,
      milestones
    };
    localStorage.setItem('create_project_draft', JSON.stringify(draft));
  }, [isPrefilled, title, description, budget, deadline, milestones]);


  const totalMilestoneAmount = milestones.reduce((sum, m) => sum + (m.amount || 0), 0);
  const budgetMatches = Math.abs(totalMilestoneAmount - budget) < 0.01;

  const addMilestone = () => {
    setMilestones([
      ...milestones,
      { id: crypto.randomUUID(), title: '', description: '', deliverables: '', amount: 0, due_date: '' }
    ]);
  };

  const removeMilestone = (index: number) => {
    if (milestones.length > 1) {
      setMilestones(milestones.filter((_, i) => i !== index));
    }
  };

  const updateMilestone = (index: number, field: keyof MilestoneInput, value: string | number) => {
    const updated = [...milestones];
    updated[index] = { ...updated[index], [field]: value };
    setMilestones(updated);
  };

  const handleDragEnd = (result: DropResult) => {
    if (!result.destination) return;
    
    const items = Array.from(milestones);
    const [reorderedItem] = items.splice(result.source.index, 1);
    items.splice(result.destination.index, 0, reorderedItem);
    
    setMilestones(items);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(e.target.files || []);
    const newFiles = selectedFiles.map(file => ({
      file,
      preview: URL.createObjectURL(file)
    }));
    setReferenceFiles(prev => [...prev, ...newFiles]);
  };

  const removeFile = (index: number) => {
    setReferenceFiles(prev => {
      const updated = [...prev];
      URL.revokeObjectURL(updated[index].preview);
      updated.splice(index, 1);
      return updated;
    });
  };

  const handleSubmit = async (e?: React.FormEvent | React.MouseEvent) => {
    // Prevent default to fix mobile refresh issue
    if (e) {
      e.preventDefault();
      if ('stopPropagation' in e) {
        e.stopPropagation();
      }
    }
    
    // Check before validation or mutations, including when a session expires
    // while an already-open brief is being filled in.
    if (!user?.id) {
      toast.error('Please log in to send a project request');
      return;
    }

    // Validation
    if (!title.trim()) {
      toast.error('Please enter a project title');
      return;
    }

    if (budget <= 0) {
      toast.error('Please enter a valid budget');
      return;
    }

    if (!budgetMatches) {
      toast.error('Milestone amounts must equal the total budget');
      return;
    }

    const emptyMilestones = milestones.filter(m => !m.title.trim() || m.amount <= 0);
    if (emptyMilestones.length > 0) {
      toast.error('All milestones must have a title and amount');
      return;
    }

    const currentRate = exchangeRates[userCurrency] || 1;
    const budgetUSD = userCurrency === 'USD' ? budget : parseFloat((budget / currentRate).toFixed(6));

    setSubmitting(true);

    try {
      const projectInsert = {
        title,
        description,
        budget: budgetUSD,
        deadline: deadline || null,
        client_id: user.id,
        artist_id: artistId || null,
        status: 'pending',
        is_locked: artistId ? true : false,
        reference_files: [],
        amount_usd: budgetUSD,
        currency: userCurrency,
        exchange_rate: currentRate,
      };



      const { data: project, error: projectError } = await supabase
        .from('projects')
        .insert(projectInsert)
        .select()
        .single();

      if (projectError) throw projectError;

      // 2. Upload reference files using project.id in the path
      const uploadedPublicUrls: string[] = [];
      const fileRecords = [];

      if (referenceFiles.length > 0 && user?.id) {
        setRefProgress({});
        for (let i = 0; i < referenceFiles.length; i++) {
          const { file } = referenceFiles[i];
          const timestamp = Date.now();
          const fileName = `${timestamp}-${file.name}`;
          const filePath = `${user.id}/${project.id}/${fileName}`;

          await uploadFileWithProgress({
            bucket: 'project-files',
            path: filePath,
            file,
            onProgress: ({ percent }) => {
              setRefProgress((prev) => (prev[i] === percent ? prev : { ...prev, [i]: percent }));
            },
          });

          // Canonical storage reference — the bucket is private, so readers
          // must resolve this through getSignedStorageUrl before opening it.
          uploadedPublicUrls.push(buildStorageRef('project-files', filePath));

          fileRecords.push({
            project_id: project.id,
            uploader_id: user.id,
            storage_path: filePath,
            storage_bucket: 'project-files',
            original_name: file.name,
            mime_type: file.type || 'application/octet-stream',
            size_bytes: file.size
          });
        }

        // 3. Update project with reference file URLs
        const { error: updateError } = await supabase
          .from('projects')
          .update({ reference_files: uploadedPublicUrls })
          .eq('id', project.id);

        if (updateError) throw updateError;

        // 4. Insert records into project_files table for visibility in Files tab
        const { error: filesError } = await supabase
          .from('project_files')
          .insert(fileRecords);
        
        if (filesError) {
          console.error('Error inserting project files records:', filesError);
        }
      }

      // 5. Create milestones
      const milestonesData = milestones.map((m, index) => {
        const amountUSD = userCurrency === 'USD' ? m.amount : parseFloat((m.amount / currentRate).toFixed(8));
        return {
          project_id: project.id,
          title: m.title,
          description: m.description || null,
          deliverables: m.deliverables || null,
          amount: amountUSD,
          amount_usd: amountUSD,
          currency: userCurrency,
          exchange_rate: currentRate,
          sort_order: index,
          status: index === 0 ? 'WAITING_FUNDS' : 'LOCKED',
          created_by: user.id,
        };
      });


      const { error: milestonesError } = await supabase
        .from('project_milestones')
        .insert(milestonesData as any);

      if (milestonesError) throw milestonesError;

      // Analytics: commission flow start
      track('commission_requested', {
        project_id: project.id,
        artist_id: artistId,
        amount_usd: budgetUSD,
        milestone_count: milestones.length,
        has_artist: !!artistId,
      });
      track('milestone_created', {
        project_id: project.id,
        milestone_count: milestones.length,
      });

      if (artistId) {
        // The request was addressed to a specific artist, so notify them right away.
        const { error: notifError } = await supabase.from('notifications').insert({
          user_id: artistId,
          type: 'project_request',
          title: 'New Project Request',
          message: `You received a new project request: "${title.trim()}"`,
          metadata: { project_id: project.id, client_id: user.id },
        });
        if (notifError) console.error('Failed to notify artist', notifError);
      }

      // Clear draft
      localStorage.removeItem('create_project_draft');

      setCreated({
        id: project.id,
        title: title.trim(),
        milestones: milestones.length,
        total: budget,
        sentToArtist: Boolean(artistId),
      });
    } catch (error: any) {
      toast.error(error.message || 'Failed to create project');
      console.error(error);
    } finally {
      setSubmitting(false);
    }
  };

  if (created) {
    return (
      <Card className="border-none shadow-2xl bg-background/50 backdrop-blur-xl rounded-[2.5rem] overflow-hidden ring-1 ring-black/5">
        <CardContent className="px-6 sm:px-10 py-12 space-y-8 text-center">
          <div className="mx-auto w-16 h-16 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
            <Check className="h-8 w-8" />
          </div>
          <div className="space-y-2">
            <h2 className="text-2xl font-semibold tracking-tight">
              {created.sentToArtist ? 'Request sent' : 'Project created'}
            </h2>
            <p className="text-base text-muted-foreground max-w-md mx-auto leading-relaxed">
              “{created.title}” is set up with {created.milestones} milestone{created.milestones === 1 ? '' : 's'} totalling{' '}
              {userCurrencySymbol}{created.total.toLocaleString()}.{' '}
              {created.sentToArtist
                ? 'The artist has been notified and will reply with an accept or a decline.'
                : 'Next: assign an artist, then confirm to send the request.'}
            </p>
          </div>
          <div className="flex justify-center">
            <Button
              className="h-14 px-8 rounded-2xl font-semibold"
              onClick={() => onSuccess?.(created.id)}
            >
              {created.sentToArtist ? 'View project' : 'Assign an artist'}
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-none shadow-2xl bg-background/50 backdrop-blur-xl rounded-[2.5rem] overflow-hidden ring-1 ring-black/5">
      <CardHeader className="pb-8 pt-10 px-6 sm:px-10">
        <div className="flex items-center gap-4 mb-2">
          <div className="p-3 rounded-2xl bg-primary/10 text-primary">
            <Plus className="h-6 w-6" />
          </div>
          <CardTitle className="text-3xl font-semibold tracking-tight">Create a project</CardTitle>
        </div>
        <CardDescription className="text-base font-medium text-muted-foreground/80 pl-1">
          Define your project details and break it down into milestones
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-10 px-6 sm:px-10 pb-12">
        {/* Project Details */}
        <div className="space-y-6">
          <div className="flex items-center gap-3">
            <div className="w-8 h-1 bg-primary/20 rounded-full" />
            <h3 className="text-caption2 font-black uppercase tracking-[0.08em] text-muted-foreground/60">Project overview</h3>
          </div>
          
          <div className="grid gap-6 md:grid-cols-2">
            <div className="space-y-2.5">
              <Label htmlFor="title" className="text-sm font-bold ml-1">Project title *</Label>
              <Input
                id="title"
                placeholder="e.g., Logo Design for Company X"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="h-14 rounded-2xl bg-card/50 border-border/40 focus:ring-primary/20 transition-[box-shadow] text-base"
              />
            </div>

            <div className="space-y-2.5">
              <Label htmlFor="budget" className="text-sm font-bold ml-1">Total budget ({userCurrency === 'INR' ? 'INR' : 'USD'}) *</Label>
              <div className="relative group">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground font-bold group-focus-within:text-primary transition-colors">{userCurrencySymbol}</span>
                <Input
                  id="budget"
                  type="number"
                  min="0"
                  className="pl-10 h-14 rounded-2xl bg-card/50 border-border/40 focus:ring-primary/20 transition-[box-shadow] text-base"
                  placeholder={`e.g., ${userCurrency === 'INR' ? '50000' : '1000'}`}
                  value={budget || ''}
                  onChange={(e) => setBudget(Number(e.target.value))}
                />
              </div>
              {userCurrency === 'INR' && budget > 0 && (
                <div className="flex items-center gap-2 mt-1.5 ml-1 text-[10px] font-bold text-muted-foreground uppercase tracking-wide bg-primary/5 w-fit px-2 py-1 rounded-lg">
                  <TrendingUp className="h-3 w-3" />
                  <span>Est. ${(budget / (exchangeRates['INR'] || 83.5)).toFixed(2)} USD</span>
                </div>
              )}
            </div>
          </div>

          <div className="space-y-2.5">
            <Label htmlFor="description" className="text-sm font-bold ml-1">Description</Label>
            <Textarea
              id="description"
              placeholder="Describe your project requirements, goals, and expectations..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
              className="rounded-2xl bg-card/50 border-border/40 focus:ring-primary/20 transition-[box-shadow] text-base p-4 resize-none"
            />
          </div>

          <div className="space-y-2.5">
            <Label htmlFor="deadline" className="text-sm font-bold ml-1">Project deadline</Label>
            <div className="relative group">
              <Input
                id="deadline"
                type="date"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                min={new Date().toISOString().split('T')[0]}
                className="h-14 rounded-2xl bg-card/50 border-border/40 focus:ring-primary/20 transition-[box-shadow] text-base appearance-none px-4"
              />
            </div>
          </div>

          {/* Reference Files */}
          <div className="space-y-4">
            <Label htmlFor="reference-files" className="text-sm font-bold ml-1">Reference files (optional)</Label>
            <div
              className="group border-2 border-dashed rounded-[2rem] p-8 text-center cursor-pointer hover:border-primary/50 hover:bg-primary/5 transition-[background-color,border-color,color,fill,stroke] duration-300 relative overflow-hidden"
              onClick={() => fileInputRef.current?.click()}
            >
              <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
              <Upload className="h-10 w-10 mx-auto mb-3 text-muted-foreground/60 group-hover:text-primary transition-colors group-hover:scale-110 duration-300" />
              <p className="text-base font-bold text-foreground mb-1">
                Upload reference materials
              </p>
              <p className="text-sm text-muted-foreground">
                Images, PDFs, or documents to help the artist
              </p>
            </div>
            <input
              ref={fileInputRef}
              id="reference-files"
              type="file"
              multiple
              className="sr-only"
              onChange={handleFileSelect}
              accept="image/*,.pdf,.doc,.docx,.zip"
            />
            
            {referenceFiles.length > 0 && (
              <div className="flex flex-wrap gap-3 mt-4">
                {referenceFiles.map((rf, index) => {
                  const pct = refProgress[index];
                  const showProgress = submitting && typeof pct === 'number';
                  return (
                    <div key={index} className="flex flex-col gap-1.5 p-3 bg-card/60 backdrop-blur-sm rounded-2xl border border-border/40 group/file hover:shadow-md transition-[box-shadow] min-w-[200px]">
                      <div className="flex items-center gap-3">
                        <div className="p-2 rounded-lg bg-primary/10 text-primary">
                          <FileText className="h-4 w-4" />
                        </div>
                        <span className="text-sm font-bold truncate max-w-[150px]">{rf.file.name}</span>
                        {showProgress && (
                          <span className="ml-auto text-[10px] font-mono text-muted-foreground tabular-nums">
                            {pct}%
                          </span>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 rounded-full hover:bg-destructive/10 hover:text-destructive transition-colors"
                          onClick={() => removeFile(index)}
                          disabled={submitting}
                          aria-label="Remove file"
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                      {showProgress && (
                        <Progress value={pct} className="h-1" aria-label={`Upload progress for ${rf.file.name}`} />
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Milestones */}
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-8 h-1 bg-amber-500/20 rounded-full" />
              <h3 className="text-caption2 font-black uppercase tracking-[0.08em] text-muted-foreground/60">Milestones</h3>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={addMilestone}
              className="h-11 px-4 rounded-xl border-primary/20 text-primary font-bold hover:bg-primary hover:text-primary-foreground transition-[background-color,border-color,color,fill,stroke] shadow-sm"
            >
              <Plus className="h-4 w-4 mr-2" />
              Add milestone
            </Button>
          </div>

          {/* Budget Validation */}
          {budget > 0 && (
            <Alert className={cn(
              "rounded-2xl border-none p-5 transition-all duration-500",
              budgetMatches 
                ? 'bg-emerald-500/10 text-emerald-700 shadow-[0_0_20px_-5px_rgba(16,185,129,0.1)]' 
                : 'bg-destructive/10 text-destructive shadow-[0_0_20px_-5px_rgba(239,68,68,0.1)]'
            )}>
              <div className="flex items-center gap-4">
                <div className={cn(
                  "p-2 rounded-xl",
                  budgetMatches ? "bg-emerald-500/20" : "bg-destructive/20"
                )}>
                  {budgetMatches ? (
                    <Check className="h-5 w-5" />
                  ) : (
                    <AlertTriangle className="h-5 w-5" />
                  )}
                </div>
                <AlertDescription className="text-sm font-bold">
                  Milestone total: {userCurrencySymbol}{totalMilestoneAmount.toLocaleString()} / Budget: {userCurrencySymbol}{budget.toLocaleString()}
                  {!budgetMatches && '. Please adjust amounts to match the budget.'}
                </AlertDescription>
              </div>
            </Alert>
          )}

          <DragDropContext onDragEnd={handleDragEnd}>
            <Droppable droppableId="milestones">
              {(provided) => (
                <div {...provided.droppableProps} ref={provided.innerRef} className="space-y-4">
                  {milestones.map((milestone, index) => (
                    <Draggable key={milestone.id} draggableId={milestone.id} index={index}>
                      {(provided) => (
                        <div
                          ref={provided.innerRef}
                          {...provided.draggableProps}
                          className="group border border-border/40 rounded-[2rem] p-6 bg-card/40 backdrop-blur-sm hover:shadow-xl hover:shadow-primary/5 transition-[box-shadow] duration-300 relative"
                        >
                          {/* Uniform connectedness: one rail runs through every
                              milestone, filled up to the last one that is
                              fully filled in, so the sequence reads as a single
                              line rather than a stack of unrelated cards. */}
                          <div
                            aria-hidden="true"
                            className={cn(
                              "absolute left-0 w-1.5 transition-colors",
                              index === 0 ? "top-0 h-full" : "-top-4 h-[calc(100%+1rem)]",
                              milestone.title.trim() && milestone.amount > 0 ? "bg-primary" : "bg-primary/10"
                            )}
                          />

                          <div className="flex flex-col sm:flex-row items-start gap-6">
                            <div {...provided.dragHandleProps} className="hidden sm:flex mt-1 cursor-grab active:cursor-grabbing p-2 rounded-lg bg-muted/30 text-muted-foreground hover:text-primary transition-colors">
                              <GripVertical className="h-5 w-5" />
                            </div>
                            
                            <div className="flex-1 space-y-6 w-full">
                              <div className="flex items-center justify-between gap-4">
                                <div className="flex items-center gap-3">
                                  <span className="flex items-center justify-center w-8 h-8 rounded-lg bg-primary/10 text-primary font-bold text-xs">
                                    {index + 1}
                                  </span>
                                  <span className="text-sm font-medium uppercase tracking-[0.07em] text-muted-foreground">
                                    Milestone {index + 1} of {milestones.length}
                                  </span>
                                </div>
                                {milestones.length > 1 && (
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-10 w-10 rounded-xl hover:bg-destructive/10 hover:text-destructive transition-colors sm:opacity-0 group-hover:opacity-100"
                                    aria-label={`Remove milestone ${index + 1}`} onClick={() => removeMilestone(index)}
                                  >
                                    <Trash2 className="h-5 w-5" />
                                  </Button>
                                )}
                              </div>

                              <div className="grid gap-6 md:grid-cols-2">
                                <div className="space-y-2.5">
                                  <Label htmlFor={`milestone-title-${index}`} className="text-xs font-bold uppercase tracking-wider text-muted-foreground ml-1">Title *</Label>
                                  <Input
                                    id={`milestone-title-${index}`}
                                    placeholder="e.g., Initial Concepts"
                                    value={milestone.title}
                                    onChange={(e) => updateMilestone(index, 'title', e.target.value)}
                                    className="h-12 rounded-xl bg-card/50 border-border/40 focus:ring-primary/20 text-base font-medium"
                                  />
                                </div>
                                <div className="space-y-2.5">
                                  <Label htmlFor={`milestone-amount-${index}`} className="text-xs font-bold uppercase tracking-wider text-muted-foreground ml-1">Amount ({userCurrency === 'INR' ? 'INR' : 'USD'}) *</Label>
                                  <div className="relative group">
                                    <span aria-hidden="true" className="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-bold text-muted-foreground group-focus-within:text-primary transition-colors">{userCurrencySymbol}</span>
                                    <Input
                                      id={`milestone-amount-${index}`}
                                      type="number"
                                      min="0"
                                      className="pl-8 h-12 rounded-xl bg-card/50 border-border/40 focus:ring-primary/20 text-base font-bold"
                                      placeholder="0"
                                      value={milestone.amount || ''}
                                      onChange={(e) => updateMilestone(index, 'amount', Number(e.target.value))}
                                    />
                                  </div>
                                </div>
                              </div>

                              {/* Progressive disclosure: most requests only need
                                  a title and an amount, so the rest opens in
                                  place behind one named row. */}
                              {(() => {
                                const hasDetails = Boolean(milestone.description || milestone.deliverables || milestone.due_date);
                                const isOpen = openDetails[milestone.id] ?? hasDetails;
                                return (
                                  <div className="space-y-6">
                                    <button
                                      type="button"
                                      aria-expanded={isOpen}
                                      aria-controls={`milestone-details-${index}`}
                                      onClick={() => setOpenDetails((prev) => ({ ...prev, [milestone.id]: !isOpen }))}
                                      className="flex min-h-[44px] w-full items-center gap-2 rounded-xl px-1 text-left text-sm font-bold text-primary hover:underline"
                                    >
                                      <Plus className={cn("h-4 w-4 transition-transform", isOpen && "rotate-45")} />
                                      {isOpen ? 'Hide description, deliverables and due date' : 'Add description, deliverables and due date'}
                                    </button>

                                    {isOpen && (
                                      <div id={`milestone-details-${index}`} className="space-y-6">
                                        <div className="space-y-2.5">
                                          <Label htmlFor={`milestone-description-${index}`} className="text-xs font-bold uppercase tracking-wider text-muted-foreground ml-1">Description</Label>
                                          <Textarea
                                            id={`milestone-description-${index}`}
                                            placeholder="e.g., Three rough concepts in black and white"
                                            value={milestone.description}
                                            onChange={(e) => updateMilestone(index, 'description', e.target.value)}
                                            rows={2}
                                            className="rounded-xl bg-card/50 border-border/40 focus:ring-primary/20 text-sm p-4 resize-none"
                                          />
                                        </div>

                                        <div className="grid gap-6 md:grid-cols-2">
                                          <div className="space-y-2.5">
                                            <Label htmlFor={`milestone-deliverables-${index}`} className="text-xs font-bold uppercase tracking-wider text-muted-foreground ml-1">Deliverables</Label>
                                            <Input
                                              id={`milestone-deliverables-${index}`}
                                              placeholder="e.g., 3 logo concepts"
                                              value={milestone.deliverables}
                                              onChange={(e) => updateMilestone(index, 'deliverables', e.target.value)}
                                              className="h-12 rounded-xl bg-card/50 border-border/40 focus:ring-primary/20 text-sm font-medium"
                                            />
                                          </div>
                                          <div className="space-y-2.5">
                                            <Label htmlFor={`milestone-due-date-${index}`} className="text-xs font-bold uppercase tracking-wider text-muted-foreground ml-1">Due date</Label>
                                            <div className="relative">
                                              <Input
                                                id={`milestone-due-date-${index}`}
                                                type="date"
                                                value={milestone.due_date}
                                                onChange={(e) => updateMilestone(index, 'due_date', e.target.value)}
                                                min={new Date().toISOString().split('T')[0]}
                                                className="h-12 rounded-xl bg-card/50 border-border/40 focus:ring-primary/20 text-sm appearance-none px-4"
                                              />
                                            </div>
                                          </div>
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                );
                              })()}
                            </div>
                          </div>
                        </div>
                      )}
                    </Draggable>
                  ))}
                  {provided.placeholder}
                </div>
              )}
            </Droppable>
          </DragDropContext>
        </div>

        {/* Actions */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 pt-8 border-t border-border/40">
          {onCancel && (
            /* Leaving keeps the draft (Zeigarnik): reopening the form lands
               back where the person stopped. It also sits at the opposite end
               of the footer from the action that sends the request. */
            <Button
              variant="ghost"
              onClick={() => onCancel?.()}
              className="h-14 sm:h-12 px-8 rounded-2xl font-bold text-sm text-muted-foreground hover:bg-muted transition-[background-color,border-color,color,fill,stroke] sm:mr-auto"
            >
              Save and close
            </Button>
          )}
          <Button
            className="w-full sm:w-auto sm:min-w-[260px] h-14 sm:h-12 px-4 sm:px-8 rounded-2xl font-semibold text-sm shadow-xl shadow-primary/20 hover:shadow-primary/30 transition-[transform,box-shadow] duration-300 active:scale-[0.98]"
            onClick={handleSubmit}
            disabled={!budgetMatches || !title.trim() || budget <= 0}
            loading={submitting}
            loadingText="Sending request…"
          >
            {artistId ? 'Send request to artist' : 'Create project'}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
