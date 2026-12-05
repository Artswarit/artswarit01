import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Clock, Mail, CheckCircle, AlertCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useProfile } from '@/hooks/useProfile';

const ApprovalPending = () => {
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const { profile: baseProfile } = useProfile();
  const profile = baseProfile as typeof baseProfile & { account_status?: string };

  const getStatusInfo = () => {
    switch (profile?.account_status || "pending") {
      case 'pending':
        return {
          icon: <Clock className="h-12 w-12 text-muted-foreground" aria-hidden />,
          title: 'Your profile is under review',
          description: 'Your artist profile is being reviewed by our team. This usually takes 24-48 hours.',
          color: 'border-border bg-muted/40'
        };
      case 'needs_update':
        return {
          icon: <AlertCircle className="h-12 w-12 text-muted-foreground" aria-hidden />,
          title: 'Your profile needs a few updates',
          description: 'Please update your profile based on the feedback and resubmit for review.',
          color: 'border-border bg-muted/40'
        };
      case 'rejected':
        return {
          icon: <AlertCircle className="h-12 w-12 text-destructive" aria-hidden />,
          title: 'Your profile was not approved',
          description: 'Your profile did not meet our requirements. Please review our guidelines and try again.',
          color: 'border-destructive/30 bg-destructive/5'
        };
      default:
        return {
          icon: <CheckCircle className="h-12 w-12 text-primary" aria-hidden />,
          title: 'Your profile is approved',
          description: 'Your profile has been approved! You can now access all features.',
          color: 'border-primary/30 bg-accent/50'
        };
    }
  };

  const statusInfo = getStatusInfo();

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <Card className={`w-full max-w-md ${statusInfo.color}`}>
        <CardHeader className="text-center">
          <div className="flex justify-center mb-4">
            {statusInfo.icon}
          </div>
          <CardTitle className="text-xl">{statusInfo.title}</CardTitle>
          <CardDescription className="text-center">
            {statusInfo.description}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {(profile?.account_status || "pending") === "pending" && (
            <div className="bg-card p-4 rounded-lg border border-border">
              <div className="flex items-center gap-2 mb-2">
                <Mail className="h-4 w-4 text-muted-foreground" aria-hidden />
                <span className="text-sm font-medium">What happens next</span>
              </div>
              <ul className="text-sm text-muted-foreground space-y-1">
                <li>• Our team will review your profile and portfolio</li>
                <li>• You'll receive an email notification once reviewed</li>
                <li>• Check back here or look for updates in your email</li>
              </ul>
            </div>
          )}

          {(profile?.account_status || "pending") === "needs_update" && (
            <div className="bg-card p-4 rounded-lg border border-border">
              <div className="flex items-center gap-2 mb-2">
                <AlertCircle className="h-4 w-4 text-muted-foreground" aria-hidden />
                <span className="text-sm font-medium">What to fix</span>
              </div>
              <ul className="text-sm text-muted-foreground space-y-1">
                <li>• Complete all required profile fields</li>
                <li>• Add a professional profile picture</li>
                <li>• Upload portfolio samples</li>
                <li>• Write a compelling bio</li>
              </ul>
              <Button
                className="w-full mt-3 min-h-[44px]"
                variant="outline"
                onClick={() => {
                  const role = profile?.role;
                  const path = role === 'client' ? '/client-dashboard?tab=account' : '/artist-dashboard?tab=account';
                  navigate(path);
                }}
              >
                Update your profile
              </Button>
            </div>
          )}

          {(profile?.account_status || "pending") === "rejected" && (
            <div className="bg-card p-4 rounded-lg border border-border">
              <div className="flex items-center gap-2 mb-2">
                <AlertCircle className="h-4 w-4 text-destructive" aria-hidden />
                <span className="text-sm font-medium">Our guidelines</span>
              </div>
              <ul className="text-sm text-muted-foreground space-y-1">
                <li>• Profile must be complete and professional</li>
                <li>• Portfolio should showcase your best work</li>
                <li>• Bio should be clear and engaging</li>
                <li>• Images must be high quality and appropriate</li>
              </ul>
              <Button
                className="w-full mt-3 min-h-[44px]"
                variant="outline"
                onClick={() => navigate('/terms-of-service')}
              >
                Read the guidelines
              </Button>
            </div>
          )}

          <div className="pt-4 border-t">
            <Button
              onClick={() => signOut()}
              variant="ghost"
              className="w-full min-h-[44px]"
            >
              Sign out
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default ApprovalPending;
