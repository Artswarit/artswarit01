
import { ThemeProvider } from "next-themes";
import { RealtimeProvider } from "./providers/RealtimeProvider";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import React, { lazy, Suspense } from "react";
import { Navigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import ScrollToTop from "./components/ScrollToTop";
import { StripeReturnTracker } from "./components/analytics/StripeReturnTracker";
import { AuthLinkErrorHandler } from "./components/auth/AuthLinkErrorHandler";
import { useScrollAnchor } from "./hooks/useScrollAnchor";
import { AuthProvider } from "./contexts/AuthContext";
import { CurrencyProvider } from "./contexts/CurrencyContext";
import { TopLoadingBar } from "./components/TopLoadingBar";
import LogoLoader from "./components/ui/LogoLoader";
import IntroSplashGate from "./components/IntroSplashGate";
import { useScrollbarAutoHide } from "./hooks/useScrollbarAutoHide";
import Index from "./pages/Index";
import ProtectedRoute from "./components/ProtectedRoute";

// Route-level code splitting — keep landing page eager, lazy-load the rest
const Login = lazy(() => import("./pages/Login"));
const Signup = lazy(() => import("./pages/Signup"));
const ForgotPassword = lazy(() => import("./pages/ForgotPassword"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const EmailVerification = lazy(() => import("./pages/EmailVerification"));
const Explore = lazy(() => import("./pages/Explore"));
const ExploreArtists = lazy(() => import("./pages/ExploreArtists"));
const Categories = lazy(() => import("./pages/Categories"));
const ArtistProfile = lazy(() => import("./pages/ArtistProfile"));
const UserProfile = lazy(() => import("./pages/UserProfile"));
const ArtworkDetails = lazy(() => import("./pages/ArtworkDetails"));
const ReviewRedirect = lazy(() => import("./pages/ReviewRedirect"));
const ArtistDashboard = lazy(() => import("./pages/ArtistDashboard"));
const ClientDashboard = lazy(() => import("./pages/ClientDashboard"));
const AdminDashboard = lazy(() => import("./pages/AdminDashboard"));
const AboutUs = lazy(() => import("./pages/AboutUs"));
const TermsOfService = lazy(() => import("./pages/TermsOfService"));
const PrivacyPolicy = lazy(() => import("./pages/PrivacyPolicy"));
const RefundPolicy = lazy(() => import("./pages/RefundPolicy"));
const ContactUs = lazy(() => import("./pages/ContactUs"));
const NotFound = lazy(() => import("./pages/NotFound"));
const Notifications = lazy(() => import("./pages/Notifications"));

const LiveStreaming = lazy(() => import("./pages/LiveStreaming"));
const Collections = lazy(() => import("./pages/Collections"));
const Trending = lazy(() => import("./pages/Trending"));
const Recommendations = lazy(() => import("./pages/Recommendations"));
const Commissions = lazy(() => import("./pages/Commissions"));
const Events = lazy(() => import("./pages/Events"));
const Merchandise = lazy(() => import("./pages/Merchandise"));
const UniversalChatbot = lazy(() => import("./components/UniversalChatbot"));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 minutes
      gcTime: 1000 * 60 * 30, // 30 minutes
      retry: 1,
      refetchOnWindowFocus: false,
      refetchOnReconnect: true,
    },
  },
});

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; errorMessage: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }
  static getDerivedStateFromError(error: unknown) {
    return { hasError: true, errorMessage: error instanceof Error ? error.message : 'Unknown error' };
  }
  componentDidCatch(error: unknown, info: React.ErrorInfo) {
    console.error('🚨 ErrorBoundary caught an error:', error, info.componentStack);
    // Auto-recover from stale lazy-chunk imports after a deploy (avoids white screen)
    const msg = error instanceof Error ? error.message : String(error);
    if (/Loading chunk|Failed to fetch dynamically imported module|Importing a module script failed/i.test(msg)) {
      const key = '__chunk_reload_at';
      const last = Number(sessionStorage.getItem(key) || 0);
      if (Date.now() - last > 10_000) {
        sessionStorage.setItem(key, String(Date.now()));
        window.location.reload();
      }
    }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background px-4">
          <div className="max-w-md w-full text-center space-y-6">
            <div className="flex justify-center text-yellow-500"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-16 h-16"><path fillRule="evenodd" d="M9.401 3.003c1.155-2 4.043-2 5.197 0l7.355 12.748c1.154 2-.29 4.5-2.599 4.5H4.645c-2.309 0-3.752-2.5-2.598-4.5L9.4 3.003zM12 8.25a.75.75 0 01.75.75v3.75a.75.75 0 01-1.5 0V9a.75.75 0 01.75-.75zm0 8.25a.75.75 0 100-1.5.75.75 0 000 1.5z" clipRule="evenodd"/></svg></div>
            <div className="space-y-2">
              <h1 className="text-2xl font-bold tracking-tight">Something went wrong</h1>
              <p className="text-sm text-muted-foreground">
                {this.state.errorMessage || 'An unexpected error occurred in this part of the application.'}
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <button
                onClick={() => this.setState({ hasError: false, errorMessage: '' })}
                className="px-6 py-2.5 rounded-xl bg-primary text-primary-foreground font-bold text-sm hover:bg-primary/90 transition-colors"
              >
                Try Again
              </button>
              <button
                onClick={() => window.location.href = '/'}
                className="px-6 py-2.5 rounded-xl border border-border font-bold text-sm hover:bg-muted transition-colors"
              >
                Go Home
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children as React.ReactElement;
  }
}

