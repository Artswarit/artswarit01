import React, { useState, useEffect, useCallback, useRef } from "react";
import { track } from '@/lib/analytics';
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/progress";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PlusCircle, Calendar, Clock, CheckCircle, Loader2, Inbox, X, Trophy, Eye, User, Star, Edit, Search, SlidersHorizontal, ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { imageOrDefault, onImageError } from "@/lib/default-images";
import { StatusPill, type StatusTone } from "@/components/dashboard/ui/StatusPill";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useCurrencyFormat } from "@/hooks/useCurrencyFormat";
import { toast } from "sonner";
import ProjectDetailModal from "./ProjectDetailModal";
import ReviewClientDialog from "./ReviewClientDialog";
import { ConfirmDialog, EmptyState, PageHeader } from "@/components/shared";
interface Project {
  id: string;
  title: string;
  description: string | null;
  client_id: string | null;
  artist_id: string | null;
  status: string | null;
  budget: number | null;
  deadline: string | null;
  created_at: string;
  progress: number;
  client?: string;
  clientAvatar?: string;
  payment?: string;
  is_locked?: boolean;
  currency?: string;
  exchange_rate?: number;
  artist_avatar?: string;
  client_name?: string;
  client_avatar?: string;
}
interface ClientReview {
  id: string;
  project_id: string;
  rating: number;
  review_text: string | null;
}
const PROGRESS_OPTIONS = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
const ProjectManagement = () => {
  const {
    user
  } = useAuth();
  const {
    format
  } = useCurrencyFormat();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [reviewDialogOpen, setReviewDialogOpen] = useState(false);
  const [selectedProjectForReview, setSelectedProjectForReview] = useState<Project | null>(null);
  const [clientReviews, setClientReviews] = useState<Record<string, ClientReview>>({});
  const [projectToDecline, setProjectToDecline] = useState<Project | null>(null);
  const [readyMap, setReadyMap] = useState<Record<string, boolean>>({});
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<'all' | 'accepted' | 'pending' | 'completed'>('all');
  const autoCompletingRef = useRef<Record<string, boolean>>({});
  const fetchProjects = useCallback(async () => {
    if (!user?.id) return;
    try {
      const {
        data,
        error
      } = await supabase.from('projects').select('*').eq('artist_id', user.id).order('created_at', {
        ascending: false
      });
      if (error) throw error;

      // Fetch client profiles separately using public_profiles view
      const clientIds = [...new Set((data || []).map(p => p.client_id).filter(Boolean))] as string[];
      let clientProfiles: Record<string, {
        full_name: string | null;
        avatar_url: string | null;
      }> = {};
      if (clientIds.length > 0) {
        const {
          data: profiles
        } = await supabase.from('public_profiles').select('id, full_name, avatar_url').in('id', clientIds);
        (profiles || []).forEach(p => {
          if (p.id) clientProfiles[p.id] = {
            full_name: p.full_name,
            avatar_url: p.avatar_url
          };
        });
      }
        const transformedProjects = (data || []).map((project: any) => {
          const displayAmount = project.amount_usd ?? project.budget ?? 0;
          const sourceCurrency = project.amount_usd ? 'USD' : (project.currency || 'USD');
          
          return {
            ...project,
            client: project.client_id ? clientProfiles[project.client_id]?.full_name || 'Client' : 'Client',
            clientAvatar: project.client_id ? clientProfiles[project.client_id]?.avatar_url || undefined : undefined,
            progress: project.progress ?? (project.status === 'completed' ? 100 : project.status === 'accepted' ? 10 : 0),
            payment: displayAmount > 0 ? format(displayAmount, sourceCurrency, project.exchange_rate) : 'Not set',
            is_locked: !!project.is_locked,
            currency: project.currency,
            exchange_rate: project.exchange_rate
          };
        });
      setProjects(transformedProjects);
    } catch (err) {
      // Avoid a repeated blocking toast loop; the dashboard remains usable and can retry on refresh/realtime.
      console.warn('Project refresh skipped:', err);
    } finally {
      setLoading(false);
    }
  }, [user?.id, format]);
  const fetchClientReviews = useCallback(async () => {
    if (!user?.id) return;
    const {
      data,
      error
    } = await supabase.from('client_reviews').select('id, project_id, rating, review_text').eq('artist_id', user.id);
    if (!error && data) {
      const reviewMap: Record<string, ClientReview> = {};
      data.forEach(review => {
        reviewMap[review.project_id] = review;
      });
      setClientReviews(reviewMap);
    }
  }, [user?.id]);
  useEffect(() => {
    fetchProjects();
    fetchClientReviews();
  }, [fetchProjects, fetchClientReviews]);
  useEffect(() => {
    if (!user?.id) return;
    const projectsChannel = supabase.channel(`projects-realtime:${user.id}`).on('postgres_changes', {
      event: '*',
      schema: 'public',
      table: 'projects',
      filter: `artist_id=eq.${user.id}`
    }, () => fetchProjects()).subscribe();
    const milestonesChannel = supabase.channel(`milestones-realtime:${user.id}`).on('postgres_changes', {
      event: '*',
      schema: 'public',
      table: 'project_milestones'
    }, async (payload) => {
      const projectId = (payload?.new as any)?.project_id || (payload?.old as any)?.project_id;
      if (projectId) {
        const isReady = await checkProjectReady(projectId);
        await autoCompleteIfReady(projectId, isReady);
      } else {
        // Fallback: If no project_id in payload, just fetch projects to remain synced
        // without looping through a stale 'projects' state array.
        fetchProjects();
      }
    }).subscribe();
    const reviewsChannel = supabase.channel(`client-reviews-realtime:${user.id}`).on('postgres_changes', {
      event: '*',
      schema: 'public',
      table: 'client_reviews',
      filter: `artist_id=eq.${user.id}`
    }, () => fetchClientReviews()).subscribe();
    return () => {
      supabase.removeChannel(projectsChannel);
      supabase.removeChannel(milestonesChannel);
      supabase.removeChannel(reviewsChannel);
    };
  }, [user?.id, fetchProjects, fetchClientReviews]);

  const checkProjectReady = useCallback(async (projectId: string) => {
    const { data: milestones } = await supabase
      .from('project_milestones')
      .select('status, paid_at')
      .eq('project_id', projectId);
    
    // Safety check if no milestones exist
    if (!milestones || milestones.length === 0) return false;

    const allComplete = milestones.every(m => m.status === 'COMPLETED');
    const allPaid = milestones.every(m => Boolean(m.paid_at) || m.status === 'COMPLETED'); // Disputed can block completion
    const noDispute = milestones.every(m => m.status !== 'DISPUTED');
    
    const isReady = allComplete && allPaid && noDispute;
    setReadyMap(prev => ({ ...prev, [projectId]: isReady }));
    return isReady;
  }, []);

  const autoCompleteIfReady = useCallback(async (projectId: string, isReady: boolean) => {
    if (!isReady) return;
    
    // Prevent concurrent executions for the same project using ref (avoids stale closure)
    if (autoCompletingRef.current[projectId]) return;
    
    autoCompletingRef.current[projectId] = true;
    try {
      // Fetch fresh project state instead of relying on stale closure array
      const { data: project } = await supabase
        .from('projects')
        .select('id, status, title, client_id')
        .eq('id', projectId)
        .single();

      if (!project || project.status === 'completed') return;

      const { error: updateError } = await supabase
        .from('projects')
        .update({ status: 'completed', progress: 100 })
        .eq('id', projectId);
        
      if (updateError) throw updateError;
      
      // Notify client
      if (project.client_id && project.client_id !== user?.id) {
        const { data: artistProfile } = await supabase
          .from('profiles')
          .select('full_name')
          .eq('id', user?.id)
          .maybeSingle();

        await supabase.from('notifications').insert({
          user_id: project.client_id,
          type: 'project_completed',
          title: 'Project Completed!',
          message: `${artistProfile?.full_name || 'The artist'} has completed "${project.title}"`,
          metadata: { project_id: project.id, artist_id: user?.id }
        });
      }
      toast.success('Project automatically marked as completed');
      fetchProjects();
    } catch (err) {
      console.error('Auto-complete failed:', err);
    } finally {
      autoCompletingRef.current[projectId] = false;
    }
  }, [user?.id, fetchProjects]);

  const handleAcceptProject = async (project: Project, e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (!project.client_id) return;
    setActionLoading(project.id);
    try {
      const {
        error: updateError
      } = await supabase.from('projects').update({
        status: 'accepted',
        progress: 10
      }).eq('id', project.id);
      if (updateError) throw updateError;
      const {
        data: artistProfile
      } = await supabase.from('profiles').select('full_name').eq('id', user?.id).maybeSingle();

      // Only send notification if client is different from the artist (don't notify yourself)
      if (project.client_id !== user?.id) {
        await supabase.from('notifications').insert({
          user_id: project.client_id,
          type: 'project_accepted',
          title: 'Project Accepted!',
          message: `${artistProfile?.full_name || 'The artist'} has accepted your project "${project.title}"`,
          metadata: {
            project_id: project.id,
            artist_id: user?.id
          }
        });
      }
      toast.success('Project accepted successfully!');
      track('commission_accepted', {
        project_id: project.id,
        artist_id: user?.id,
        client_id: project.client_id,
        created_at: project.created_at,
      });
      fetchProjects();
    } catch (err) {
      console.error('Error accepting project:', err);
      toast.error('Failed to accept project');
    } finally {
      setActionLoading(null);
    }
  };
  const handleRejectProject = async (project: Project, e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (!project.client_id) return;

    setProjectToDecline(project);
  };

  const executeDecline = async () => {
    const project = projectToDecline;
    if (!project || !project.client_id) return;
    setProjectToDecline(null);

    setActionLoading(project.id);
    try {
      const {
        error: updateError
      } = await supabase.from('projects').update({
        status: 'cancelled',
        progress: 0
      }).eq('id', project.id);
      if (updateError) throw updateError;
      const {
        data: artistProfile
      } = await supabase.from('profiles').select('full_name').eq('id', user?.id).maybeSingle();

      // Only send notification if client is different from the artist
      if (project.client_id !== user?.id) {
        await supabase.from('notifications').insert({
          user_id: project.client_id,
          type: 'project_rejected',
          title: 'Project Declined',
          message: `${artistProfile?.full_name || 'The artist'} has declined your project "${project.title}"`,
          metadata: {
            project_id: project.id,
            artist_id: user?.id
          }
        });
      }
      toast.success('Project rejected');
      fetchProjects();
    } catch (err) {
      console.error('Error rejecting project:', err);
      toast.error('Failed to reject project');
    } finally {
      setActionLoading(null);
    }
  };
  const handleUpdateProgress = async (project: Project, newProgress: number) => {
    if (!project.client_id) return;
    setActionLoading(project.id);
    try {
      const {
        error: updateError
      } = await supabase.from('projects').update({
        progress: newProgress
      }).eq('id', project.id);
      if (updateError) throw updateError;
      const {
        data: artistProfile
      } = await supabase.from('profiles').select('full_name').eq('id', user?.id).maybeSingle();

      // Only send notification if client is different from the artist
      if (project.client_id !== user?.id) {
        await supabase.from('notifications').insert({
          user_id: project.client_id,
          type: 'project_progress',
          title: 'Progress Updated',
          message: `${artistProfile?.full_name || 'The artist'} updated "${project.title}" to ${newProgress}% complete`,
          metadata: {
            project_id: project.id,
            artist_id: user?.id,
            progress: newProgress
          }
        });
      }
      toast.success(`Progress updated to ${newProgress}%`);
      fetchProjects();
    } catch (err) {
      console.error('Error updating progress:', err);
      toast.error('Failed to update progress');
    } finally {
      setActionLoading(null);
    }
  };
  const handleCompleteProject = async (project: Project, e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (!project.client_id) return;
    setActionLoading(project.id);
    try {
      // Guard: only allow completion when all milestones are approved and paid, and no disputes are active
      const { data: milestones } = await supabase
        .from('project_milestones')
        .select('status, paid_at')
        .eq('project_id', project.id);
      
      const allPaidAndCompleted = (milestones || []).length > 0 && (milestones || []).every(m => m.status === 'COMPLETED' && !!m.paid_at);
      const anyDispute = (milestones || []).some(m => m.status === 'DISPUTED');
      
      if (!allPaidAndCompleted || anyDispute) {
        toast.error(anyDispute ? 'Cannot complete: a dispute is active.' : 'Complete all milestones and payments before marking the project complete.');
        return;
      }

      const {
        error: updateError
      } = await supabase.from('projects').update({
        status: 'completed',
        progress: 100
      }).eq('id', project.id);
      if (updateError) throw updateError;
      const {
        data: artistProfile
      } = await supabase.from('profiles').select('full_name').eq('id', user?.id).maybeSingle();

      // Only send notification if client is different from the artist
      if (project.client_id !== user?.id) {
        await supabase.from('notifications').insert({
          user_id: project.client_id,
          type: 'project_completed',
          title: 'Project Completed!',
          message: `${artistProfile?.full_name || 'The artist'} has completed your project "${project.title}"`,
          metadata: {
            project_id: project.id,
            artist_id: user?.id
          }
        });
      }
      toast.success('Project marked as completed!');
      track('project_completed', {
        project_id: project.id,
        artist_id: user?.id,
        client_id: project.client_id,
        milestone_count: (milestones || []).length,
      });
      fetchProjects();
    } catch (err) {
      console.error('Error completing project:', err);
      toast.error('Failed to complete project');
    } finally {
      setActionLoading(null);
    }
  };
  const handleViewDetails = (projectId: string) => {
    setSelectedProjectId(projectId);
    setDetailModalOpen(true);
  };
  const handleOpenReviewDialog = (project: Project) => {
    setSelectedProjectForReview(project);
    setReviewDialogOpen(true);
  };
  const getProjectReview = (projectId: string) => clientReviews[projectId] || null;
  const activeProjects = projects.filter(p => p.status === "accepted");
  const pendingProjects = projects.filter(p => p.status === "pending");
  const completedProjects = projects.filter(p => p.status === "completed");
  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-6">
        <div className="relative">
          <Loader2 className="h-12 w-12 animate-spin text-primary/40" />
          <div className="absolute inset-0 blur-xl bg-primary/10 rounded-full animate-pulse" />
        </div>
        <p className="text-xs font-medium uppercase tracking-[0.07em] text-muted-foreground/60 animate-pulse">Loading projects</p>
      </div>
    );
  }
  /* One flat list behind status chips, not three tab panels. On a phone a tab
     strip over a card grid is two scrolling contexts stacked, and the counts on
     the chips already say what each filter holds before you tap it. */
  const statusCounts = {
    all: activeProjects.length + pendingProjects.length + completedProjects.length,
    accepted: activeProjects.length,
    pending: pendingProjects.length,
    completed: completedProjects.length,
  };
  const filterOptions = ([
    { value: 'all', label: 'All', count: statusCounts.all },
    { value: 'accepted', label: 'Active', count: statusCounts.accepted },
    { value: 'pending', label: 'Pending', count: statusCounts.pending },
    { value: 'completed', label: 'Done', count: statusCounts.completed },
  ] as const).filter(o => o.value === 'all' || o.count > 0);
  const query = search.trim().toLowerCase();
  const visibleProjects = projects
    .filter(p => statusFilter === 'all'
      ? ['accepted', 'pending', 'completed'].includes(p.status || '')
      : p.status === statusFilter)
    .filter(p => !query || p.title.toLowerCase().includes(query) || (p.client || '').toLowerCase().includes(query));

  /* Label and tone together. statusTone() reads the English status strings the
     client side uses ("In Progress", "Completed"); the artist side holds the
     raw database values, and "accepted" matches none of its patterns, so every
     active project came out grey. */
  const STATUS_META: Record<string, { label: string; tone: StatusTone }> = {
    accepted: { label: 'Active', tone: 'info' },
    pending: { label: 'Pending', tone: 'warning' },
    completed: { label: 'Completed', tone: 'success' },
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-title2 font-bold tracking-tight text-foreground">All projects</h2>
        <p className="mt-0.5 text-subhead text-muted-foreground">Track and manage your client work</p>
      </div>

      {/* Search + clear. Same pair as the client dashboard so the two sides of
          the platform are learned once. */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <input
            type="search"
            placeholder="Search projects or clients…"
            aria-label="Search projects"
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="liquid-glass h-12 w-full rounded-full pl-11 pr-4 text-subhead placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Clear project filters"
          onClick={() => { setStatusFilter('all'); setSearch(''); }}
          className="liquid-glass h-12 w-12 shrink-0 rounded-2xl text-foreground"
        >
          <SlidersHorizontal className="h-5 w-5" aria-hidden="true" />
        </Button>
      </div>

      {/* Status chips. The count lives on the chip so you can see what a filter
          will give you before you commit to it. */}
      <div role="tablist" aria-label="Filter projects by status" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 scrollbar-hide">
        {filterOptions.map(opt => {
          const active = opt.value === statusFilter;
          return (
            <button
              key={opt.value}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setStatusFilter(opt.value)}
              className={cn(
                "inline-flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-4 text-subhead font-semibold transition-[background-color,color,box-shadow] duration-200 ease-apple",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
                active ? "bg-primary text-primary-foreground liquid-glass-active" : "liquid-glass text-foreground hover:text-primary",
              )}
            >
              {opt.label}
              <span className={cn("tabular-nums", active ? "text-primary-foreground/80" : "text-muted-foreground")}>({opt.count})</span>
            </button>
          );
        })}
      </div>

      {visibleProjects.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-border/60 bg-muted/20 px-6 py-14 text-center">
          <div className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-muted">
            <Inbox className="h-6 w-6 text-muted-foreground/60" aria-hidden="true" />
          </div>
          <h3 className="text-headline text-foreground">
            {query ? `No projects match “${search}”` : 'Nothing here yet'}
          </h3>
          <p className="mx-auto mt-1.5 max-w-[38ch] text-subhead leading-relaxed text-muted-foreground">
            {query
              ? 'Clear the search to see everything again.'
              : 'New requests from clients land here. A complete profile and a few services make you easier to find.'}
          </p>
          {query ? (
            <Button variant="outline" rounded="full" className="mt-5" onClick={() => setSearch('')}>
              Clear search
            </Button>
          ) : (
            <Button variant="outline" rounded="full" asChild className="mt-5">
              <Link to="/artist-dashboard?tab=account">Complete your profile</Link>
            </Button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {visibleProjects.map(project => {
            const status = project.status || '';
            const isDone = status === 'completed';
            const isPending = status === 'pending';
            const review = getProjectReview(project.id);
            const busy = actionLoading === project.id;
            return (
              <article key={project.id} className="liquid-glass rounded-3xl p-4">
                {/* Status, then when it is due — the order you read it in. */}
                <div className="flex items-center gap-2">
                  <StatusPill tone={STATUS_META[status]?.tone ?? 'neutral'} className="shrink-0">
                    {STATUS_META[status]?.label ?? status}
                  </StatusPill>
                  {project.deadline && (
                    <span className="flex min-w-0 items-center gap-1.5 text-footnote text-muted-foreground">
                      <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">
                        {isDone ? 'Delivered' : 'Due'} {new Date(project.deadline).toLocaleDateString()}
                      </span>
                    </span>
                  )}
                </div>

                <div className="mt-3 flex items-center gap-3">
                  <img
                    loading="lazy"
                    decoding="async"
                    src={imageOrDefault(project.clientAvatar, 'avatar')}
                    onError={onImageError('avatar')}
                    alt=""
                    className="h-11 w-11 shrink-0 rounded-full object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate text-headline text-foreground">{project.title}</h3>
                    {project.client_id ? (
                      <Link to={`/profile/${project.client_id}`} className="block truncate text-subhead text-muted-foreground transition-colors hover:text-primary">
                        {project.client}
                      </Link>
                    ) : (
                      <span className="block truncate text-subhead text-muted-foreground">{project.client}</span>
                    )}
                  </div>
                  {isDone && review && (
                    <span className="flex shrink-0 items-center gap-0.5" aria-label={`You rated this client ${review.rating} out of 5`}>
                      {[1, 2, 3, 4, 5].map(star => (
                        <Star
                          key={star}
                          className={cn("h-4 w-4", star <= review.rating ? "fill-warning text-warning" : "text-muted-foreground/25")}
                          aria-hidden="true"
                        />
                      ))}
                    </span>
                  )}
                </div>

                {isPending && project.description && (
                  <p className="mt-3 line-clamp-2 text-subhead leading-relaxed text-muted-foreground">{project.description}</p>
                )}

                {!isPending && (
                  <div className="mt-4">
                    <div className="mb-1.5 flex items-center justify-between">
                      <span className="text-subhead font-medium text-muted-foreground">Progress</span>
                      <span className="text-subhead font-semibold tabular-nums text-foreground">{project.progress}%</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className={cn("h-full rounded-full transition-[width] duration-300 ease-apple", isDone ? "bg-success" : "bg-primary")}
                        style={{ width: `${project.progress}%` }}
                      />
                    </div>
                  </div>
                )}

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border/40 pt-3">
                  <span className="text-subhead font-semibold tabular-nums text-success-text">{project.payment}</span>

                  <div className="flex flex-wrap items-center gap-2">
                    {isPending && (
                      <Button
                        size="sm"
                        variant="outline"
                        rounded="full"
                        className="text-destructive hover:bg-destructive/10"
                        onClick={() => handleRejectProject(project)}
                        disabled={busy}
                      >
                        <X className="mr-1.5 h-4 w-4" aria-hidden="true" />
                        Decline
                      </Button>
                    )}

                    {status === 'accepted' && (
                      <Select
                        value={project.progress.toString()}
                        onValueChange={value => handleUpdateProgress(project, parseInt(value))}
                        disabled={busy}
                      >
                        <SelectTrigger
                          aria-label={`Update progress on ${project.title}`}
                          className="h-9 w-[128px] rounded-full border-border/60 bg-background text-subhead"
                        >
                          <SelectValue placeholder="Progress" />
                        </SelectTrigger>
                        <SelectContent className="rounded-2xl">
                          {PROGRESS_OPTIONS.map(opt => (
                            <SelectItem key={opt} value={opt.toString()} className="text-subhead">{opt}% done</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}

                    {readyMap[project.id] && !isDone && (
                      <Button
                        size="sm"
                        rounded="full"
                        onClick={() => handleCompleteProject(project)}
                        disabled={busy || autoCompletingRef.current[project.id]}
                      >
                        {busy || autoCompletingRef.current[project.id]
                          ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" aria-hidden="true" />
                          : <Trophy className="mr-1.5 h-4 w-4" aria-hidden="true" />}
                        Mark complete
                      </Button>
                    )}

                    {isDone && (
                      <Button
                        size="sm"
                        variant={review ? "outline" : "default"}
                        rounded="full"
                        onClick={() => handleOpenReviewDialog(project)}
                      >
                        {review
                          ? <><Edit className="mr-1.5 h-4 w-4" aria-hidden="true" />Edit review</>
                          : <><Star className="mr-1.5 h-4 w-4" aria-hidden="true" />Rate client</>}
                      </Button>
                    )}

                    <Button size="sm" variant="outline" rounded="full" onClick={() => handleViewDetails(project.id)}>
                      View details <ArrowRight className="ml-1.5 h-4 w-4" aria-hidden="true" />
                    </Button>

                    {isPending && (
                      <Button
                        size="sm"
                        rounded="full"
                        onClick={() => handleAcceptProject(project)}
                        disabled={busy}
                        loading={busy}
                        loadingText="Accepting…"
                      >
                        {!busy && <CheckCircle className="mr-1.5 h-4 w-4" aria-hidden="true" />}
                        Accept
                      </Button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Project Detail Modal */}
      <ProjectDetailModal projectId={selectedProjectId} open={detailModalOpen} onOpenChange={setDetailModalOpen} />

      {/* Review Client Dialog */}
      {selectedProjectForReview && user && <ReviewClientDialog open={reviewDialogOpen} onOpenChange={setReviewDialogOpen} project={selectedProjectForReview} artistId={user.id} existingReview={getProjectReview(selectedProjectForReview.id)} onReviewSubmitted={fetchClientReviews} />}
      <ConfirmDialog
        open={!!projectToDecline}
        onOpenChange={(open) => !open && setProjectToDecline(null)}
        title="Decline project"
        description={<>Are you sure you want to decline “{projectToDecline?.title}”? This action cannot be undone.</>}
        confirmLabel="Decline project"
        destructive
        onConfirm={executeDecline}
      />
    </div>
  );
};
export default ProjectManagement;
