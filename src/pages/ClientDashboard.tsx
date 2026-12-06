import { useState, useEffect, useCallback, useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { LayoutDashboard, Users, MessageSquare, FileText, Settings, CreditCard, Bell, ChevronRight, Search, CheckCircle, Clock, Star, Lock, User, PlusCircle, Bookmark, ShoppingBag, Trash2, SlidersHorizontal, ArrowRight } from "lucide-react";
import { imageOrDefault, onImageError } from "@/lib/default-images";
import Navbar from "@/components/Navbar";
import SavedArtists from "@/components/dashboard/SavedArtists";
import SavedArtworks from "@/components/dashboard/SavedArtworks";
import MessagingModule from "@/components/dashboard/messages/MessagingModule";
import ProjectRating from "@/components/dashboard/ProjectRating";
import ClientPayments from "@/components/dashboard/ClientPayments";
import ClientSettings from "@/components/dashboard/ClientSettings";
import { clientDashboardTabs } from "@/components/dashboard/dashboardTabs";
import ClientProfile from "@/components/dashboard/ClientProfile";
import PurchasedArtworks from "@/components/dashboard/PurchasedArtworks";
import ProjectDetailModal from "@/components/dashboard/projects/ProjectDetailModal";
import { CreateProjectForm } from "@/components/projects";
import ArtistSelectionModal from "@/components/dashboard/projects/ArtistSelectionModal";
import ProfileCompletionBanner from "@/components/dashboard/ProfileCompletionBanner";
import DashboardAttentionRequired from "@/components/dashboard/DashboardAttentionRequired";
import DashboardMobileNav from "@/components/dashboard/DashboardMobileNav";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useProfile } from "@/hooks/useProfile";
import { computeProfileCompletion } from "@/hooks/useProfileCompletion";
import { useCurrencyFormat } from "@/hooks/useCurrencyFormat";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { broadcastRefresh, useRealtimeSync } from "@/lib/realtime-sync";
import TabErrorBoundary from "@/components/dashboard/TabErrorBoundary";
import LogoLoader from "@/components/ui/LogoLoader";
import PageHeader from "@/components/shared/PageHeader";
import DashboardTabBar from "@/components/dashboard/ui/DashboardTabBar";
import StatTile from "@/components/dashboard/ui/StatTile";
import SectionHeading from "@/components/dashboard/ui/SectionHeading";
import StatusPill, { statusTone } from "@/components/dashboard/ui/StatusPill";