const PageTransition = ({ children }: { children: React.ReactNode }) => (
  <motion.div
    initial={{ opacity: 0 }}
    animate={{ opacity: 1 }}
    exit={{ opacity: 0 }}
    transition={{ duration: 0.12, ease: "easeOut" }}
    style={{ willChange: "opacity" }}
  >
    {children}
  </motion.div>
);

// Transparent for the first 200 ms so fast chunk loads don't flash a spinner,
// then falls back to the branded logo loader so slow networks never sit on a
// blank white screen between routes.
const RouteFallback = () => {
  const [show, setShow] = React.useState(false);
  React.useEffect(() => {
    const id = window.setTimeout(() => setShow(true), 200);
    return () => window.clearTimeout(id);
  }, []);
  if (!show) return null;
  return (
    <LogoLoader text="Loading…" fullPage />
  );
};

const DeferredUniversalChatbot = () => {
  const [ready, setReady] = React.useState(false);

  React.useEffect(() => {
    const idle = (window as any).requestIdleCallback || ((cb: () => void) => window.setTimeout(cb, 1600));
    const cancelIdle = (window as any).cancelIdleCallback || window.clearTimeout;
    const id = idle(() => setReady(true));
    return () => cancelIdle(id);
  }, []);

  if (!ready) return null;

  return (
    <Suspense fallback={null}>
      <UniversalChatbot />
    </Suspense>
  );
};

