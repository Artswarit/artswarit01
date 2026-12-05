import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Crown, Sparkles, CheckCircle, ArrowRight, Shield } from "lucide-react";
import { useCurrencyFormat } from "@/hooks/useCurrencyFormat";
import { PLANS, calculateEarnings } from "@/hooks/useArtistPlan";

interface ProUpgradePromptProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  milestoneAmount: number;
  onUpgrade: () => void;
  onContinueStarter: () => void;
  loading?: boolean;
}

export function ProUpgradePrompt({
  open,
  onOpenChange,
  milestoneAmount,
  onUpgrade,
  onContinueStarter,
  loading = false
}: ProUpgradePromptProps) {
  const { format: formatCurrency } = useCurrencyFormat();
  
  const starterEarnings = calculateEarnings(milestoneAmount, false);
  const proEarnings = calculateEarnings(milestoneAmount, true);
  const savings = starterEarnings.platformFee;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader className="text-center pb-2">
          <div className="mx-auto mb-4 relative">
            <div className="w-16 h-16 bg-brand-gradient rounded-full flex items-center justify-center">
              <Crown className="h-8 w-8 text-primary-foreground" />
            </div>
          </div>
          <DialogTitle className="text-2xl font-bold">
            You&rsquo;re about to earn {formatCurrency(milestoneAmount)}
          </DialogTitle>
          <DialogDescription className="text-base mt-2">
            On Starter, a {PLANS.starter.platformFee * 100}% service fee ({formatCurrency(starterEarnings.platformFee)}) comes out of this payment.
          </DialogDescription>
        </DialogHeader>

        <div className="py-4 space-y-4">
          {/* Comparison Cards */}
          <div className="grid grid-cols-2 gap-3">
            {/* Pro Option */}
            <Card className="border-2 border-primary bg-accent relative overflow-hidden">
              <div className="absolute top-0 right-0 bg-primary text-primary-foreground text-xs font-bold px-2 py-1 rounded-bl">
                Recommended
              </div>
              <CardContent className="p-4 pt-8">
                <div className="text-center">
                  <div className="font-bold text-lg text-accent-foreground">Pro artist</div>
                  <div className="mt-3 text-3xl font-extrabold text-primary tabular-nums leading-[1.2]">
                    {formatCurrency(proEarnings.artistPayout)}
                  </div>
                  <div className="mt-3 text-xs text-success font-semibold leading-[1.4]">
                    Keep 100% of your earnings
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Starter Option */}
            <Card className="border border-muted">
              <CardContent className="p-4 pt-8">
                <div className="text-center">
                  <div className="font-medium text-muted-foreground">Starter</div>
                  <div className="mt-3 text-3xl font-bold text-muted-foreground tabular-nums leading-[1.2]">
                    {formatCurrency(starterEarnings.artistPayout)}
                  </div>
                  <div className="mt-3 text-xs text-muted-foreground leading-[1.4]">
                    After the {PLANS.starter.platformFee * 100}% fee
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Value Proposition */}
          <div className="bg-accent rounded-lg p-4 border border-primary/20">
            <p className="text-sm text-center font-medium text-accent-foreground">
              <strong>Save {formatCurrency(savings)}</strong> on this project alone by upgrading to Pro for {formatCurrency(PLANS.pro.price / 83)} a month
            </p>
          </div>

          {/* Trust Microcopy */}
          <div className="flex flex-wrap justify-center gap-4 text-xs text-muted-foreground">
            <div className="flex items-center gap-1">
              <CheckCircle className="h-4 w-4 text-success" />
              <span>No contracts</span>
            </div>
            <div className="flex items-center gap-1">
              <CheckCircle className="h-4 w-4 text-success" />
              <span>Cancel anytime</span>
            </div>
            <div className="flex items-center gap-1">
              <Shield className="h-4 w-4 text-success" />
              <span>Pro artists get hired 3× faster</span>
            </div>
          </div>
        </div>

        <DialogFooter className="flex-col gap-3 sm:flex-col">
          <Button
            onClick={onUpgrade}
            disabled={loading}
            className="w-full bg-brand-gradient text-primary-foreground font-bold py-6 text-lg shadow-token-brand tap-scale"
          >
            <Crown className="h-5 w-5 mr-2" />
            Upgrade to Pro — {formatCurrency(PLANS.pro.price / 83)} a month
            <ArrowRight className="h-5 w-5 ml-2" />
          </Button>
          <p className="text-xs text-center text-muted-foreground -mt-1">
            Save {formatCurrency(savings)} on this project alone
          </p>

          {/* Default effect: the free plan stays a real, fully visible choice —
              nothing paid is preselected and opting out is not hidden. */}
          <Button
            onClick={onContinueStarter}
            variant="outline"
            disabled={loading}
            className="w-full min-h-11"
          >
            Stay on Starter
          </Button>
          <p className="text-xs text-center text-muted-foreground -mt-2">
            Receive {formatCurrency(starterEarnings.artistPayout)} after the fee
          </p>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
