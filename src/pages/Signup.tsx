
import { useState, useEffect } from "react";
import { useNavigate, Link, useSearchParams } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import LogoWithName from "@/components/LogoWithName";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { X, Palette, Users, Eye, EyeOff, ArrowRight, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";

const Signup = ({ isModal = false }: { isModal?: boolean }) => {
  const navigate = useNavigate();
  const { signUp, signInWithGoogle, loading, user, profile } = useAuth();
  const { toast } = useToast();
  const [searchParams] = useSearchParams();

  // Redirect if already logged in and profile is available
  useEffect(() => {
    if (user && profile && !loading) {
      // P0: Enforce email verification check for email/password users
      const isGoogleUser = user.app_metadata?.provider === 'google';
      if (!user.email_confirmed_at && !isGoogleUser) {
        navigate('/verify-email', { replace: true });
        return;
      }

      const target = profile.role === 'admin' 
        ? '/admin-dashboard' 
        : profile.role === 'artist' 
          ? '/artist-dashboard' 
          : '/client-dashboard';
      
      navigate(target, { replace: true });
    }
  }, [user, profile, loading, navigate]);
  
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
    role: searchParams.get('role') || "",
    acceptTerms: false
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  // Set once the account is created but the user still has to click the link in
  // their inbox. Without this the page had no terminal state and the submit
  // button span forever.
  const [confirmationEmail, setConfirmationEmail] = useState<string | null>(null);

  // Pre-select role from URL parameter
  useEffect(() => {
    const role = searchParams.get('role');
    if (role && (role === 'artist' || role === 'client') && !formData.role) {
      setFormData(prev => ({ ...prev, role }));
    }
  }, [searchParams]);
  
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: value });
  };

  const handleSocialSignup = async (provider: string) => {
    if (provider === "Google") {
      if (!formData.role) {
        toast({
          title: "Please select a role",
          description: "Choose either Artist or Client before signing up with Google.",
          variant: "destructive"
        });
        return;
      }
      
      localStorage.setItem('pendingSignupRole', formData.role);
      
      const { error } = await signInWithGoogle();
      if (!error) {
        // Redirect will happen automatically via useEffect when auth state change + profile loads
      }
    }
  };
  
  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    if (!formData.role) {
      toast({ title: "Please select a role", description: "You must choose either Artist or Client to continue.", variant: "destructive" });
      return;
    }
    if (formData.password.length < 6) {
      toast({ title: "Password too short", description: "Password must be at least 6 characters long.", variant: "destructive" });
      return;
    }
    if (formData.password !== formData.confirmPassword) {
      toast({ title: "Passwords do not match", description: "Please make sure your passwords match.", variant: "destructive" });
      return;
    }
    if (!formData.acceptTerms) {
      toast({ title: "Terms not accepted", description: "Please accept the Terms of Service and Privacy Policy to continue.", variant: "destructive" });
      return;
    }

    setIsSubmitting(true);

    const { error, needsEmailConfirmation } = await signUp(formData.email, formData.password, {
      full_name: formData.name,
      role: formData.role
    });

    // Always clear the in-flight flag. When confirmation is required there is no
    // session and therefore no auth-state change to redirect on, so leaving it
    // set stranded the user on a spinning button.
    setIsSubmitting(false);

    if (error) return;

    if (needsEmailConfirmation) {
      setConfirmationEmail(formData.email);
      return;
    }
    // Otherwise the redirect effect above takes over once the profile loads.
  };

  // Password strength indicators
  const passwordChecks = [
    { label: "At least 6 characters", met: formData.password.length >= 6 },
    { label: "Passwords match", met: formData.password.length > 0 && formData.password === formData.confirmPassword },
  ];

  // Visual Panel for desktop
  const ArtisticVisualPanel = () => (
    <div className="hidden md:flex flex-1 relative w-full min-h-full overflow-hidden bg-gradient-to-br from-[#0a0118] via-[#1a0533] to-[#0d001a]">
      {/* Animated gradient orbs */}
      <div className="absolute inset-0">
        <div className="absolute top-[15%] right-[20%] w-80 h-80 rounded-full bg-gradient-to-r from-emerald-500/30 to-teal-400/20 blur-3xl animate-pulse" style={{ animationDuration: '5s' }} />
        <div className="absolute bottom-[15%] left-[10%] w-96 h-96 rounded-full bg-gradient-to-r from-violet-600/35 to-fuchsia-500/25 blur-3xl animate-pulse" style={{ animationDuration: '7s', animationDelay: '1s' }} />
        <div className="absolute top-[55%] right-[35%] w-64 h-64 rounded-full bg-gradient-to-r from-blue-500/25 to-indigo-400/15 blur-3xl animate-pulse" style={{ animationDuration: '6s', animationDelay: '3s' }} />
      </div>

      {/* Grid overlay */}
      <div className="absolute inset-0 opacity-[0.03]" style={{
        backgroundImage: `linear-gradient(rgba(255,255,255,0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.1) 1px, transparent 1px)`,
        backgroundSize: '60px 60px'
      }} />

      {/* Content */}
      <div className="relative z-10 flex flex-col justify-between p-8 lg:p-12 xl:p-16 w-full">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-emerald-300/80 text-sm font-medium tracking-wide">Join Today</span>
          </div>
        </div>

        <div className="space-y-10">
          <div>
            <h2 className="text-3xl lg:text-5xl font-heading font-bold text-white leading-[1.1] mb-6">
              Welcome to 
              <br />
              <span className="bg-gradient-to-r from-violet-400 via-fuchsia-400 to-pink-400 bg-clip-text text-transparent">
                Artswarit
              </span>
            </h2>
            <p className="text-white/70 text-lg max-w-md leading-relaxed font-medium">
              Artswarit is a premium marketplace designed specifically for the creative industry. We provide a secure workspace where talent meets opportunity.
            </p>
          </div>

          {/* How it Works - Real Steps */}
          <div className="space-y-6">
            <h3 className="text-white/40 text-xs font-medium uppercase tracking-[0.1em]">How it Works</h3>
            <div className="space-y-6">
              {[
                {
                  title: "Build Your Profile",
                  desc: "Showcase your unique skills and verified portfolio to the world."
                },
                {
                  title: "List Your Services",
                  desc: "Define your specialized offerings and set your own professional rates."
                },
                {
                  title: "Connect & Earn",
                  desc: "Get discovered by premium clients and monetize your creative talent."
                }
              ].map((step, i) => (
                <div key={i} className="flex gap-4 group">
                  <div className="flex-shrink-0 w-8 h-8 rounded-xl bg-white/10 border border-white/10 flex items-center justify-center text-white/80 font-black text-sm group-hover:bg-primary group-hover:border-primary transition-[background-color,border-color,color,fill,stroke] duration-300">
                    {i + 1}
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
           <div className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" title="System Live" />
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
          aria-label="Close sign up"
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
        <div className="w-full md:w-[55%] lg:w-1/2 xl:w-[520px] xl:min-w-[520px] flex flex-col">
          <div className="flex-1 flex items-start md:items-center justify-center px-5 sm:px-8 md:px-6 lg:px-10 py-8 md:py-4 lg:py-6 bg-card dark:bg-background overflow-y-auto">
            <div className="w-full max-w-[420px] mx-auto">
              {/* Logo */}
              <div className="flex justify-center mb-6 lg:mb-8">
                <LogoWithName size="lg" />
              </div>
 
              {/* Heading */}
              <div className="mb-8 text-center">
                <h1 className="text-2xl sm:text-[28px] font-heading font-bold text-foreground tracking-tight">
                  {confirmationEmail ? "Check your email" : "Create your account"}
                </h1>
                <p className="text-muted-foreground text-sm mt-2">
                  {confirmationEmail ? (
                    <>We sent a verification link to <span className="font-semibold text-foreground">{confirmationEmail}</span></>
                  ) : (
                    <>
                      Already have an account?{" "}
                      <Link to="/login" className="font-semibold text-primary hover:text-primary/80 transition-colors">
                        Sign in
                      </Link>
                    </>
                  )}
                </p>
              </div>

              {confirmationEmail ? (
                <div className="space-y-5">
                  <div className="flex items-start gap-3 p-4 rounded-xl border border-border bg-accent/60">
                    <CheckCircle2 className="h-5 w-5 text-primary flex-shrink-0 mt-0.5" />
                    <div className="text-sm text-foreground leading-relaxed">
                      Click the link in that email to activate your account. You can close this tab; the link works from anywhere.
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground text-center leading-relaxed">
                    Didn't get it? Check your spam folder,{" "}
                    <Link
                      to={`/verify-email?email=${encodeURIComponent(confirmationEmail)}`}
                      className="font-semibold text-primary hover:text-primary/80 transition-colors"
                    >
                      resend the link
                    </Link>
                    , or{" "}
                    <button
                      type="button"
                      onClick={() => setConfirmationEmail(null)}
                      className="font-semibold text-primary hover:text-primary/80 transition-colors"
                    >
                      use a different email address
                    </button>
                    .
                  </p>
                  <Button
                    type="button"
                    onClick={() => navigate('/login')}
                    className="w-full h-12 rounded-xl bg-brand-gradient hover:bg-brand-gradient-hover text-primary-foreground font-medium text-subhead shadow-token-brand transition-[background-color,border-color,color,fill,stroke] duration-200"
                  >
                    Go to sign in
                  </Button>
                </div>
              ) : (
              <>
              {/* Role Selection */}
              <div className="mb-6">
                <span id="signup-role-label" className="text-footnote font-semibold text-foreground mb-3 block">
                  I want to join as <span className="text-destructive" aria-hidden="true">*</span><span className="sr-only">(required)</span>
                </span>
                <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-labelledby="signup-role-label">
                  {/* Artist Card */}
                  <button
                    type="button"
                    role="radio"
                    aria-checked={formData.role === 'artist'}
                    onClick={() => setFormData({...formData, role: 'artist'})}
                    disabled={loading}
                    className={cn(
                      "relative p-4 sm:p-5 rounded-xl border-2 text-left transition-all duration-200 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                      formData.role === 'artist'
                        ? "border-primary bg-accent shadow-token-sm"
                        : "border-border hover:border-primary/50 hover:bg-accent/60",
                      loading && "opacity-50 cursor-not-allowed"
                    )}
                  >
                    <div className={cn(
                      "w-10 h-10 rounded-xl flex items-center justify-center mb-3 transition-colors",
                      formData.role === 'artist' ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground group-hover:bg-accent group-hover:text-accent-foreground"
                    )}>
                      <Palette className="h-5 w-5" />
                    </div>
                    <div className="font-semibold text-foreground text-subhead">Artist</div>
                    <div className="text-xs text-muted-foreground mt-0.5 leading-relaxed">Showcase & earn from your creativity</div>
                    {formData.role === 'artist' && (
                      <div className="absolute top-3 right-3">
                        <CheckCircle2 className="h-5 w-5 text-primary" />
                      </div>
                    )}
                  </button>

                  {/* Client Card */}
                  <button
                    type="button"
                    role="radio"
                    aria-checked={formData.role === 'client'}
                    onClick={() => setFormData({...formData, role: 'client'})}
                    disabled={loading}
                    className={cn(
                      "relative p-4 sm:p-5 rounded-xl border-2 text-left transition-all duration-200 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                      formData.role === 'client'
                        ? "border-primary bg-accent shadow-token-sm"
                        : "border-border hover:border-primary/50 hover:bg-accent/60",
                      loading && "opacity-50 cursor-not-allowed"
                    )}
                  >
                    <div className={cn(
                      "w-10 h-10 rounded-xl flex items-center justify-center mb-3 transition-colors",
                      formData.role === 'client' ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground group-hover:bg-accent group-hover:text-accent-foreground"
                    )}>
                      <Users className="h-5 w-5" />
                    </div>
                    <div className="font-semibold text-foreground text-subhead">Client</div>
                    <div className="text-xs text-muted-foreground mt-0.5 leading-relaxed">Find & hire talented artists</div>
                    {formData.role === 'client' && (
                      <div className="absolute top-3 right-3">
                        <CheckCircle2 className="h-5 w-5 text-primary" />
                      </div>
                    )}
                  </button>
                </div>
              </div>
              {/* Google Sign Up */}
              <button
                type="button"
                onClick={() => handleSocialSignup("Google")}
                disabled={loading || isSubmitting}
                className="w-full flex items-center justify-center gap-3 h-12 px-4 rounded-xl border border-border bg-card text-foreground font-medium text-sm hover:bg-accent hover:text-accent-foreground transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                <svg className="h-5 w-5 flex-shrink-0" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                </svg>
                <span>Sign up with Google</span>
              </button>
 
              {/* Divider */}
              <div className="relative my-6">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t border-border" />
                </div>
                <div className="relative flex justify-center">
                  <span className="bg-card dark:bg-background px-4 text-xs text-muted-foreground uppercase tracking-wider">or sign up with email</span>
                </div>
              </div>
              {/* Email Form */}
              <form onSubmit={handleSubmit} className="space-y-4" data-testid="signup-form">
                {/* Full Name */}
                <div className="space-y-1.5">
                  <Label htmlFor="signup-name" className="text-footnote font-semibold text-foreground">Full name</Label>
                  <div className={cn(
                    "relative rounded-xl border transition-all duration-200",
                    focusedField === 'name' ? "border-primary ring-2 ring-ring/25 shadow-token-xs" : "border-border hover:border-muted-foreground/40"
                  )}>
                    <Input
                      id="signup-name"
                      name="name"
                      type="text"
                      autoComplete="name"
                      placeholder="Jane Doe"
                      value={formData.name}
                      onChange={handleChange}
                      onFocus={() => setFocusedField('name')}
                      onBlur={() => setFocusedField(null)}
                      required
                      disabled={loading}
                      data-testid="signup-name-input"
                      className="h-12 text-subhead border-0 rounded-xl bg-transparent focus-visible:ring-0 focus-visible:ring-offset-0 px-4 placeholder:text-muted-foreground/70"
                    />
                  </div>
                </div>

                {/* Email */}
                <div className="space-y-1.5">
                  <Label htmlFor="signup-email" className="text-footnote font-semibold text-foreground">Email address</Label>
                  <div className={cn(
                    "relative rounded-xl border transition-all duration-200",
                    focusedField === 'email' ? "border-primary ring-2 ring-ring/25 shadow-token-xs" : "border-border hover:border-muted-foreground/40"
                  )}>
                    <Input
                      id="signup-email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      placeholder="name@example.com"
                      value={formData.email}
                      onChange={handleChange}
                      onFocus={() => setFocusedField('email')}
                      onBlur={() => setFocusedField(null)}
                      required
                      disabled={loading}
                      data-testid="signup-email-input"
                      className="h-12 text-subhead border-0 rounded-xl bg-transparent focus-visible:ring-0 focus-visible:ring-offset-0 px-4 placeholder:text-muted-foreground/70"
                    />
                  </div>
                </div>
 
                {/* Password */}
                <div className="space-y-1.5">
                  <Label htmlFor="signup-password" className="text-footnote font-semibold text-foreground">Password</Label>
                  <div className={cn(
                    "relative rounded-xl border transition-all duration-200",
                    focusedField === 'password' ? "border-primary ring-2 ring-ring/25 shadow-token-xs" : "border-border hover:border-muted-foreground/40"
                  )}>
                    <Input
                      id="signup-password"
                      name="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
                      minLength={6}
                      value={formData.password}
                      onChange={handleChange}
                      onFocus={() => setFocusedField('password')}
                      onBlur={() => setFocusedField(null)}
                      required
                      disabled={loading}
                      data-testid="signup-password-input"
                      className="h-12 text-subhead border-0 rounded-xl bg-transparent focus-visible:ring-0 focus-visible:ring-offset-0 px-4 pr-12 placeholder:text-muted-foreground/70"
                    />
                    <button
                      type="button"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      data-testid="signup-password-toggle"
                      className="absolute inset-y-0 right-0 w-11 flex items-center justify-center rounded-r-xl text-muted-foreground hover:text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      onClick={() => setShowPassword(!showPassword)}
                    >
                      {showPassword ? <EyeOff className="h-5 w-5" aria-hidden="true" /> : <Eye className="h-5 w-5" aria-hidden="true" />}
                    </button>
                  </div>
                </div>
 
                {/* Confirm Password */}
                <div className="space-y-1.5">
                  <Label htmlFor="signup-confirm-password" className="text-footnote font-semibold text-foreground">Confirm password</Label>
                  <div className={cn(
                    "relative rounded-xl border transition-all duration-200",
                    focusedField === 'confirmPassword' ? "border-primary ring-2 ring-ring/25 shadow-token-xs" : "border-border hover:border-muted-foreground/40"
                  )}>
                    <Input
                      id="signup-confirm-password"
                      name="confirmPassword"
                      type={showConfirmPassword ? "text" : "password"}
                      autoComplete="new-password"
                      minLength={6}
                      value={formData.confirmPassword}
                      onChange={handleChange}
                      onFocus={() => setFocusedField('confirmPassword')}
                      onBlur={() => setFocusedField(null)}
                      required
                      disabled={loading}
                      data-testid="signup-confirm-password-input"
                      className="h-12 text-subhead border-0 rounded-xl bg-transparent focus-visible:ring-0 focus-visible:ring-offset-0 px-4 pr-12 placeholder:text-muted-foreground/70"
                    />
                    <button
                      type="button"
                      aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                      data-testid="signup-confirm-password-toggle"
                      className="absolute inset-y-0 right-0 w-11 flex items-center justify-center rounded-r-xl text-muted-foreground hover:text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    >
                      {showConfirmPassword ? <EyeOff className="h-5 w-5" aria-hidden="true" /> : <Eye className="h-5 w-5" aria-hidden="true" />}
                    </button>
                  </div>
                </div>

                {/* Password rules. Always rendered, so ticking one off recolours
                    text in place instead of pushing the form down as you type. */}
                <ul className="flex flex-wrap gap-x-4 gap-y-1" aria-live="polite">
                  {passwordChecks.map((check) => (
                    <li key={check.label} className="flex items-center gap-1.5">
                      <div
                        className={cn(
                          "w-1.5 h-1.5 rounded-full transition-colors duration-200",
                          check.met ? "bg-primary" : "bg-muted-foreground/40",
                        )}
                        aria-hidden="true"
                      />
                      <span
                        className={cn(
                          "text-xs transition-colors duration-200",
                          check.met ? "text-primary" : "text-muted-foreground",
                        )}
                      >
                        {check.label}
                        <span className="sr-only">{check.met ? " — done" : " — not yet"}</span>
                      </span>
                    </li>
                  ))}
                </ul>

                {/* Terms */}
                <div className="flex items-start gap-3 pt-1">
                  <Checkbox
                    id="signup-terms"
                    checked={formData.acceptTerms}
                    onCheckedChange={(checked) => setFormData({...formData, acceptTerms: checked as boolean})}
                    disabled={loading}
                    className="mt-0.5"
                  />
                  <Label htmlFor="signup-terms" className="text-xs text-muted-foreground leading-relaxed cursor-pointer">
                    I accept the{" "}
                    <Link to="/terms-of-service" className="text-primary hover:text-primary/80 font-medium underline">Terms of Service</Link>
                    {" "}and{" "}
                    <Link to="/privacy-policy" className="text-primary hover:text-primary/80 font-medium underline">Privacy Policy</Link>
                    <span className="text-destructive" aria-hidden="true"> *</span>
                  </Label>
                </div>

                {/* Submit */}
                <Button
                  type="submit"
                  data-testid="signup-submit-button"
                  className="w-full h-12 rounded-xl bg-brand-gradient hover:bg-brand-gradient-hover text-primary-foreground font-medium text-subhead shadow-token-brand transition-[background-color,border-color,color,fill,stroke] duration-200 group mt-2"
                  loading={isSubmitting || loading}
                  loadingText="Creating account…"
                >
                  <span className="flex items-center gap-2">
                    Create account
                    <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                  </span>
                </Button>
              </form>
              </>
              )}
            </div>
          </div>

          {/* Minimal footer */}
          <div className="px-6 py-4 text-center text-xs text-muted-foreground bg-card dark:bg-background border-t border-border">
            Protected by industry-standard encryption
          </div>
        </div>
      </div>
      {!isModal && <Footer />}
    </div>
  );
};

export default Signup;
