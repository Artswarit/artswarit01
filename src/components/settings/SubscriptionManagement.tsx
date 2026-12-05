
import { useAuth } from "@/contexts/AuthContext";
import { usePremiumSubscription } from "@/hooks/usePremiumSubscription";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import LogoLoader from "@/components/ui/LogoLoader";
import { EmptyState } from "@/components/shared";
import { Crown } from "lucide-react";

export default function SubscriptionManagement() {
  const { user } = useAuth();
  const { isActive, subscriptionTier, renewAt, loading } = usePremiumSubscription(user?.id);
  const { toast } = useToast();

  const handleManage = async () => {
    // For Razorpay subscriptions, direct to Razorpay dashboard or contact support
    // Razorpay doesn't have a customer self-service portal like Stripe
    toast({ 
      title: "Manage your subscription", 
      description: "To manage or cancel your subscription, please contact support@artswarit.com or visit your Razorpay payment history." 
    });
    // Open Razorpay support or dashboard (you can customize this URL)
    window.open("https://dashboard.razorpay.com", "_blank");
  };

  if (loading) return (
    <div className="flex flex-col items-center py-8">
      <LogoLoader text="Loading subscription..." />
    </div>
  );

  if (!isActive) return (
    <div className="rounded-lg border border-border bg-muted/40 px-4 py-6">
      <EmptyState
        icon={Crown}
        size="sm"
        title="No premium subscription yet"
        description="Premium lifts your listing limits and puts your work in front of more clients. Open the Premium tab to see the plans."
      />
    </div>
  );

  return (
    <div className="rounded-lg border border-border bg-card px-4 py-6 text-center">
      <p className="mb-2 font-bold text-foreground">Your premium subscription</p>
      <dl className="space-y-1">
        <div className="flex items-baseline justify-center gap-1.5">
          <dt className="text-sm text-muted-foreground">Plan</dt>
          <dd className="text-sm font-medium capitalize text-foreground">{subscriptionTier}</dd>
        </div>
        <div className="flex items-baseline justify-center gap-1.5">
          <dt className="text-xs text-muted-foreground">Renews</dt>
          <dd className="text-xs font-medium tabular-nums text-foreground">
            {renewAt ? new Date(renewAt).toLocaleDateString() : "Never — lifetime plan"}
          </dd>
        </div>
      </dl>
      <Button className="mt-6 min-h-[44px]" variant="outline" onClick={handleManage}>
        Manage or cancel subscription
      </Button>
      <p className="mt-2 text-xs text-muted-foreground">
        Opens your Razorpay payment history in a new tab.
      </p>
    </div>
  );
}
