import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { Star } from 'lucide-react';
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
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

interface ProjectReviewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
  artistId: string;
  projectName: string;
  onSuccess?: () => void;
}

export function ProjectReviewDialog({
  open,
  onOpenChange,
  projectId,
  artistId,
  projectName,
  onSuccess
}: ProjectReviewDialogProps) {
  const { user } = useAuth();
  // Nothing is preselected: the right rating depends entirely on the person,
  // and a preselected 5 would be accepted unseen and published as theirs.
  const [rating, setRating] = useState(0);
  const [reviewText, setReviewText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [hoveredRating, setHoveredRating] = useState(0);
  const [published, setPublished] = useState(false);

  const handleSubmit = async () => {
    if (!user) return;
    if (rating === 0) {
      toast.error('Pick a rating from 1 to 5 stars first');
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase
        .from('project_reviews')
        .insert({
          project_id: projectId,
          artist_id: artistId,
          client_id: user.id,
          rating,
          review_text: reviewText.trim()
        });

      if (error) throw error;

      setPublished(true);
      onSuccess?.();
    } catch (err: any) {
      console.error('Error submitting review:', err);
      toast.error(err.message || 'Failed to submit review');
    } finally {
      setSubmitting(false);
    }
  };

  if (published) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-md rounded-[2rem] p-8 border-none shadow-2xl">
          <DialogHeader className="text-center space-y-4">
            <div className="mx-auto w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mb-2">
              <Star className="w-8 h-8 text-primary fill-primary" />
            </div>
            <DialogTitle className="text-2xl font-black tracking-tight">Review published</DialogTitle>
            <DialogDescription className="text-base text-muted-foreground">
              Your {rating}-star review of “{projectName}” is now on the artist's profile. The project is complete and the final payment has been released.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button size="lg" className="w-full rounded-2xl font-bold" onClick={() => onOpenChange(false)}>
              Back to my projects
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md rounded-[2rem] p-8 border-none shadow-2xl animate-in zoom-in-95 duration-300">
        <DialogHeader className="text-center space-y-4">
          <div className="mx-auto w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mb-2">
            <Star className="w-8 h-8 text-primary fill-primary" />
          </div>
          <DialogTitle className="text-2xl font-black tracking-tight">Project complete</DialogTitle>
          <DialogDescription className="text-base text-muted-foreground">
            How was your experience working with the artist on <span className="font-bold text-foreground">"{projectName}"</span>?
          </DialogDescription>
        </DialogHeader>

        <div className="py-8 space-y-8">
          <div className="flex flex-col items-center gap-4">
            <Label id="project-review-rating-label" className="text-xs font-black uppercase tracking-widest text-muted-foreground/60">Your rating *</Label>
            <div className="flex gap-2" role="radiogroup" aria-labelledby="project-review-rating-label">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onMouseEnter={() => setHoveredRating(star)}
                  onMouseLeave={() => setHoveredRating(0)}
                  onClick={() => setRating(star)}
                  className={cn(
                    "p-1 rounded-md transition-all duration-300 hover:scale-125 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                    (hoveredRating || rating) >= star ? "text-amber-400" : "text-muted/20"
                  )}
                  aria-label={`${star} star${star === 1 ? '' : 's'}`}
                  aria-checked={rating === star}
                  role="radio"
                >
                  <Star className={cn("w-10 h-10", (hoveredRating || rating) >= star ? "fill-current" : "fill-none")} />
                </button>
              ))}
            </div>
            <p className="text-sm font-bold text-primary min-h-[20px]">
              {rating === 0 ? 'Pick a rating' : ['Poor', 'Fair', 'Good', 'Amazing', 'Outstanding'][rating - 1]}
            </p>
          </div>

          <div className="space-y-3">
            <Label htmlFor="project-review-text" className="text-xs font-black uppercase tracking-widest text-muted-foreground/60 ml-2">Tell us more (optional)</Label>
            <Textarea
              id="project-review-text"
              placeholder="The artist was very professional and delivered on time..."
              value={reviewText}
              onChange={(e) => setReviewText(e.target.value)}
              className="min-h-[120px] rounded-2xl bg-muted/30 border-muted/20 focus:ring-primary/20 text-base"
            />
          </div>
        </div>

        <DialogFooter>
          <Button
            onClick={handleSubmit}
            disabled={submitting || rating === 0}
            loading={submitting}
            loadingText="Publishing…"
            className="w-full h-14 rounded-2xl font-bold text-base shadow-xl shadow-primary/20 transition-[transform] active:scale-95"
          >
            Publish review
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
