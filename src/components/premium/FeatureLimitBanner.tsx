import { Crown, Image, Wrench, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useFeatureGating } from "@/hooks/useFeatureGating";
import { useAuth } from "@/contexts/AuthContext";

interface FeatureLimitBannerProps {
  type?: "portfolio" | "service";
  onUpgrade?: () => void;
  title?: string;
  description?: string;
}

export function FeatureLimitBanner({ type, onUpgrade, title, description }: FeatureLimitBannerProps) {
  const { user } = useAuth();
  const { 
    portfolioCount, 
    portfolioLimit, 
    canUploadPortfolio,
    portfolioRemaining,
    serviceCount, 
    serviceLimit, 
    canAddService,
    servicesRemaining,
    isProArtist,
    loading 
  } = useFeatureGating(user?.id);

  if (loading || isProArtist) return null;

  const isPortfolio = type === "portfolio";
  const count = isPortfolio ? portfolioCount : (serviceCount || 0);
  const limit = isPortfolio ? portfolioLimit : (serviceLimit || 0);
  const remaining = isPortfolio ? portfolioRemaining : (servicesRemaining || 0);
  const canAdd = isPortfolio ? canUploadPortfolio : canAddService;
  const icon = isPortfolio ? <Image className="h-5 w-5" /> : <Wrench className="h-5 w-5" />;
  const label = isPortfolio ? "portfolio items" : "services";

  // If title/description provided, use them instead of progress tracking
  if (title || description) {
    return (
      <Card className="border border-pro-from/40 bg-pro-muted">
        <CardContent className="py-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 flex-1">
              <div className="p-2 rounded-lg bg-warning-muted text-warning-text">
                <Crown className="h-5 w-5" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-warning">{title || "Upgrade to Pro"}</p>
                <p className="text-xs text-warning/90">{description}</p>
              </div>
            </div>
            
            <Button
              size="sm"
              onClick={onUpgrade}
              className="bg-pro-gradient bg-pro-gradient-hover text-pro-foreground font-medium shrink-0"
            >
              <Crown className="h-4 w-4 mr-1" />
              Go Pro
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Don't show if plenty of room left
  if (remaining > 2) return null;

  const progressPercentage = (count / limit) * 100;
  const isAtLimit = !canAdd;

  return (
    <Card className={`border ${isAtLimit ? 'border-warning/40 bg-warning-muted' : 'border-pro-from/40 bg-pro-muted'}`}>
      <CardContent className="py-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-1">
            <div className={`p-2 rounded-lg ${isAtLimit ? 'bg-warning-muted text-warning-text' : 'bg-warning-muted text-warning-text'}`}>
              {icon}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between mb-1">
                <span className={`text-sm font-medium ${isAtLimit ? 'text-warning' : 'text-warning'}`}>
                  {isAtLimit 
                    ? `You've reached your ${label} limit`
                    : `${remaining} ${label} remaining`
                  }
                </span>
                <span className="text-xs text-muted-foreground">
                  {count}/{limit}
                </span>
              </div>
              <Progress 
                value={progressPercentage} 
                className={`h-2 ${isAtLimit ? '[&>div]:bg-destructive' : '[&>div]:bg-warning'}`}
              />
            </div>
          </div>
          
          <Button
            size="sm"
            onClick={onUpgrade}
            className="bg-pro-gradient bg-pro-gradient-hover text-pro-foreground font-medium shrink-0"
          >
            <Crown className="h-4 w-4 mr-1" />
            Go Pro
            <ArrowRight className="h-4 w-4 ml-1" />
          </Button>
        </div>
        
        {isAtLimit && (
          <p className="text-xs text-warning mt-2">
            Upgrade to Pro for unlimited {label} and 0% platform fees
          </p>
        )}
      </CardContent>
    </Card>
  );
}