interface Project {
  id: string;
  title: string;
  description: string;
  artist: string;
  artistId: string;
  artistAvatar: string;
  dueDate: string;
  completedDate?: string;
  progress: number;
  status: string;
  rating?: number;
  budget: number;
  isLocked: boolean;
  currency?: string;
  exchangeRate?: number;
}
interface RecommendedArtist {
  id: string;
  name: string;
  profession: string;
  rating: number;
  profileImage: string;
}
const ClientDashboard = () => {
  const { user } = useAuth();
  const { toast: hookToast } = useToast();
  const { profile, loading: profileLoading } = useProfile();
  const { format } = useCurrencyFormat();
  
  // Profile completion check
  const completion = useMemo(() => computeProfileCompletion(profile), [profile]);
  const { isComplete, completionPercentage, missingFields } = completion;
  const profileReady = !profileLoading;
  const profileIncomplete = profileReady && !isComplete;
  
  const [searchParams, setSearchParams] = useSearchParams();
  const currentTabFromUrl = searchParams.get('tab') || 'overview';
  const [selectedTab, setSelectedTab] = useState(currentTabFromUrl);
  const [isChatActive, setIsChatActive] = useState(false);
  const [visitedTabs, setVisitedTabs] = useState<Set<string>>(new Set(['overview', currentTabFromUrl]));

  // Sync visitedTabs with selectedTab to ensure content is rendered
  useEffect(() => {
    if (selectedTab) {
      setVisitedTabs(prev => {
        if (prev.has(selectedTab)) return prev;
        const next = new Set(prev);
        next.add(selectedTab);
        return next;
      });
    }
  }, [selectedTab]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [savedArtistsCount, setSavedArtistsCount] = useState(0);
  const [recommendedArtists, setRecommendedArtists] = useState<RecommendedArtist[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [createProjectOpen, setCreateProjectOpen] = useState(false);
  const [artistSelectionOpen, setArtistSelectionOpen] = useState(false);
  const [assigningProjectId, setAssigningProjectId] = useState<string | null>(null);
  const [projectModalInitialTab, setProjectModalInitialTab] = useState<string | undefined>(undefined);
  // Button-level loading state to prevent double-clicks
  const [buttonLoading, setButtonLoading] = useState<Record<string, boolean>>({});
  // Project search state — wired to the projects tab filter
  const [projectSearch, setProjectSearch] = useState('');
  // Projects tab is one list filtered by status, not two fixed columns.
  const [projectFilter, setProjectFilter] = useState<'all' | 'active' | 'completed' | 'rejected'>('all');
  // Load-more state for Projects tab
  const [visibleActive, setVisibleActive] = useState(5);
  const [visibleCompleted, setVisibleCompleted] = useState(5);
  const [isDeletingProject, setIsDeletingProject] = useState<string | null>(null);
  const PROJECTS_PER_PAGE = 5;

  // Read tab from URL on mount
  useEffect(() => {
    const tabParam = searchParams.get('tab');
    if (tabParam && ['overview', 'profile', 'projects', 'collection', 'messages', 'artists', 'account', 'settings'].includes(tabParam)) {
      setSelectedTab(tabParam === 'settings' ? 'account' : tabParam);
    } else if (!tabParam) {
      // Default to overview if no tab specified
      setSelectedTab('overview');
      setSearchParams({ tab: 'overview' }, { replace: true });
    }
  }, [searchParams]);

  const fetchProjects = useCallback(async () => {
    if (!user?.id) return;
    try {
      // Fetch projects
      const {
        data: projectsData,
        error
      } = await supabase.from('projects').select('*').eq('client_id', user.id).order('created_at', {
        ascending: false
      });
      if (error) throw error;
      const projects = projectsData || [];

      // Fetch artist profiles for all projects that have artist_id
      const artistIds = projects.filter(p => p.artist_id).map(p => p.artist_id);
      let artistProfiles: Record<string, any> = {};
      if (artistIds.length > 0) {
        const { data: profiles, error: profileError } = await supabase
          .from('public_profiles')
          .select('id, full_name, avatar_url')
          .in('id', artistIds);
        if (profileError) {
          console.warn('Artist profile lookup failed; continuing with fallback names.', profileError);
        }
        (profiles || []).forEach(p => {
          if (p.id) artistProfiles[p.id] = p;
        });
      }

      // Fetch reviews for completed projects to get ratings
      const projectIds = projects.filter(p => p.status === 'completed').map(p => p.id);
      let ratingsMap: Record<string, number> = {};
      if (projectIds.length > 0) {
        const { data: reviews, error: reviewsError } = await supabase
          .from('project_reviews')
          .select('project_id, rating')
          .in('project_id', projectIds);
        if (reviewsError) {
          console.warn('Project rating lookup failed; continuing without ratings.', reviewsError);
        }
        (reviews || []).forEach(r => {
          ratingsMap[r.project_id] = r.rating;
        });
      }
      const transformedProjects: Project[] = projects.map((project: any) => {
        const artistProfile = artistProfiles[project.artist_id] || {};
        
        let statusDisplay = 'Pending Artist';
        if (project.status === 'accepted') statusDisplay = 'In Progress';
        else if (project.status === 'completed') statusDisplay = 'Completed';
        else if (project.status === 'pending') {
          if (!project.artist_id) {
            statusDisplay = 'Draft';
          } else if (project.is_locked) {
            statusDisplay = 'Pending Artist';
          } else {
            statusDisplay = 'Pending Confirm';
          }
        }
        else if (project.status === 'cancelled') statusDisplay = 'Rejected';
        else if (project.status === 'review') statusDisplay = 'Review';

        return {
          id: project.id,
          title: project.title,
          description: project.description || '',
          artist: artistProfile.full_name || (project.artist_id ? 'Artist' : 'Unassigned'),
          artistId: project.artist_id || '',
          artistAvatar: artistProfile.avatar_url || `https://api.dicebear.com/7.x/avataaars/svg?seed=${project.artist_id || 'default'}`,
          dueDate: project.deadline ? new Date(project.deadline).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric'
          }) : 'No deadline',
          completedDate: project.status === 'completed' ? new Date(project.updated_at).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric'
          }) : undefined,
          progress: project.progress ?? (project.status === 'completed' ? 100 : project.status === 'accepted' ? 10 : project.status === 'cancelled' ? 0 : 0),
          status: statusDisplay,
          rating: ratingsMap[project.id] || 0,
          budget: project.amount_usd ?? project.budget ?? 0,
          sourceCurrency: project.amount_usd ? 'USD' : (project.currency || 'USD'),
          isLocked: !!project.is_locked,
          currency: project.currency,
          exchangeRate: project.exchange_rate
        };
      });
      setProjects(transformedProjects);
    } catch (err) {
      // Keep dashboard usable if an optional nested lookup/RLS edge fails; avoid a blocking toast loop.
      console.warn('Project refresh skipped:', err);
    } finally {
      setLoading(false);
    }
  }, [user?.id]);
  
  const fetchNotifications = useCallback(async () => {
    if (!user?.id) return;
    const {
      data
    } = await supabase.from('notifications').select('*').eq('user_id', user.id).order('created_at', {
      ascending: false
    }).limit(5);
    setNotifications((data || []).map(n => ({
      id: n.id,
      content: n.message,
      time: new Date(n.created_at).toLocaleDateString(),
      read: n.is_read,
      type: n.type,
      metadata: n.metadata
    })));
  }, [user?.id]);

  const fetchSavedArtistsCount = useCallback(async () => {
    if (!user?.id) return;
    try {
      const {
        count
      } = await supabase.from('saved_artists').select('*', {
        count: 'exact',
        head: true
      }).eq('client_id', user.id);
      setSavedArtistsCount(count || 0);
    } catch (err) {
      console.error('Error fetching saved artists:', err);
    }
  }, [user?.id]);
  // Realtime Sync - Moved after function definitions to avoid TDZ error
  useRealtimeSync('projects', fetchProjects);
  useRealtimeSync('notifications', fetchNotifications);
  useRealtimeSync('saved_artists', fetchSavedArtistsCount);
  const fetchRecommendedArtists = useCallback(async () => {
    try {
      // Fetch artists from profiles
      const {
        data: artists,
        error
      } = await supabase.from('public_profiles').select('id, full_name, avatar_url, bio, tags').eq('role', 'artist').limit(10);
      if (error) throw error;
      if (!artists || artists.length === 0) {
        setRecommendedArtists([]);
        return;
      }
      const artistIds = artists.map(a => a.id).filter(Boolean) as string[];

      // Get ratings for these artists
      const {
        data: reviews
      } = await supabase.from('project_reviews').select('artist_id, rating').in('artist_id', artistIds);
      const ratingMap = new Map<string, {
        total: number;
        count: number;
      }>();
      reviews?.forEach(r => {
        const existing = ratingMap.get(r.artist_id) || {
          total: 0,
          count: 0
        };
        ratingMap.set(r.artist_id, {
          total: existing.total + r.rating,
          count: existing.count + 1
        });
      });

      // Map to recommended artists format
      const mapped: RecommendedArtist[] = artists.filter(a => a.id).map(artist => {
        const ratingData = ratingMap.get(artist.id!);
        const avgRating = ratingData ? Math.round(ratingData.total / ratingData.count * 10) / 10 : 0;
        return {
          id: artist.id!,
          name: artist.full_name || 'Unknown Artist',
          profession: artist.tags?.[0] || 'Artist',
          rating: avgRating,
          profileImage: artist.avatar_url || `https://api.dicebear.com/7.x/avataaars/svg?seed=${artist.id}`
        };
      })
      // Sort by rating (highest first) then take top 3
      .sort((a, b) => b.rating - a.rating).slice(0, 3);
      setRecommendedArtists(mapped);
    } catch (err) {
      console.error('Error fetching recommended artists:', err);
    }
  }, []);
  useEffect(() => {
    fetchProjects();
    fetchNotifications();
    fetchSavedArtistsCount();
    fetchRecommendedArtists();
  }, [fetchProjects, fetchNotifications, fetchSavedArtistsCount, fetchRecommendedArtists]);

  // State Preservation Logic
  useEffect(() => {
    // Restore state from storage on mount
    const restoreState = () => {
      // 1. Restore Tab (if not in URL)
      if (!searchParams.get('tab')) {
        const savedTab = localStorage.getItem('client_dashboard_active_tab');
        if (savedTab && ['overview', 'profile', 'projects', 'collection', 'messages', 'artists', 'account', 'settings'].includes(savedTab)) {
          if (!profileIncomplete || savedTab === 'profile') {
            const normalizedTab = savedTab === 'settings' ? 'account' : savedTab;
            setSelectedTab(normalizedTab);
            setSearchParams({ tab: normalizedTab }, { replace: true });
          }
        }
      }

      // 2. Restore UI State (Dialogs, etc.)
      try {
        const savedUIState = sessionStorage.getItem('client_dashboard_ui_state');
        if (savedUIState) {
          const parsed = JSON.parse(savedUIState);
          if (parsed.createProjectOpen) setCreateProjectOpen(true);
          if (parsed.projectModalOpen && parsed.selectedProjectId) {
            setSelectedProjectId(parsed.selectedProjectId);
            setProjectModalOpen(true);
          }
          if (parsed.artistSelectionOpen && parsed.assigningProjectId) {
            setAssigningProjectId(parsed.assigningProjectId);
            setArtistSelectionOpen(true);
          }
        }
      } catch (e) {
        console.error("Failed to restore UI state", e);
      }
    };

    restoreState();
  }, []);

  // Dashboard tabs should open from the top, not restore an old inner scroll.
  useEffect(() => {
    requestAnimationFrame(() => {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    });
  }, [selectedTab]);

  // Save State Logic
  useEffect(() => {
    // 1. Save Tab
    if (selectedTab) {
      localStorage.setItem('client_dashboard_active_tab', selectedTab);
    }

    // 2. Save UI State
    const uiState = {
      createProjectOpen,
      projectModalOpen,
      selectedProjectId,
      artistSelectionOpen,
      assigningProjectId
    };
    sessionStorage.setItem('client_dashboard_ui_state', JSON.stringify(uiState));

  }, [selectedTab, createProjectOpen, projectModalOpen, selectedProjectId, artistSelectionOpen, assigningProjectId]);

  // Real-time subscription for notifications and saved artists
  // (projects realtime handled by useRealtimeSync above to avoid double-fetch)
  useEffect(() => {
    if (!user?.id) return;
    const notificationsChannel = supabase.channel(`client-notifications-${user.id}`).on('postgres_changes', {
      event: 'INSERT',
      schema: 'public',
      table: 'notifications',
      filter: `user_id=eq.${user.id}`
    }, () => {
      fetchNotifications();
      toast.info('New notification received!');
    }).subscribe();
    const savedArtistsChannel = supabase.channel(`client-saved-artists-${user.id}`).on('postgres_changes', {
      event: '*',
      schema: 'public',
      table: 'saved_artists',
      filter: `client_id=eq.${user.id}`
    }, () => {
      fetchSavedArtistsCount();
    }).subscribe();
    return () => {
      supabase.removeChannel(notificationsChannel);
      supabase.removeChannel(savedArtistsChannel);
    };
  }, [user?.id, fetchProjects, fetchNotifications, fetchSavedArtistsCount]);
  const handleUnassignArtist = async (projectId: string) => {
    const key = `unassign-${projectId}`;
    if (buttonLoading[key]) return;
    setButtonLoading(prev => ({ ...prev, [key]: true }));
    try {
      const { error } = await supabase
        .from('projects')
        .update({ 
          artist_id: null,
          status: 'pending',
          is_locked: false
        })
        .eq('id', projectId);

      if (error) throw error;
      
      toast.success('Artist unassigned successfully');
      broadcastRefresh('projects');
      fetchProjects();
    } catch (err: any) {
      const msg = err?.code === 'PGRST301' ? 'Permission denied. You can only edit your own projects.'
        : err?.code === '23505' ? 'Duplicate entry — this artist is already assigned.'
        : err?.message || 'Failed to unassign artist';
      toast.error(msg);
    } finally {
      setButtonLoading(prev => ({ ...prev, [key]: false }));
    }
  };

  const markAsRead = async (id: string) => {
    try {
      await supabase.from('notifications').update({
        is_read: true
      }).eq('id', id);
      fetchNotifications();
    } catch (err) {
      console.error('Error marking notification as read:', err);
    }
  };

  const handleNotificationClick = (notification: any) => {
    if (notification.type === 'message' || notification.type === 'project') {
      if (notification.metadata?.projectId) {
        setProjectModalInitialTab(notification.type === 'message' ? 'communication' : 'workflow');
        setSelectedProjectId(notification.metadata.projectId);
        setProjectModalOpen(true);
      } else {
        setSelectedTab('messages');
      }
    }
    markAsRead(notification.id);
  };

  const handleConfirmProject = async (projectId: string, artistId: string) => {
    const key = `confirm-${projectId}`;
    if (buttonLoading[key]) return;
    setButtonLoading(prev => ({ ...prev, [key]: true }));
    try {
      const { error: updateError } = await supabase
        .from('projects')
        .update({ is_locked: true })
        .eq('id', projectId);

      if (updateError) {
        if (updateError.code === 'PGRST301') throw new Error('Permission denied — you can only confirm your own projects.');
        throw updateError;
      }

      const { error: notifyError } = await supabase.from('notifications').insert({
        user_id: artistId,
        title: 'New Project Request',
        message: 'You have received a new project request.',
        type: 'project',
        metadata: { projectId }
      });

      if (notifyError) throw notifyError;
      
      toast.success('Project sent to artist for approval');
      broadcastRefresh('projects');
      fetchProjects();
    } catch (err: any) {
      toast.error(err.message || 'Failed to confirm project');
    } finally {
      setButtonLoading(prev => ({ ...prev, [key]: false }));
    }
  };

  const handleArtistSelected = async (artistId: string) => {
    if (!assigningProjectId) return;
    const key = `assign-${assigningProjectId}`;
    if (buttonLoading[key]) return;
    setButtonLoading(prev => ({ ...prev, [key]: true }));
    try {
      const { error } = await supabase
        .from('projects')
        .update({ 
          artist_id: artistId,
          status: 'pending',
          is_locked: false
        })
        .eq('id', assigningProjectId);

      if (error) throw error;
      
      toast.success('Artist assigned successfully. Click confirm to send project.');
      setArtistSelectionOpen(false);
      setAssigningProjectId(null);
      broadcastRefresh('projects');
      fetchProjects();
    } catch (err: any) {
      toast.error(err.message || 'Failed to assign artist');
    } finally {
      setButtonLoading(prev => ({ ...prev, [key]: false }));
    }
  };

  const handleDeleteProject = async (projectId: string) => {
    const key = `delete-${projectId}`;
    if (buttonLoading[key]) return;
    setButtonLoading(prev => ({ ...prev, [key]: true }));
    try {
      const { data, error } = await supabase
        .from('projects')
        .delete()
        .eq('id', projectId)
        .select();

      if (error) {
        throw error;
      }
      
      if (!data || data.length === 0) {
        console.warn('Delete warning: No rows were deleted. Check RLS or Project ID.');
      }
      
      toast.success('Project deleted successfully');
      broadcastRefresh('projects');
      fetchProjects();
    } catch (err: any) {
      console.error('Delete project error:', err);
      toast.error(err.message || 'Failed to delete project', {
        description: "Please ensure all associated milestones and files are not locked."
      });
    } finally {
      setButtonLoading(prev => ({ ...prev, [key]: false }));
      setIsDeletingProject(null);
    }
  };

  const handleTabChange = (newTab: string) => {
    setSelectedTab(newTab);
    setSearchParams({ tab: newTab });
    setVisitedTabs(prev => new Set(prev).add(newTab));
  };

  const activeProjects = projects.filter(p => ["In Progress", "Review", "Pending Artist", "Pending Confirm", "Draft"].includes(p.status));
  const completedProjects = projects.filter(p => p.status === "Completed");
  const rejectedProjects = projects.filter(p => p.status === "Rejected");
  // Real profile name — fallback chain: full_name → email prefix → 'there'
  const userName = profile?.full_name?.split(' ')[0] || user?.email?.split('@')[0] || 'there';
  // Filtered projects for the search box in projects tab
  const searchedActiveProjects = projectSearch
    ? activeProjects.filter(p =>
        p.title.toLowerCase().includes(projectSearch.toLowerCase()) ||
        p.artist.toLowerCase().includes(projectSearch.toLowerCase())
      )
    : activeProjects;
  const searchedCompletedProjects = projectSearch
    ? completedProjects.filter(p =>
        p.title.toLowerCase().includes(projectSearch.toLowerCase()) ||
        p.artist.toLowerCase().includes(projectSearch.toLowerCase())
      )
    : completedProjects;

  // One flat, searched list for the Projects tab, ordered so the things that
  // still need something from you come first.
  const matchesProjectSearch = (p: typeof projects[number]) =>
    !projectSearch ||
    p.title.toLowerCase().includes(projectSearch.toLowerCase()) ||
    p.artist.toLowerCase().includes(projectSearch.toLowerCase());
  // `all` is built from `projects` itself, not by concatenating the three
  // buckets. The buckets match on display status, so a project whose status
  // is not in one of those lists vanished from every chip INCLUDING All —
  // the count and the list disagreed and the row was unreachable. Known
  // statuses keep their order (things still needing you first); anything
  // unrecognised is appended rather than silently dropped.
  const categorizedProjects = new Set([...activeProjects, ...completedProjects, ...rejectedProjects]);
  const projectsByFilter = {
    all: [
      ...activeProjects,
      ...completedProjects,
      ...rejectedProjects,
      ...projects.filter(p => !categorizedProjects.has(p)),
    ],
    active: activeProjects,
    completed: completedProjects,
    rejected: rejectedProjects,
  } as const;
  const projectFilterOptions = (
    [
      { value: 'all', label: 'All', count: projectsByFilter.all.length },
      { value: 'active', label: 'In progress', count: activeProjects.length },
      { value: 'completed', label: 'Completed', count: completedProjects.length },
      { value: 'rejected', label: 'Rejected', count: rejectedProjects.length },
    ] as const
  ).filter((o) => o.value === 'all' || o.count > 0);
  // A chip disappears once its bucket empties, but the selection kept
  // pointing at the chip that is no longer rendered: the list went blank
  // with nothing highlighted, which reads as a filter that stopped working.
  // Fall back to All whenever the selected chip is gone.
  const effectiveProjectFilter = projectFilterOptions.some(o => o.value === projectFilter)
    ? projectFilter
    : 'all';
  const hasActiveProjectFilters = effectiveProjectFilter !== 'all' || projectSearch.trim() !== '';
  const visibleProjects = projectsByFilter[effectiveProjectFilter].filter(matchesProjectSearch);

  if (loading || profileLoading) {
    return (
      <div className="flex min-h-screen flex-col bg-background">
        <Navbar />
        <div className="flex flex-1 items-center justify-center">
          <LogoLoader text="Loading your dashboard…" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-screen bg-background">
      <Navbar />

      <div className="w-full max-w-[1400px] mx-auto px-3 sm:px-4 lg:px-6 xl:px-8 pb-[calc(7rem+var(--safe-bottom))] sm:pb-12 pt-[calc(4.75rem+var(--safe-top))] sm:pt-[calc(5.25rem+var(--safe-top))] lg:pt-[calc(5.5rem+var(--safe-top))]">
        {/* Dashboard Header */}
        {selectedTab === 'overview' && (
          <div className="pt-4 sm:pt-6 mb-5 sm:mb-6 animate-fade-in">
            <PageHeader
              title="Client dashboard"
              size="md"
              description={
                <>
                  Hi <span className="font-semibold text-foreground">{userName}</span>, manage your projects and discover artists.
                </>
              }
              actions={
                /* Desktop only. On a phone this is the first thing under the
                   greeting and above the numbers you opened the dashboard to
                   read — a solid primary block shouting before you have seen
                   anything. On mobile it moves down to the Active projects
                   heading, next to the list it adds to. */
                <Button
                  className="hidden h-11 rounded-xl sm:inline-flex"
                  onClick={() => setCreateProjectOpen(true)}
                >
                  <PlusCircle className="mr-2 h-4 w-4" />
                  New project
                </Button>
              }
            />
          </div>
        )}

        {/* Dashboard Navigation */}
        <Tabs value={selectedTab} className="mb-4 sm:mb-6 lg:mb-8" onValueChange={handleTabChange}>
          {/* The bleed has to match the page gutter at EVERY breakpoint. With a
              flat -mx-3 against an sm:px-4 lg:px-6 xl:px-8 container, the glass
              stopped short of the page edge and a strip of the content
              scrolling underneath stayed visible down both sides of it. */}
          <div className="sticky top-[calc(4rem+var(--safe-top,0px))] sm:top-[calc(4rem+var(--safe-top,0px))] z-30 -mx-3 px-3 sm:-mx-4 sm:px-4 lg:-mx-6 lg:px-6 xl:-mx-8 xl:px-8 mb-6 hidden liquid-glass py-2 sm:block">
            <DashboardTabBar tabs={clientDashboardTabs} />
          </div>


          {/* Overview Tab Content */}
          <TabsContent value="overview" className="space-y-4 sm:space-y-6 lg:space-y-8 outline-none focus-visible:ring-0" forceMount>
            <div className={cn(selectedTab !== 'overview' && "hidden")}>
              {visitedTabs.has('overview') && (
                <TabErrorBoundary tabLabel="Overview">
                <div className="space-y-4 sm:space-y-6 lg:space-y-8">
                  <DashboardAttentionRequired 
                    role="client" 
                    profile={profile} 
                    onAction={handleTabChange} 
                  />

                  {/* "New project" above is this screen's one primary action, so
                      the banner's CTA stays quiet — two filled accents compete
                      and neither wins (Von Restorff). */}
                  <ProfileCompletionBanner ctaVariant="outline" />
            {/* Stats row */}
            <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-3 sm:gap-4">
              <StatTile
                label="Active"
                value={activeProjects.length}
                hint="Projects in progress"
                icon={Clock}
                tone="info"
                onClick={() => handleTabChange('projects')}
                actionLabel="View active projects"
              />
              <StatTile
                label="Done"
                value={completedProjects.length}
                hint="Completed projects"
                icon={CheckCircle}
                tone="success"
                onClick={() => handleTabChange('projects')}
                actionLabel="View completed projects"
              />
              <StatTile
                label="Saved"
                value={savedArtistsCount}
                hint="Artists you follow"
                icon={Users}
                tone="primary"
                onClick={() => handleTabChange('artists')}
                actionLabel="View saved artists"
              />
            </div>


            {/* Main Content Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8">
              {/* Active Projects Section - Larger.
                  space-y-3 below the heading against the grid's 24/32px above
                  it keeps the ≥2× heading rule. */}
              <div className="space-y-3 lg:col-span-2">
                <SectionHeading
                  title="Active projects"
                  icon={LayoutDashboard}
                  meta={activeProjects.length || undefined}
                  actions={
                    <>
                      {/* The mobile home for "New project": attached to the
                          list it adds to, not floating over the greeting. */}
                      <Button
                        size="sm"
                        className="h-9 rounded-lg sm:hidden"
                        onClick={() => setCreateProjectOpen(true)}
                      >
                        <PlusCircle className="mr-1.5 h-4 w-4" />
                        New project
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-9 rounded-lg text-primary hover:bg-primary/10"
                        onClick={() => handleTabChange('projects')}
                      >
                        View all <ChevronRight className="ml-1 h-4 w-4" />
                      </Button>
                    </>
                  }
                />


                <div className="grid grid-cols-1 gap-3">
                  {activeProjects.length === 0 ? (
                    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-muted/20 px-6 py-12">
                      <div className="mb-4 grid h-12 w-12 place-items-center rounded-xl bg-muted">
                        <FileText className="h-5 w-5 text-muted-foreground" />
                      </div>
                      <h3 className="mb-1 text-base font-semibold leading-tight tracking-tight text-foreground">No active projects yet</h3>
                      <p className="mb-5 max-w-xs text-center text-sm text-muted-foreground">
                        Create a project and we'll help you match with the right artist.
                      </p>
                      <Button variant="outline" onClick={() => setCreateProjectOpen(true)} className="h-11 gap-2 rounded-xl">
                        <PlusCircle className="h-4 w-4" />
                        Create project
                      </Button>
                    </div>
                  ) : (
                    activeProjects.slice(0, 3).map((project) => (
                      <div
                        key={project.id}
                        className="group rounded-2xl border border-border/60 bg-card p-4 shadow-token-xs transition-[box-shadow,background-color,border-color,color,fill,stroke] duration-300 ease-apple hover:border-primary/40 hover:shadow-token-sm sm:p-5"
                      >
                        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                          <div className="min-w-0 flex-1">
                            <div className="mb-2 flex flex-wrap items-center gap-2">
                              <StatusPill tone={statusTone(project.status)}>{project.status}</StatusPill>
                              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                                <Clock className="h-3 w-3" /> Due {project.dueDate}
                              </span>
                            </div>
                            <h3 className="mb-1.5 truncate text-base font-semibold tracking-tight transition-colors group-hover:text-primary">
                              {project.title}
                            </h3>
                            <div className="mb-4 flex items-center gap-2">
                              <img
                                loading="lazy"
                                decoding="async"
                                src={project.artistAvatar}
                                alt={project.artist}
                                className="h-5 w-5 rounded-full object-cover"
                              />
                              <span className="text-sm text-muted-foreground">
                                <span className="font-medium text-foreground">{project.artist}</span>
                              </span>
                            </div>

                            <div className="space-y-1.5">
                              <div className="flex items-baseline justify-between text-xs">
                                <span className="text-muted-foreground">Progress</span>
                                <span className="font-medium tabular-nums text-foreground">{project.progress}%</span>
                              </div>
                              <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                                <div
                                  className="h-full rounded-full bg-primary transition-[width] duration-300 ease-apple"
                                  style={{ width: `${project.progress}%` }}
                                />
                              </div>
                            </div>
                          </div>
                          <div className="flex shrink-0 gap-2 self-end sm:self-center">
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-10 rounded-xl px-4"
                              onClick={() => {
                                setSelectedProjectId(project.id);
                                setProjectModalOpen(true);
                              }}
                            >
                              View details
                            </Button>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>

              </div>

              {/* Sidebar: Recommendations & Notifications */}
              <div className="space-y-6 lg:space-y-8">
                {/* Recommended Section */}
                <div className="space-y-3">
                  <SectionHeading
                    title="Artists for you"
                    icon={Star}
                    actions={
                      <Link
                        to="/explore"
                        className="flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                      >
                        Explore <ChevronRight className="h-3 w-3" />
                      </Link>
                    }
                  />

                  <div className="grid grid-cols-1 gap-2">
                    {recommendedArtists.slice(0, 3).map((artist) => (
                      <Link
                        key={artist.id}
                        to={`/artist/${artist.id}`}
                        className="group rounded-xl border border-border/60 bg-card p-3 transition-[transform,box-shadow,background-color,border-color,color,fill,stroke] duration-300 ease-apple hover:border-primary/40 hover:shadow-token-xs active:scale-[0.99]"
                      >
                        <div className="flex items-center gap-3">
                          <img
                            loading="lazy"
                            decoding="async"
                            src={artist.profileImage}
                            alt={artist.name}
                            className="h-11 w-11 shrink-0 rounded-xl object-cover"
                          />
                          <div className="min-w-0 flex-1">
                            <h3 className="truncate text-sm font-semibold transition-colors group-hover:text-primary">
                              {artist.name}
                            </h3>
                            <p className="truncate text-xs text-muted-foreground">{artist.profession}</p>
                          </div>
                          <span className="flex shrink-0 items-center gap-1 text-xs font-medium text-muted-foreground">
                            <Star className="h-3 w-3 fill-warning text-warning" /> {artist.rating}
                          </span>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>

                {/* Notifications Section */}
                <div className="space-y-3">
                  <SectionHeading
                    title="Activity"
                    icon={Bell}
                    actions={
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-9 rounded-lg text-xs text-muted-foreground"
                        onClick={() => handleTabChange('account')}
                      >
                        Manage
                      </Button>
                    }
                  />

                  <div className="overflow-hidden rounded-2xl border border-border/60 bg-card">
                    <div className="divide-y divide-border/50">
                      {notifications.length === 0 ? (
                        <div className="flex flex-col items-center gap-2 p-8 text-center text-sm text-muted-foreground">
                          <Bell className="h-5 w-5 opacity-40" />
                          <p>No new updates</p>
                        </div>
                      ) : (
                        notifications.slice(0, 4).map((notification) => (
                          <button
                            key={notification.id}
                            type="button"
                            onClick={() => handleNotificationClick(notification)}
                            className={cn(
                              "flex w-full items-start gap-3 p-4 text-left transition-colors hover:bg-muted/40",
                              !notification.read && "bg-primary/[0.04]"
                            )}
                          >
                            <span
                              className={cn(
                                "mt-1.5 h-2 w-2 shrink-0 rounded-full",
                                notification.read ? "bg-transparent" : "bg-primary"
                              )}
                            />
                            <div className="min-w-0 flex-1">
                              <p className="line-clamp-2 text-xs leading-relaxed text-foreground">{notification.content}</p>
                              <p className="mt-1 flex items-center gap-1 text-caption2 text-muted-foreground">
                                <Clock className="h-3 w-3" /> {notification.time}
                              </p>
                            </div>
                          </button>
                        ))
                      )}
                  </div>
                </div>
              </div>

            </div>
                </div>
              </div>
                </TabErrorBoundary>
              )}
          </div>
        </TabsContent>


          {/* Projects Tab */}
          <TabsContent value="projects" className="space-y-4 sm:space-y-6 lg:space-y-8 outline-none focus-visible:ring-0" forceMount>
            <div className={cn(selectedTab !== 'projects' && "hidden")}>
              {visitedTabs.has('projects') && (
                <TabErrorBoundary tabLabel="Projects">
                <>
                  {/* Header */}
                  <div className="mb-4">
                    <h2 className="text-title2 font-bold tracking-tight text-foreground">All projects</h2>
                    <p className="mt-0.5 text-subhead text-muted-foreground">Browse and manage all your projects</p>
                  </div>

                  {/* Search + filter */}
                  <div className="mb-3 flex items-center gap-2">
                    <div className="relative flex-1">
                      <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                      <input
                        type="search"
                        placeholder="Search projects…"
                        aria-label="Search projects"
                        value={projectSearch}
                        onChange={e => setProjectSearch(e.target.value)}
                        className="liquid-glass h-12 w-full rounded-full pl-11 pr-4 text-subhead placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      />
                    </div>
                    {/* This clears filters; it does not open a filter panel.
                        It used to look identical whether or not there was
                        anything to clear, so pressing it with no filter set
                        did nothing visible and read as a dead control. It is
                        now disabled until there is something to undo, and
                        carries a dot while a filter is applied. */}
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Clear project filters"
                      title="Clear project filters"
                      disabled={!hasActiveProjectFilters}
                      onClick={() => { setProjectFilter('all'); setProjectSearch(''); }}
                      className="liquid-glass relative h-12 w-12 shrink-0 rounded-2xl text-foreground disabled:opacity-40"
                    >
                      <SlidersHorizontal className="h-5 w-5" aria-hidden="true" />
                      {hasActiveProjectFilters && (
                        <span
                          aria-hidden="true"
                          className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-primary"
                        />
                      )}
                    </Button>
                  </div>

                  {/* Status chips. Counts live on the chip so you can see what
                      a filter will give you before you commit to it. */}
                  <div role="tablist" aria-label="Filter projects by status" className="-mx-1 mb-4 flex gap-2 overflow-x-auto px-1 pb-1 scrollbar-hide">
                    {projectFilterOptions.map(opt => {
                      const active = opt.value === effectiveProjectFilter;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => setProjectFilter(opt.value)}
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

                  {/* Full width, above the list: on this tab creating a project
                      IS the primary action, which is not true on Overview. */}
                  <Button size="lg" className="mb-5 w-full rounded-2xl text-base" onClick={() => setCreateProjectOpen(true)}>
                    <PlusCircle className="mr-2 h-5 w-5" aria-hidden="true" />
                    New project
                  </Button>

                  {visibleProjects.length === 0 ? (
                    <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-border/60 bg-muted/20 px-6 py-14 text-center">
                      <div className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-muted">
                        <FileText className="h-6 w-6 text-muted-foreground/60" aria-hidden="true" />
                      </div>
                      <h3 className="text-headline text-foreground">
                        {projectSearch ? `No projects match “${projectSearch}”` : 'Nothing here yet'}
                      </h3>
                      <p className="mx-auto mt-1.5 max-w-[38ch] text-subhead leading-relaxed text-muted-foreground">
                        {projectSearch ? 'Clear the search to see everything again.' : 'Start a project and it will show up in this list.'}
                      </p>
                      {projectSearch ? (
                        <Button variant="outline" rounded="full" className="mt-5" onClick={() => setProjectSearch('')}>
                          Clear search
                        </Button>
                      ) : (
                        <Button rounded="full" className="mt-5" onClick={() => setCreateProjectOpen(true)}>
                          <PlusCircle className="mr-2 h-4 w-4" aria-hidden="true" /> New project
                        </Button>
                      )}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                      {visibleProjects.slice(0, visibleActive).map(project => {
                        const isDone = project.status === 'Completed';
                        return (
                          <article key={project.id} className="liquid-glass rounded-3xl p-4">
                            {/* Status + when, then who and what, then where it
                                has got to — the order you read it in. */}
                            <div className="flex items-center gap-2">
                              <StatusPill tone={statusTone(project.status)} className="shrink-0">{project.status}</StatusPill>
                              <span className="flex min-w-0 items-center gap-1.5 text-footnote text-muted-foreground">
                                <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                <span className="truncate">
                                  {/* "Due No deadline" was the literal output
                                      when a project had no date set. */}
                                  {isDone
                                    ? `Completed ${project.completedDate}`
                                    : (!project.dueDate || /^no /i.test(project.dueDate) ? 'No deadline' : `Due ${project.dueDate}`)}
                                </span>
                              </span>
                            </div>

                            <div className="mt-3 flex items-center gap-3">
                              <img
                                loading="lazy"
                                decoding="async"
                                src={imageOrDefault(project.artistAvatar, 'avatar')}
                                onError={onImageError('avatar')}
                                alt=""
                                className="h-11 w-11 shrink-0 rounded-full object-cover"
                              />
                              <div className="min-w-0 flex-1">
                                <h3 className="truncate text-headline text-foreground">{project.title}</h3>
                                <Link to={`/artist/${project.artistId}`} className="truncate text-subhead text-muted-foreground transition-colors hover:text-primary">
                                  {project.artist}
                                </Link>
                              </div>
                              {isDone && (
                                <span className="flex shrink-0 items-center gap-0.5" aria-label={project.rating ? `Rated ${project.rating} out of 5` : 'Not rated'}>
                                  {project.rating ? [...Array(project.rating)].map((_, i) => (
                                    <Star key={i} className="h-4 w-4 fill-pro-from text-pro-from" aria-hidden="true" />
                                  )) : <span className="text-footnote text-muted-foreground">No rating</span>}
                                </span>
                              )}
                            </div>

                            {!isDone && (
                              <div className="mt-4">
                                <div className="mb-1.5 flex items-center justify-between">
                                  <span className="text-subhead font-medium text-muted-foreground">Progress</span>
                                  <span className="text-subhead font-semibold tabular-nums text-foreground">{project.progress}%</span>
                                </div>
                                <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                                  <div
                                    className="h-full rounded-full bg-primary transition-[width] duration-300 ease-apple"
                                    style={{ width: `${project.progress}%` }}
                                  />
                                </div>
                              </div>
                            )}

                            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border/40 pt-3">
                              {project.budget > 0 ? (
                                <span className="text-subhead font-semibold tabular-nums text-success-text">
                                  {format(project.budget, 'USD', project.exchangeRate)}
                                </span>
                              ) : <span />}

                              <div className="flex flex-wrap items-center gap-2">
                                {project.status === 'Draft' && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    rounded="full"
                                    aria-label="Delete draft project"
                                    className="text-destructive hover:bg-destructive/10"
                                    disabled={!!buttonLoading[`delete-${project.id}`]}
                                    onClick={() => setIsDeletingProject(project.id)}
                                  >
                                    {buttonLoading[`delete-${project.id}`]
                                      ? <span className="h-3 w-3 animate-spin rounded-full border-2 border-destructive border-t-transparent" />
                                      : <Trash2 className="h-4 w-4" aria-hidden="true" />}
                                  </Button>
                                )}

                                {(project.status === 'Draft' || project.status === 'Pending Confirm') && (
                                  <>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      rounded="full"
                                      className="border-primary text-primary hover:bg-primary/10"
                                      disabled={!!buttonLoading[`assign-${project.id}`]}
                                      onClick={() => { setAssigningProjectId(project.id); setArtistSelectionOpen(true); }}
                                    >
                                      {buttonLoading[`assign-${project.id}`]
                                        ? <span className="h-3 w-3 animate-spin rounded-full border-2 border-primary border-t-transparent" />
                                        : (project.status === 'Draft' ? 'Assign artist' : 'Change artist')}
                                    </Button>

                                    {project.status === 'Pending Confirm' && (
                                      <>
                                        <Button
                                          size="sm"
                                          variant="outline"
                                          rounded="full"
                                          className="text-destructive hover:bg-destructive/10"
                                          disabled={!!buttonLoading[`unassign-${project.id}`]}
                                          onClick={() => handleUnassignArtist(project.id)}
                                        >
                                          {buttonLoading[`unassign-${project.id}`]
                                            ? <span className="h-3 w-3 animate-spin rounded-full border-2 border-destructive border-t-transparent" />
                                            : 'Remove artist'}
                                        </Button>
                                        <Button
                                          size="sm"
                                          rounded="full"
                                          disabled={!!buttonLoading[`confirm-${project.id}`]}
                                          onClick={() => handleConfirmProject(project.id, project.artistId)}
                                        >
                                          {buttonLoading[`confirm-${project.id}`]
                                            ? <span className="h-3 w-3 animate-spin rounded-full border-2 border-white border-t-transparent" />
                                            : 'Send to artist'}
                                        </Button>
                                      </>
                                    )}
                                  </>
                                )}

                                <Button
                                  size="sm"
                                  variant="outline"
                                  rounded="full"
                                  onClick={() => { setSelectedProjectId(project.id); setProjectModalOpen(true); }}
                                >
                                  View details <ArrowRight className="ml-1.5 h-4 w-4" aria-hidden="true" />
                                </Button>
                              </div>
                            </div>
                          </article>
                        );
                      })}

                      {visibleActive < visibleProjects.length && (
                        <div className="flex justify-center pt-1 lg:col-span-2">
                          <Button
                            variant="outline"
                            rounded="full"
                            onClick={() => setVisibleActive(v => v + PROJECTS_PER_PAGE)}
                          >
                            Show {Math.min(PROJECTS_PER_PAGE, visibleProjects.length - visibleActive)} more of {visibleProjects.length - visibleActive}
                          </Button>
                        </div>
                      )}
                    </div>
                  )}
                </>
                </TabErrorBoundary>
              )}
        </div>
      </TabsContent>

          {/* My Works (Collection) Tab */}
          <TabsContent value="collection" className="outline-none focus-visible:ring-0" forceMount>
            <div className={cn(selectedTab !== 'collection' && "hidden")}>
              {visitedTabs.has('collection') && (
                <TabErrorBoundary tabLabel="My Works">
                <Tabs defaultValue="purchased" className="w-full">
                  {/* Same as the Account sub-tabs: parked below the dashboard
                      tab bar so the two never stack. */}
                  <TabsList className="sticky top-[calc(4rem+var(--safe-top,0px))] z-20 sm:top-[calc(4rem+var(--safe-top,0px)+4.25rem)] mb-4 inline-flex h-auto w-auto rounded-xl bg-muted/50 p-1">
                    <TabsTrigger value="purchased" className="min-h-[44px] rounded-lg px-4 text-sm">Purchased</TabsTrigger>
                    <TabsTrigger value="saved" className="min-h-[44px] rounded-lg px-4 text-sm">Wishlist</TabsTrigger>
                  </TabsList>
                  <TabsContent value="purchased" className="mt-0">
                    <PurchasedArtworks />
                  </TabsContent>
                  <TabsContent value="saved" className="mt-0">
                    <SavedArtworks />
                  </TabsContent>
                </Tabs>
                </TabErrorBoundary>
              )}
            </div>
          </TabsContent>

          {/* Messages Tab */}
          <TabsContent value="messages" className="outline-none focus-visible:ring-0" forceMount>
            <div className={cn(selectedTab !== 'messages' && "hidden")}>
              {visitedTabs.has('messages') && <TabErrorBoundary tabLabel="Messages"><MessagingModule onChatActiveChange={setIsChatActive} /></TabErrorBoundary>}
            </div>
          </TabsContent>

          {/* Artists Tab */}
          <TabsContent value="artists" className="outline-none focus-visible:ring-0" forceMount>
            <div className={cn(selectedTab !== 'artists' && "hidden")}>
              {visitedTabs.has('artists') && (
                <TabErrorBoundary tabLabel="Artists">
                  <SavedArtists
                    // The dashboard owns the notification feed and knows where
                    // each item goes, so the Artists tab borrows both rather
                    // than opening a second subscription of its own.
                    activity={notifications.map((n: any) => ({
                      id: n.id,
                      content: n.content,
                      time: n.time,
                      read: n.read,
                      kind: n.type === 'project' ? 'project' : 'update',
                    }))}
                    onActivityClick={handleNotificationClick}
                  />
                </TabErrorBoundary>
              )}
            </div>
          </TabsContent>
          
          {/* Account Tab - Consolidated */}
          <TabsContent value="account" className="outline-none focus-visible:ring-0" forceMount>
            <div className={cn(selectedTab !== 'account' && "hidden")}>
              {visitedTabs.has('account') && (
                <TabErrorBoundary tabLabel="Account">
                <Tabs defaultValue="profile" className="w-full">
                  {/* Sticky, parked just below the dashboard's own tab bar so
                      the two never stack on top of each other. */}
                  <div className="sticky top-[calc(4rem+var(--safe-top,0px))] z-20 sm:top-[calc(4rem+var(--safe-top,0px)+4.25rem)] -mx-3 mb-6 flex overflow-x-auto bg-background/95 px-3 pb-2 pt-1 backdrop-blur-xl scrollbar-hide sm:-mx-4 sm:px-4 lg:-mx-6 lg:px-6 xl:-mx-8 xl:px-8">
                    <TabsList className="flex h-auto overflow-x-auto rounded-xl bg-muted/30 p-1 sm:grid sm:grid-cols-4">
                      <TabsTrigger value="profile" className="min-h-[44px] shrink-0 rounded-lg px-4 text-sm">Profile</TabsTrigger>
                      <TabsTrigger value="payments" className="min-h-[44px] shrink-0 rounded-lg px-4 text-sm">Payments</TabsTrigger>
                      <TabsTrigger value="ratings" className="min-h-[44px] shrink-0 rounded-lg px-4 text-sm">Ratings</TabsTrigger>
                      <TabsTrigger value="settings" className="min-h-[44px] shrink-0 rounded-lg px-4 text-sm">Settings</TabsTrigger>
                    </TabsList>
                  </div>
                  
                  <TabsContent value="profile" className="mt-0">
                    <ClientProfile />
                  </TabsContent>
                  
                  <TabsContent value="payments" className="mt-0">
                    <ClientPayments />
                  </TabsContent>
                  
                  <TabsContent value="ratings" className="mt-0">
                    <ProjectRating />
                  </TabsContent>


                  
                  <TabsContent value="settings" className="mt-0">
                    <ClientSettings />
                  </TabsContent>
                </Tabs>
                </TabErrorBoundary>
              )}
            </div>
          </TabsContent>
        </Tabs>
      </div>
      
      <ProjectDetailModal 
        projectId={selectedProjectId} 
        open={projectModalOpen} 
        onOpenChange={(open) => {
          setProjectModalOpen(open);
          if (!open) setProjectModalInitialTab(undefined);
        }} 
        initialTab={projectModalInitialTab}
      />
      
      {/* Create Project Dialog */}
      <Dialog open={createProjectOpen} onOpenChange={setCreateProjectOpen}>
        <DialogContent className="max-w-none w-screen h-screen max-h-none overflow-hidden flex flex-col p-0 pt-[var(--safe-top)] pb-[var(--safe-bottom)] pl-[var(--safe-left)] pr-[var(--safe-right)] gap-0 border-none shadow-none bg-background backdrop-blur-2xl rounded-none">
          <DialogHeader className="px-5 sm:px-8 py-4 border-b bg-background/95 backdrop-blur-xl shrink-0">
            <DialogTitle className="text-lg leading-tight sm:text-xl">Create new project</DialogTitle>
            <DialogDescription className="text-xs sm:text-sm">Fill in the details to create a new project.</DialogDescription>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 pb-[calc(1rem+env(safe-area-inset-bottom))]">
            <CreateProjectForm 
              onSuccess={() => {
                setCreateProjectOpen(false);
                fetchProjects();
                toast.success("Project created successfully!");
              }}
              onCancel={() => setCreateProjectOpen(false)}
            />
          </div>
        </DialogContent>
      </Dialog>
      <ArtistSelectionModal 
        isOpen={artistSelectionOpen}
        onClose={() => {
          setArtistSelectionOpen(false);
          setAssigningProjectId(null);
        }}
        onSelectArtist={handleArtistSelected}
      />
      <AlertDialog open={!!isDeletingProject} onOpenChange={(open) => !open && setIsDeletingProject(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this draft project?</AlertDialogTitle>
            <AlertDialogDescription>
              The draft and everything attached to it are deleted permanently. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeletingProject ? !!buttonLoading[`delete-${isDeletingProject}`] : false}>Cancel</AlertDialogCancel>
            <AlertDialogAction 
              onClick={(e) => {
                e.preventDefault();
                if (isDeletingProject) handleDeleteProject(isDeletingProject);
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={isDeletingProject ? !!buttonLoading[`delete-${isDeletingProject}`] : false}
            >
              {isDeletingProject && buttonLoading[`delete-${isDeletingProject}`] ? "Deleting…" : "Delete project"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {!(selectedTab === 'messages' && isChatActive) && (
        <DashboardMobileNav 
          activeTab={selectedTab} 
          onTabChange={handleTabChange} 
          role="client"
          isLocked={profileIncomplete}
        />
      )}
    </div>
  );
};
export default ClientDashboard;
