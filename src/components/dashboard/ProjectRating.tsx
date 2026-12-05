import { useState, useEffect } from "react";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Star, MessageSquare, Loader2, ClipboardCheck, CheckCircle2 } from "lucide-react";
import { StarRating } from "@/components/ui/StarRating";
import { cn } from "@/lib/utils";
import { imageOrDefault, onImageError } from "@/lib/default-images";

const reviewSchema = z.object({
  rating: z.number().min(1).max(5),
  reviewText: z.string().max(1000).optional(),
});

interface Project {
  id: string;
  title: string;
  status: string | null;
  artist_id: string | null;
  client_id: string | null;
  created_at: string;
  artistName?: string;
  artistAvatar?: string;
}

interface Review {
  id: string;
  project_id: string;
  rating: number;
  review_text: string | null;
  created_at: string;
  project?: { title: string };
  artistName?: string;
  artistAvatar?: string;
}

const ProjectRating = () => {
  const { user } = useAuth();
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [completedProjects, setCompletedProjects] = useState<Project[]>([]);
  const [myReviews, setMyReviews] = useState<Review[]>([]);
  const [reviewedProjectIds, setReviewedProjectIds] = useState<Set<string>>(new Set());

  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [rating, setRating] = useState(0);
  
  const [review, setReview] = useState("");
  const [submitting, setSubmitting] = useState(false);
  /** Which half of the page you are on: projects to review, or ones you have. */
  const [view, setView] = useState<"give" | "mine">("give");

  const fetchData = async () => {
    if (!user?.id) return;
    setLoading(true);

    // Fetch completed projects for this client
    const { data: projects, error: projError } = await supabase
      .from("projects")
      .select("*")
      .eq("client_id", user.id)
      .eq("status", "completed")
      .order("created_at", { ascending: false });

    if (projError) {
      console.error("Error fetching projects:", projError);
    }

    // Fetch reviews by this client
    const { data: reviews, error: revError } = await supabase
      .from("project_reviews")
      .select("*")
      .eq("client_id", user.id)
      .order("created_at", { ascending: false });

    if (revError) {
      console.error("Error fetching reviews:", revError);
    }

    const reviewedIds = new Set((reviews || []).map((r) => r.project_id));
    setReviewedProjectIds(reviewedIds);

    // Enrich projects with artist info
    const enrichedProjects: Project[] = [];
    for (const proj of projects || []) {
      if (proj.artist_id) {
        const { data: artist } = await supabase
          .from("public_profiles")
          .select("full_name, avatar_url")
          .eq("id", proj.artist_id)
          .maybeSingle();

        enrichedProjects.push({
          ...proj,
          artistName: artist?.full_name || "Unknown Artist",
          artistAvatar: artist?.avatar_url || undefined,
        });
      } else {
        enrichedProjects.push(proj);
      }
    }

    // Enrich reviews with project/artist info
    const enrichedReviews: Review[] = [];
    for (const rev of reviews || []) {
      const project = enrichedProjects.find((p) => p.id === rev.project_id);
      enrichedReviews.push({
        ...rev,
        project: project ? { title: project.title } : undefined,
        artistName: project?.artistName,
        artistAvatar: project?.artistAvatar,
      });
    }

    setCompletedProjects(enrichedProjects);
    setMyReviews(enrichedReviews);
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, [user?.id]);

  // Real-time subscription for reviews updates
  useEffect(() => {
    if (!user?.id) return;

    const reviewsChannel = supabase
      .channel(`client-reviews-${user.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'project_reviews',
          filter: `client_id=eq.${user.id}`
        },
        () => {
          fetchData();
        }
      )
      .subscribe();

    const projectsChannel = supabase
      .channel(`client-projects-reviews-${user.id}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'projects',
          filter: `client_id=eq.${user.id}`
        },
        (payload) => {
          // Refetch when a project status changes to completed
          if ((payload.new as any)?.status === 'completed') {
            fetchData();
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(reviewsChannel);
      supabase.removeChannel(projectsChannel);
    };
  }, [user?.id]);

  const handleSubmitRating = async () => {
    if (!selectedProject || !user?.id) return;

    const validation = reviewSchema.safeParse({ rating, reviewText: review.trim() || undefined });
    if (!validation.success) {
      toast({ variant: "destructive", title: "Please select a rating (1-5)" });
      return;
    }

    setSubmitting(true);

    const { error } = await supabase.from("project_reviews").insert({
      project_id: selectedProject.id,
      artist_id: selectedProject.artist_id,
      client_id: user.id,
      rating,
      review_text: review.trim() || null,
    });

    if (error) {
      toast({ variant: "destructive", title: "Failed to submit review", description: error.message });
    } else {
      toast({ title: "Review submitted!" });
      setDialogOpen(false);
      setSelectedProject(null);
      setRating(0);
      
      setReview("");
      fetchData();
    }
    setSubmitting(false);
  };

  /**
   * The five stars used to be bare divs with an onClick: no keyboard path, no
   * accessible name and two raw greys. They now go through the shared
   * StarRating radiogroup, which carries the focus ring and the 44×44 targets.
   */
  const renderStars = (currentRating: number, interactive = false) =>
    interactive ? (
      <StarRating
        rating={rating}
        onRatingChange={setRating}
        label="Your rating of this project"
        starClassName="h-8 w-8"
      />
    ) : (
      <StarRating rating={currentRating} onRatingChange={() => {}} readOnly label="Rating" />
    );

  const unratedProjects = completedProjects.filter((p) => !reviewedProjectIds.has(p.id));

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <header>
        <h2 className="text-title2 font-bold tracking-tight text-foreground">Ratings &amp; reviews</h2>
        <p className="mt-0.5 text-subhead text-muted-foreground">Rate your hired artists and review completed projects.</p>
      </header>

      {/* Two halves of the same job, so one control switches between them
          rather than both lists stacking down one very long page. */}
      <div role="tablist" aria-label="Reviews view" className="liquid-glass grid grid-cols-2 gap-1 rounded-full p-1">
        {([
          { value: "give", label: "Give review", icon: Star, count: unratedProjects.length },
          { value: "mine", label: "My reviews", icon: MessageSquare, count: myReviews.length },
        ] as const).map((t) => {
          const active = view === t.value;
          const Icon = t.icon;
          return (
            <button
              key={t.value}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setView(t.value)}
              className={cn(
                "inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-3 text-subhead font-semibold transition-[background-color,color,box-shadow] duration-200 ease-apple",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
                active
                  ? "bg-brand-gradient text-primary-foreground shadow-token-brand"
                  : "text-foreground hover:text-primary",
              )}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{t.label}</span>
              {t.count > 0 && (
                <span className={cn("tabular-nums", active ? "text-primary-foreground/80" : "text-muted-foreground")}>
                  ({t.count})
                </span>
              )}
            </button>
          );
        })}
      </div>

      {view === "give" ? (
        <>
          {/* Why this page exists, said once, at the top. */}
          <div className="liquid-glass flex items-center gap-4 rounded-3xl p-4">
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary">
              <ClipboardCheck className="h-7 w-7" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h3 className="text-headline text-foreground">Review your projects</h3>
              <p className="mt-0.5 text-subhead leading-relaxed text-muted-foreground">
                Share your experience and help artists grow in the community.
              </p>
            </div>
          </div>

          <section className="space-y-3" aria-label="Pending reviews">
            <h3 className="text-title3 font-bold tracking-tight text-foreground">
              Pending reviews <span className="tabular-nums text-muted-foreground">({unratedProjects.length})</span>
            </h3>

            {unratedProjects.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-border/60 bg-muted/20 px-6 py-12 text-center">
                <div className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-muted">
                  <CheckCircle2 className="h-6 w-6 text-muted-foreground/60" aria-hidden="true" />
                </div>
                <h4 className="text-headline text-foreground">Nothing waiting on you</h4>
                <p className="mx-auto mt-1.5 max-w-[38ch] text-subhead leading-relaxed text-muted-foreground">
                  Finished projects show up here until you have rated them.
                </p>
              </div>
            ) : (
              <ul className="liquid-glass divide-y divide-border/40 overflow-hidden rounded-3xl">
                {unratedProjects.map((project) => (
                  <li key={project.id} className="flex flex-wrap items-center gap-3 p-4">
                    <img
                      src={imageOrDefault(project.artistAvatar, "avatar")}
                      onError={onImageError("avatar")}
                      alt=""
                      loading="lazy"
                      className="h-14 w-14 shrink-0 rounded-2xl object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <h4 className="truncate text-headline text-foreground">{project.title}</h4>
                      <p className="truncate text-subhead text-muted-foreground">
                        Artist: {project.artistName || "Unknown"}
                      </p>
                      <p className="mt-0.5 text-footnote text-muted-foreground">
                        Completed on {new Date(project.created_at).toLocaleDateString()}
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      rounded="full"
                      size="sm"
                      className="ml-auto border-primary text-primary hover:bg-primary/10"
                      onClick={() => {
                        setSelectedProject(project);
                        setDialogOpen(true);
                      }}
                    >
                      <Star className="mr-1.5 h-4 w-4" aria-hidden="true" />
                      Write review
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      ) : (
        <section className="space-y-3" aria-label="My reviews">
          <h3 className="text-title3 font-bold tracking-tight text-foreground">
            My reviews <span className="tabular-nums text-muted-foreground">({myReviews.length})</span>
          </h3>

          {myReviews.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-border/60 bg-muted/20 px-6 py-12 text-center">
              <div className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-muted">
                <MessageSquare className="h-6 w-6 text-muted-foreground/60" aria-hidden="true" />
              </div>
              <h4 className="text-headline text-foreground">You have not written any yet</h4>
              <p className="mx-auto mt-1.5 max-w-[38ch] text-subhead leading-relaxed text-muted-foreground">
                Rate a finished project and your review will appear here.
              </p>
              {unratedProjects.length > 0 && (
                <Button rounded="full" className="mt-5" onClick={() => setView("give")}>
                  Review a project
                </Button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
              {myReviews.map((rev) => (
                <article key={rev.id} className="liquid-glass rounded-3xl p-4">
                  <div className="flex items-start gap-3">
                    <img
                      src={imageOrDefault(rev.artistAvatar, "avatar")}
                      onError={onImageError("avatar")}
                      alt=""
                      loading="lazy"
                      className="h-14 w-14 shrink-0 rounded-2xl object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <h4 className="truncate text-headline text-foreground">{rev.project?.title || "Project"}</h4>
                      <p className="truncate text-subhead text-muted-foreground">
                        Artist: {rev.artistName || "Unknown"}
                      </p>
                      <p className="mt-0.5 text-footnote text-muted-foreground">
                        Reviewed on {new Date(rev.created_at).toLocaleDateString()}
                      </p>
                    </div>
                    {/* Score beside the stars: the stars carry the shape, the
                        number carries the exact value for anyone counting. */}
                    <span className="flex shrink-0 items-center gap-1.5">
                      <span className="flex">
                        {[1, 2, 3, 4, 5].map((i) => (
                          <Star
                            key={i}
                            className={cn(
                              "h-4 w-4",
                              i <= rev.rating ? "fill-pro-from text-pro-from" : "text-muted-foreground/30",
                            )}
                            aria-hidden="true"
                          />
                        ))}
                      </span>
                      <span className="text-subhead font-semibold tabular-nums text-foreground">
                        {rev.rating.toFixed(1)}
                      </span>
                      <span className="sr-only">out of 5</span>
                    </span>
                  </div>

                  {rev.review_text && (
                    <p className="mt-3 max-w-[68ch] text-subhead leading-relaxed text-foreground">
                      {rev.review_text}
                    </p>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {completedProjects.length === 0 && myReviews.length === 0 && (
        <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-border/60 bg-muted/20 px-6 py-14 text-center">
          <div className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-muted">
            <Star className="h-6 w-6 text-muted-foreground/60" aria-hidden="true" />
          </div>
          <h3 className="text-headline text-foreground">No completed projects yet</h3>
          <p className="mx-auto mt-1.5 max-w-[38ch] text-subhead leading-relaxed text-muted-foreground">
            When a project finishes, it lands here so you can rate the artist and leave a review.
          </p>
          <Button asChild variant="outline" rounded="full" className="mt-5">
            <Link to="/explore">Find an artist</Link>
          </Button>
        </div>
      )}
      {/* Rating Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rate your experience</DialogTitle>
            <DialogDescription>
              How was your experience working with {selectedProject?.artistName} on "{selectedProject?.title}"?
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="text-center">
              <p className="text-sm font-medium mb-2">Overall rating *</p>
              <div className="flex justify-center gap-1">{renderStars(rating, true)}</div>
              <p className="text-xs text-muted-foreground mt-1">
                {rating > 0 &&
                  (rating === 1
                    ? "Poor"
                    : rating === 2
                    ? "Fair"
                    : rating === 3
                    ? "Good"
                    : rating === 4
                    ? "Very Good"
                    : "Excellent")}
              </p>
            </div>

            <div>
              <label htmlFor="project-rating-review" className="text-sm font-medium">Write a review (optional)</label>
              <Textarea
                id="project-rating-review"
                value={review}
                onChange={(e) => setReview(e.target.value)}
                placeholder="Share your experience working with this artist..."
                className="mt-1"
                rows={3}
                maxLength={1000}
              />
              <p className="text-xs text-muted-foreground mt-1">{review.length}/1000 characters</p>
            </div>
          </div>

          <DialogFooter className="flex flex-col sm:flex-row gap-2">
            <Button 
              variant="outline" 
              onClick={() => setDialogOpen(false)} 
              disabled={submitting}
              className="h-[48px] w-full sm:w-auto font-bold"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSubmitRating}
              disabled={rating === 0 || submitting}
              loading={submitting}
              loadingText="Publishing…"
              className="h-[48px] w-full sm:w-auto bg-brand-gradient font-bold"
            >
              Publish review
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default ProjectRating;