const AppRoutes = () => {
  const location = useLocation();
  useScrollAnchor("availability-calendar");

  return (
    <ErrorBoundary>
      <ScrollToTop />
      <StripeReturnTracker />
      <AuthLinkErrorHandler />
      <DeferredUniversalChatbot />
      <AnimatePresence mode="wait">
        <Suspense fallback={<RouteFallback />}>
          <Routes location={location}>
            <Route path="/" element={<PageTransition><Index /></PageTransition>} />
            <Route path="/login" element={<PageTransition><Login /></PageTransition>} />
            <Route path="/signup" element={<PageTransition><Signup /></PageTransition>} />
            <Route path="/forgot-password" element={<PageTransition><ForgotPassword /></PageTransition>} />
            <Route path="/reset-password" element={<PageTransition><ResetPassword /></PageTransition>} />
            <Route path="/verify-email" element={<PageTransition><EmailVerification /></PageTransition>} />
            <Route path="/explore" element={<PageTransition><Explore /></PageTransition>} />
            <Route path="/explore-artists" element={<PageTransition><ExploreArtists /></PageTransition>} />
            {/* Aliases for legacy/marketing links — keep them out of NotFound */}
            <Route path="/artists" element={<Navigate to="/explore-artists" replace />} />
            <Route path="/search" element={<Navigate to="/explore" replace />} />
            <Route path="/categories" element={<PageTransition><Categories /></PageTransition>} />
            <Route path="/artist/:id" element={<PageTransition key="artist-public"><ArtistProfile /></PageTransition>} />
            <Route path="/profile/:id" element={<PageTransition key="user-public"><UserProfile /></PageTransition>} />
            <Route path="/review/:id" element={<PageTransition key="review"><ReviewRedirect /></PageTransition>} />
            <Route path="/artwork/:id" element={<PageTransition key="artwork"><ArtworkDetails /></PageTransition>} />
            <Route path="/artist-dashboard" element={<ProtectedRoute requiredRole="artist"><PageTransition key="artist-dashboard"><ArtistDashboard /></PageTransition></ProtectedRoute>} />
            <Route path="/client-dashboard" element={<ProtectedRoute requiredRole="client"><PageTransition key="client-dashboard"><ClientDashboard /></PageTransition></ProtectedRoute>} />
            <Route path="/admin-dashboard" element={<ProtectedRoute adminOnly requiredRole="admin"><PageTransition><AdminDashboard /></PageTransition></ProtectedRoute>} />
            <Route path="/about-us" element={<PageTransition><AboutUs /></PageTransition>} />
            <Route path="/terms-of-service" element={<PageTransition><TermsOfService /></PageTransition>} />
            <Route path="/privacy-policy" element={<PageTransition><PrivacyPolicy /></PageTransition>} />
            <Route path="/refund-policy" element={<PageTransition><RefundPolicy /></PageTransition>} />
            <Route path="/contact-us" element={<PageTransition><ContactUs /></PageTransition>} />
            
            <Route path="/live-streaming" element={<PageTransition><LiveStreaming /></PageTransition>} />
            <Route path="/collections" element={<PageTransition><Collections /></PageTransition>} />
            <Route path="/trending" element={<PageTransition><Trending /></PageTransition>} />
            <Route path="/recommendations" element={<PageTransition><Recommendations /></PageTransition>} />
            <Route path="/commissions" element={<PageTransition><Commissions /></PageTransition>} />
            <Route path="/events" element={<PageTransition><Events /></PageTransition>} />
            <Route path="/merchandise" element={<PageTransition><Merchandise /></PageTransition>} />
            <Route path="/notifications" element={<ProtectedRoute><PageTransition><Notifications /></PageTransition></ProtectedRoute>} />
            <Route path="*" element={<PageTransition><NotFound /></PageTransition>} />
          </Routes>
        </Suspense>
      </AnimatePresence>
    </ErrorBoundary>
  );
};

const App = () => {
  // Fades the custom scrollbar thumb in while scrolling and out when idle.
  useScrollbarAutoHide();

  return (
    <BrowserRouter>
      <ErrorBoundary>
        {/* ModeToggle calls next-themes' useTheme(), but no ThemeProvider was
            ever mounted, so setTheme() was a no-op and the toggle could not
            change the theme. attribute="class" is what Tailwind's
            darkMode: ["class"] config expects. */}
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
        <IntroSplashGate />
        <TopLoadingBar />
        <QueryClientProvider client={queryClient}>
          <TooltipProvider>
            <AuthProvider>
              <CurrencyProvider>
                <RealtimeProvider>
                  <Toaster />
                  <Sonner />
                  <AppRoutes />
                </RealtimeProvider>
              </CurrencyProvider>
            </AuthProvider>
          </TooltipProvider>
        </QueryClientProvider>
        </ThemeProvider>
      </ErrorBoundary>
    </BrowserRouter>
  );
};

export default App;
