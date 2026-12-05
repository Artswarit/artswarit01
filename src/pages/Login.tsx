
import { useState, useEffect } from "react";
import { useNavigate, Link, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import LogoWithName from "@/components/LogoWithName";
import { Eye, EyeOff, X, ArrowRight, CheckCircle2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

const Login = ({ isModal = false }: { isModal?: boolean }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { signIn, signInWithGoogle, loading, user, profile } = useAuth();
  const { toast } = useToast();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [focusedField, setFocusedField] = useState<string | null>(null);
  // Sign-in failures used to live only in a toast that faded away from the
  // form. Keep the message on the screen, beside the fields it concerns.
  const [formError, setFormError] = useState<string | null>(null);

  // Redirect if already logged in and profile is available
  useEffect(() => {
    if (user && profile && !loading) {
      const target = profile.role === 'admin' 
        ? '/admin-dashboard' 
        : profile.role === 'artist' 
          ? '/artist-dashboard' 
          : '/client-dashboard';
      
      // Only redirect if we're not already heading somewhere specific from state
      const from = (location.state as any)?.from?.pathname || target;
      navigate(from, { replace: true });
    }
  }, [user, profile, loading, navigate, location]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setIsSubmitting(true);
    setFormError(null);

    const { error } = await signIn(email, password);

    if (error) {
      setIsSubmitting(false);
      setFormError(
        /invalid login credentials/i.test(error.message ?? "")
          ? "That email and password don't match an account. Check both, or reset your password."
          : error.message || "We couldn't sign you in. Please try again in a moment.",
      );
    }
    // If no error, the useEffect above will handle redirection when profile updates
  };

  const handleGoogleSignIn = async () => {
    setIsSubmitting(true);
    await signInWithGoogle();
    setIsSubmitting(false);
  };

  // Floating abstract shapes for the visual panel
  const ArtisticVisualPanel = () => (
    <div className="hidden md:flex flex-1 relative w-full min-h-full overflow-hidden bg-gradient-to-br from-[#0a0118] via-[#1a0533] to-[#0d001a]">
      {/* Animated gradient orbs */}
      <div className="absolute inset-0">
        <div className="absolute top-[10%] left-[15%] w-72 h-72 rounded-full bg-gradient-to-r from-violet-600/40 to-fuchsia-500/30 blur-3xl animate-pulse" style={{ animationDuration: '4s' }} />
        <div className="absolute bottom-[20%] right-[10%] w-96 h-96 rounded-full bg-gradient-to-r from-blue-600/30 to-cyan-400/20 blur-3xl animate-pulse" style={{ animationDuration: '6s', animationDelay: '1s' }} />
        <div className="absolute top-[50%] left-[40%] w-64 h-64 rounded-full bg-gradient-to-r from-pink-500/25 to-rose-400/20 blur-3xl animate-pulse" style={{ animationDuration: '5s', animationDelay: '2s' }} />
      </div>

      {/* Grid pattern overlay */}
      <div className="absolute inset-0 opacity-[0.03]" style={{
        backgroundImage: `linear-gradient(rgba(255,255,255,0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.1) 1px, transparent 1px)`,
        backgroundSize: '60px 60px'
      }} />

      {/* Content */}
      <div className="relative z-10 flex flex-col justify-between p-8 lg:p-12 xl:p-16 w-full">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <div className="w-2 h-2 rounded-full bg-violet-400 animate-pulse" />
            <span className="text-violet-300/80 text-sm font-medium tracking-wide">Creative Platform</span>
          </div>
        </div>

        <div className="space-y-10">
          <div>
            <h2 className="text-3xl lg:text-5xl font-heading font-bold text-white leading-[1.1] mb-6">
              Welcome back to 
              <br />
              <span className="bg-gradient-to-r from-violet-400 via-fuchsia-400 to-pink-400 bg-clip-text text-transparent">
                Artswarit
              </span>
            </h2>
            <p className="text-white/70 text-lg max-w-md leading-relaxed font-medium">
              Artswarit is a premium marketplace for the creative industry. Sign in to access your secure workspace and resume your projects.
            </p>
          </div>

          {/* Platform Highlights */}
          <div className="space-y-6">
            <h3 className="text-white/40 text-xs font-medium uppercase tracking-[0.1em]">Platform Features</h3>
            <div className="space-y-6">
              {[
                {
                  title: "Secure Workspace",
                  desc: "End-to-end encryption for all your creative files and communications."
                },
                {
                  title: "Milestone Tracking",
                  desc: "Automated project management with clear deliverables and approvals."
                },
                {
                  title: "Instant Payments",
                  desc: "Receive your earnings instantly upon milestone completion via secure gateways."
                }
              ].map((step, i) => (
                <div key={i} className="flex gap-4 group">
                  <div className="flex-shrink-0 w-8 h-8 rounded-xl bg-white/10 border border-white/10 flex items-center justify-center text-white/80 transition-all duration-300">
                    <CheckCircle2 className="w-4 h-4 text-violet-400" />
                  </div>
                  <div>
                    <h4 className="text-white font-bold text-base mb-1">{step.title}</h4>
                    <p className="text-white/50 text-sm leading-relaxed max-w-xs">{step.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Bottom branding */}
        <div className="pt-8 border-t border-white/10 flex items-center justify-between">
           <div className="flex flex-col">
             <span className="text-white/60 text-xs font-bold">Secure Global Marketplace</span>
             <span className="text-white/30 text-[10px]">Trusted by creative professionals worldwide</span>
           </div>
           <div className="h-1.5 w-1.5 rounded-full bg-violet-500 animate-pulse" title="System Live" />
        </div>
      </div>
    </div>
  );

  return (
    <div className={cn(
      "min-h-screen flex flex-col",
      isModal && "min-h-0"
    )}>
      {!isModal && <Navbar />}
      
      {isModal && (
        <button
          type="button"
          aria-label="Close sign in"
          onClick={() => navigate(-1)}
          className="absolute top-4 right-4 z-50 h-11 w-11 rounded-full bg-muted flex items-center justify-center hover:bg-muted/80 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      )}

      <div className={cn(
        "flex-1 flex",
        isModal ? "" : "pt-16 sm:pt-[72px]"
      )}>
        {/* Left Visual Panel — Tablet & Desktop */}
        {!isModal && <ArtisticVisualPanel />}

        {/* Right Form Panel */}
        <div className="w-full md:w-[55%] lg:w-1/2 xl:w-[480px] xl:min-w-[480px] flex flex-col">
          <div className="flex-1 flex items-center justify-center px-5 sm:px-8 md:px-6 lg:px-10 py-10 md:py-6 lg:py-8 bg-card dark:bg-background">
            <div className="w-full max-w-[400px] mx-auto">
              {/* Logo */}
              <div className="flex justify-center mb-6 md:mb-8 lg:mb-10">
                <LogoWithName size="lg" />
              </div>

              {/* Heading */}
              <div className="mb-8 text-center">
                <h1 className="text-2xl sm:text-[28px] font-heading font-bold text-foreground tracking-tight">
                  Welcome back
                </h1>
                <p className="text-muted-foreground text-sm mt-2">
                  Sign in to continue to your creative space.
                </p>
              </div>

              {/* Google Sign In */}
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={loading || isSubmitting}
                data-testid="login-google-button"
                className="w-full flex items-center justify-center gap-3 h-12 px-4 rounded-xl border border-border bg-card text-foreground font-medium text-sm hover:bg-accent hover:text-accent-foreground transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                <svg className="h-5 w-5 flex-shrink-0" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                </svg>
                <span>Continue with Google</span>
              </button>

              {/* Divider */}
              <div className="relative my-7">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t border-border" />
                </div>
                <div className="relative flex justify-center">
                  <span className="bg-card dark:bg-background px-4 text-xs text-muted-foreground uppercase tracking-wider">or</span>
                </div>
              </div>

              {/* Email Form */}
              <form onSubmit={handleSubmit} className="space-y-5" data-testid="login-form">
                <div className="space-y-1.5">
                  <Label htmlFor="login-email" className="text-footnote font-semibold text-foreground">
                    Email address
                  </Label>
                  <div className={cn(
                    "relative rounded-xl border transition-all duration-200",
                    focusedField === 'email' 
                      ? "border-primary ring-2 ring-ring/25 shadow-token-xs" 
                      : "border-border hover:border-muted-foreground/40"
                  )}>
                    <Input
                      id="login-email"
                      type="email"
                      autoComplete="email"
                      placeholder="name@example.com"
                      value={email}
                      onChange={(e) => { setEmail(e.target.value); if (formError) setFormError(null); }}
                      onFocus={() => setFocusedField('email')}
                      onBlur={() => setFocusedField(null)}
                      required
                      data-testid="login-email-input"
                      className="h-12 text-subhead border-0 rounded-xl bg-transparent focus-visible:ring-0 focus-visible:ring-offset-0 px-4 placeholder:text-muted-foreground/70"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="login-password" className="text-footnote font-semibold text-foreground">
                      Password
                    </Label>
                  </div>
                  <div className={cn(
                    "relative rounded-xl border transition-all duration-200",
                    focusedField === 'password' 
                      ? "border-primary ring-2 ring-ring/25 shadow-token-xs" 
                      : "border-border hover:border-muted-foreground/40"
                  )}>
                    <Input
                      id="login-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => { setPassword(e.target.value); if (formError) setFormError(null); }}
                      onFocus={() => setFocusedField('password')}
                      onBlur={() => setFocusedField(null)}
                      required
                      data-testid="login-password-input"
                      className="h-12 text-subhead border-0 rounded-xl bg-transparent focus-visible:ring-0 focus-visible:ring-offset-0 px-4 pr-12 placeholder:text-muted-foreground/70"
                    />
                    <button
                      type="button"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      data-testid="login-password-toggle"
                      className="absolute inset-y-0 right-0 w-11 flex items-center justify-center rounded-r-xl text-muted-foreground hover:text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      onClick={() => setShowPassword(!showPassword)}
                    >
                      {showPassword ? (
                        <EyeOff className="h-5 w-5" aria-hidden="true" />
                      ) : (
                        <Eye className="h-5 w-5" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                  <div className="flex justify-end">
                    <Link
                      to="/forgot-password"
                      className="inline-flex min-h-[44px] items-center text-xs font-medium text-primary hover:text-primary/80 transition-colors"
                    >
                      Forgot password?
                    </Link>
                  </div>
                </div>

                {/* Sits with the fields it is about, not in a toast that fades. */}
                <div aria-live="polite">
                  {formError ? (
                    <p
                      role="alert"
                      data-testid="login-error"
                      className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive"
                    >
                      {formError}
                    </p>
                  ) : null}
                </div>

                <Button
                  type="submit"
                  data-testid="login-submit-button"
                  className="w-full h-12 rounded-xl bg-brand-gradient hover:bg-brand-gradient-hover text-primary-foreground font-medium text-subhead shadow-token-brand transition-[background-color,border-color,color,fill,stroke] duration-200 group"
                  disabled={loading}
                  loading={isSubmitting}
                  loadingText="Signing in…"
                >
                  <span className="flex items-center gap-2">
                    Sign in
                    <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                  </span>
                </Button>
              </form>

              {/* Sign up link */}
              <div className="text-center mt-8 text-sm text-muted-foreground">
                Don't have an account?{" "}
                <Link
                  to="/signup"
                  className="font-semibold text-primary hover:text-primary/80 transition-colors"
                >
                  Create one free
                </Link>
              </div>
            </div>
          </div>

          {/* Minimal footer inside the form panel */}
          <div className="px-6 py-4 text-center text-xs text-muted-foreground bg-card dark:bg-background border-t border-border">
            By signing in, you agree to our{" "}
            <Link to="/terms-of-service" className="text-muted-foreground hover:text-primary underline">Terms of Service</Link>
            {" "}and{" "}
            <Link to="/privacy-policy" className="text-muted-foreground hover:text-primary underline">Privacy Policy</Link>
          </div>
        </div>
      </div>
      <div className="border-t border-white/10 dark:border-white/5 w-full" />
      {!isModal && <Footer />}
    </div>
  );
};

export default Login;
