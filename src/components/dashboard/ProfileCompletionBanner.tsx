import { ChevronRight, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useProfileCompletion } from "@/hooks/useProfileCompletion";
import { useState, useEffect } from "react";
import ProfileCompletionWizard from "./ProfileCompletionWizard";

interface ProfileCompletionBannerProps {
  /**
   * Von Restorff: only one filled accent per view. A screen that already has
   * its own primary action (the client dashboard's "New project") passes
   * "outline" so the two don't compete.
   */
  ctaVariant?: "default" | "outline";
}

const ProfileCompletionBanner = ({ ctaVariant = "default" }: ProfileCompletionBannerProps) => {
  const { isComplete, completionPercentage, missingFields, loading } = useProfileCompletion();
  const [isWizardOpen, setIsWizardOpen] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);

  useEffect(() => {
    const dismissed = localStorage.getItem('artist_profile_banner_dismissed');
    if (dismissed === 'true') setIsDismissed(true);
  }, []);

  const dismissBanner = () => {
    setIsDismissed(true);
    localStorage.setItem('artist_profile_banner_dismissed', 'true');
  };

  // Hide while loading, when complete, or when user has dismissed the banner
  if (loading || isComplete || isDismissed) {
    return null;
  }


  return (
    <>
      <div className="relative mb-8 rounded-2xl border border-border/60 bg-card p-4 shadow-token-sm sm:p-6">
        <button
          type="button"
          onClick={dismissBanner}
          className="absolute right-2 top-2 grid h-11 w-11 place-items-center rounded-full text-muted-foreground transition-colors duration-200 ease-apple hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label="Dismiss profile reminder"
        >
          <X className="size-icon-md" />
        </button>

        <div className="relative flex flex-col gap-5 pr-10 md:flex-row md:items-center md:gap-6">
          <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
            <Sparkles className="size-icon-xl" />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-lg font-semibold leading-tight tracking-tight text-foreground sm:text-xl">
                Finish your profile
              </h3>
              <span className="rounded-full bg-success/10 px-2 py-0.5 text-caption2 font-medium leading-none tabular-nums text-success">
                {completionPercentage}% complete
              </span>
            </div>

            {/* Gap below the heading stays small — it belongs to this text. */}
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
              Complete profiles get found and hired more often. It takes about 5 minutes.
            </p>

            {missingFields.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-xs text-muted-foreground">Still missing</span>
                {missingFields.map((field) => (
                  <span
                    key={field}
                    className="rounded-md bg-muted px-2 py-0.5 text-caption2 font-medium leading-none text-muted-foreground"
                  >
                    {field}
                  </span>
                ))}
              </div>
            )}

            {/* Goal gradient: progress never reads zero once they've started. */}
            <div className="mt-4 h-1.5 w-full max-w-md overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary transition-[width] duration-300 ease-apple"
                style={{ width: `${Math.max(completionPercentage, 4)}%` }}
              />
            </div>
          </div>

          <Button
            variant={ctaVariant}
            onClick={() => setIsWizardOpen(true)}
            className="h-12 shrink-0 rounded-xl px-6"
          >
            Finish profile setup
            <ChevronRight className="ml-2 size-icon-md" />
          </Button>
        </div>
      </div>

      <ProfileCompletionWizard 
        isOpen={isWizardOpen} 
        onOpenChange={setIsWizardOpen} 
      />
    </>
  );
};

export default ProfileCompletionBanner;
