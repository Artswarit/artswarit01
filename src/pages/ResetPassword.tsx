import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import LogoWithName from "@/components/LogoWithName";
import { useToast } from "@/hooks/use-toast";
import { Eye, EyeOff, Lock, CheckCircle } from "lucide-react";
import LogoLoader from "@/components/ui/LogoLoader";

const ResetPassword = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [isValidSession, setIsValidSession] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  // Validation feedback belongs next to the field it is about, not in a toast.
  const [passwordError, setPasswordError] = useState<string | undefined>();
  const [confirmError, setConfirmError] = useState<string | undefined>();

  useEffect(() => {
    let recoveryDetected = false;

    // Listen first so we don't miss the PASSWORD_RECOVERY event fired from the hash
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') {
        recoveryDetected = true;
        setIsValidSession(true);
        setIsLoading(false);
      }
    });

    // Recovery links arrive with #type=recovery — only those should unlock this page
    const hash = window.location.hash || '';
    const hasRecoveryHash = hash.includes('type=recovery');

    if (hasRecoveryHash) {
      // Wait briefly for Supabase to process the recovery token from the URL hash
      const timeout = setTimeout(() => {
        if (!recoveryDetected) {
          setIsValidSession(false);
          setIsLoading(false);
        }
      }, 2000);
      return () => {
        clearTimeout(timeout);
        subscription.unsubscribe();
      };
    }

    setIsValidSession(false);
    setIsLoading(false);
    return () => subscription.unsubscribe();
  }, []);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    setPasswordError(undefined);
    setConfirmError(undefined);

    if (password.length < 6) {
      setPasswordError("Use at least 6 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setConfirmError("This doesn't match the password above. Retype it.");
      return;
    }

    setIsSubmitting(true);

    try {
      const { error } = await supabase.auth.updateUser({
        password: password,
      });

      if (error) {
        console.error('Password update error:', error);
        setPasswordError(
          error.message || "We couldn't update your password. Request a new reset link and try again.",
        );
      } else {
        setIsSuccess(true);
        toast({
          title: "Password updated!",
          description: "Your password has been successfully reset.",
        });
        
        // Redirect to login after 3 seconds
        setTimeout(() => {
          navigate('/login');
        }, 3000);
      }
    } catch (error: any) {
      console.error('Password update error:', error);
      setPasswordError("Something went wrong on our side. Please try again in a moment.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col bg-gradient-to-br from-blue-50 via-white to-purple-50">
        <Navbar />
        <div className="flex-1 flex items-center justify-center">
          <LogoLoader text="Verifying session…" />
        </div>
        <Footer />
      </div>
    );
  }

  if (!isValidSession && !isSuccess) {
    return (
      <div className="min-h-screen flex flex-col bg-gradient-to-br from-blue-50 via-white to-purple-50">
        <Navbar />
        <div className="flex-1 flex items-center justify-center px-4 py-[80px]">
          <Card className="glass-card border-0 shadow-xl w-full max-w-md">
            <CardHeader className="space-y-3 pb-4">
              <CardTitle className="text-xl sm:text-2xl text-center font-heading">
                Invalid or expired link
              </CardTitle>
              <CardDescription className="text-center text-sm">
                This password reset link is invalid or has expired. Request a new one to continue.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <Button
                onClick={() => navigate('/forgot-password')}
                className="w-full h-11 bg-brand-gradient hover:bg-brand-gradient-hover text-primary-foreground font-medium"
              >
                Request a new link
              </Button>
              <Button
                variant="outline"
                onClick={() => navigate('/login')}
                className="w-full h-11"
              >
                Back to sign in
              </Button>
            </CardContent>
          </Card>
        </div>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-br from-blue-50 via-white to-purple-50">
      <Navbar />
      <div className="flex-1 flex items-center justify-center px-3 sm:px-6 lg:px-8 py-[80px]">
        <div className="w-full max-w-sm sm:max-w-md space-y-6">
          <div className="text-center">
            <LogoWithName />
          </div>

          <Card className="glass-card border-0 shadow-xl">
            <CardHeader className="space-y-3 pb-4">
              <CardTitle className="text-xl sm:text-2xl text-center font-heading">
                {isSuccess ? "Password updated" : "Set a new password"}
              </CardTitle>
              <CardDescription className="text-center text-sm sm:text-base">
                {isSuccess 
                  ? "You can now sign in with your new password."
                  : "Choose a new password for your account."
                }
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {isSuccess ? (
                <div className="text-center space-y-4">
                  <div className="flex justify-center">
                    <div className="h-16 w-16 rounded-full bg-accent flex items-center justify-center">
                      <CheckCircle className="h-8 w-8 text-primary" aria-hidden="true" />
                    </div>
                  </div>
                  <p className="text-muted-foreground text-sm">
                    Your password has been successfully updated. 
                    Redirecting you to the login page...
                  </p>
                  <Button
                    onClick={() => navigate('/login')}
                    className="w-full h-11 bg-brand-gradient hover:bg-brand-gradient-hover text-primary-foreground font-medium"
                  >
                    Go to sign in
                  </Button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                  <div className="space-y-1.5">
                    <Label htmlFor="password" className="text-sm font-semibold text-foreground">
                      New password
                    </Label>
                    <div className="relative">
                      <Lock
                        className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground pointer-events-none"
                        aria-hidden="true"
                      />
                      <Input
                        id="password"
                        type={showPassword ? "text" : "password"}
                        autoComplete="new-password"
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          if (passwordError) setPasswordError(undefined);
                        }}
                        required
                        minLength={6}
                        aria-invalid={passwordError ? true : undefined}
                        aria-describedby="password-hint password-error"
                        className="h-11 text-base pl-10 pr-12"
                      />
                      <button
                        type="button"
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        className="absolute inset-y-0 right-0 w-11 flex items-center justify-center rounded-r-md text-muted-foreground hover:text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        onClick={() => setShowPassword(!showPassword)}
                      >
                        {showPassword ? (
                          <EyeOff className="h-5 w-5" aria-hidden="true" />
                        ) : (
                          <Eye className="h-5 w-5" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                    <div className="min-h-[1.125rem]" aria-live="polite">
                      {passwordError ? (
                        <p id="password-error" role="alert" className="text-xs font-medium leading-[1.125rem] text-destructive">
                          {passwordError}
                        </p>
                      ) : (
                        <p id="password-hint" className="text-xs leading-[1.125rem] text-muted-foreground">
                          At least 6 characters.
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="confirmPassword" className="text-sm font-semibold text-foreground">
                      Confirm new password
                    </Label>
                    <div className="relative">
                      <Lock
                        className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground pointer-events-none"
                        aria-hidden="true"
                      />
                      <Input
                        id="confirmPassword"
                        type={showConfirmPassword ? "text" : "password"}
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => {
                          setConfirmPassword(e.target.value);
                          if (confirmError) setConfirmError(undefined);
                        }}
                        required
                        minLength={6}
                        aria-invalid={confirmError ? true : undefined}
                        aria-describedby="confirmPassword-error"
                        className="h-11 text-base pl-10 pr-12"
                      />
                      <button
                        type="button"
                        aria-label={showConfirmPassword ? "Hide password" : "Show password"}
                        className="absolute inset-y-0 right-0 w-11 flex items-center justify-center rounded-r-md text-muted-foreground hover:text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      >
                        {showConfirmPassword ? (
                          <EyeOff className="h-5 w-5" aria-hidden="true" />
                        ) : (
                          <Eye className="h-5 w-5" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                    <div className="min-h-[1.125rem]" aria-live="polite">
                      {confirmError ? (
                        <p id="confirmPassword-error" role="alert" className="text-xs font-medium leading-[1.125rem] text-destructive">
                          {confirmError}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  <Button
                    type="submit"
                    className="w-full h-11 bg-brand-gradient hover:bg-brand-gradient-hover text-primary-foreground font-medium"
                    loading={isSubmitting}
                    loadingText="Saving password…"
                  >
                    Save new password
                  </Button>
                </form>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
      <Footer />
    </div>
  );
};

export default ResetPassword;
