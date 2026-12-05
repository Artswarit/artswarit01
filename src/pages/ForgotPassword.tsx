import { useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import LogoWithName from "@/components/LogoWithName";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Mail, CheckCircle } from "lucide-react";

const ForgotPassword = () => {
  const { toast } = useToast();
  const [email, setEmail] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isEmailSent, setIsEmailSent] = useState(false);
  // Shown under the email field rather than in a toast that fades away from it.
  const [emailError, setEmailError] = useState<string | undefined>();

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setIsSubmitting(true);
    setEmailError(undefined);

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });

      if (error) {
        console.error('Password reset error:', error);
        setEmailError(
          error.message || "We couldn't send the link. Check the address and try again.",
        );
      } else {
        setIsEmailSent(true);
        toast({
          title: "Email sent!",
          description: "Check your inbox for the password reset link.",
        });
      }
    } catch (error: any) {
      console.error('Password reset error:', error);
      setEmailError("Something went wrong on our side. Please try again in a moment.");
    } finally {
      setIsSubmitting(false);
    }
  };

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
                {isEmailSent ? "Check your email" : "Forgot your password?"}
              </CardTitle>
              <CardDescription className="text-center text-sm sm:text-base text-pretty">
                {isEmailSent
                  ? "We've sent you a link to set a new password."
                  : "Enter the email you signed up with and we'll send you a reset link."
                }
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {isEmailSent ? (
                <div className="text-center space-y-4">
                  <div className="flex justify-center">
                    <div className="h-16 w-16 rounded-full bg-accent flex items-center justify-center">
                      <CheckCircle className="h-8 w-8 text-primary" aria-hidden="true" />
                    </div>
                  </div>
                  <p className="text-muted-foreground text-sm text-pretty">
                    We've sent a password reset link to <strong className="text-foreground">{email}</strong>.
                    Open it within the next hour to set a new password.
                  </p>
                  <p className="text-muted-foreground text-xs text-pretty">
                    Nothing in your inbox? Check the spam folder, or{" "}
                    <button
                      type="button"
                      onClick={() => setIsEmailSent(false)}
                      className="font-medium text-primary hover:underline"
                    >
                      send the link again
                    </button>
                    .
                  </p>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                  <div className="space-y-1.5">
                    <Label htmlFor="forgot-email" className="text-sm font-semibold text-foreground">
                      Email address
                    </Label>
                    <div className="relative">
                      <Mail
                        className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground pointer-events-none"
                        aria-hidden="true"
                      />
                      <Input
                        id="forgot-email"
                        type="email"
                        autoComplete="email"
                        placeholder="name@example.com"
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          if (emailError) setEmailError(undefined);
                        }}
                        required
                        aria-invalid={emailError ? true : undefined}
                        aria-describedby="forgot-email-error"
                        className="h-11 text-base pl-10"
                      />
                    </div>
                    {/* Reserved height: the error never pushes the button down. */}
                    <div className="min-h-[1.125rem]" aria-live="polite">
                      {emailError ? (
                        <p
                          id="forgot-email-error"
                          role="alert"
                          className="text-xs font-medium leading-[1.125rem] text-destructive"
                        >
                          {emailError}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  <Button
                    type="submit"
                    className="w-full h-11 bg-brand-gradient hover:bg-brand-gradient-hover text-primary-foreground font-medium"
                    loading={isSubmitting}
                    loadingText="Sending link…"
                  >
                    Send reset link
                  </Button>
                </form>
              )}

              <div className="text-center pt-2">
                <Link
                  to="/login"
                  className="inline-flex min-h-[44px] items-center text-sm font-medium text-primary hover:text-primary/80"
                >
                  <ArrowLeft className="mr-2 h-4 w-4" aria-hidden="true" />
                  Back to sign in
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
      <Footer />
    </div>
  );
};

export default ForgotPassword;
