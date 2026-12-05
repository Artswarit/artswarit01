import { useLocation, Link } from "react-router-dom";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Home, Search } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";

const NotFound = () => {
  const location = useLocation();

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);
  }, [location.pathname]);

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Navbar />

      <div className="flex-1 flex flex-col items-center justify-center px-4">
        {/* Ambient blobs */}
        <div aria-hidden="true" className="fixed inset-0 pointer-events-none overflow-hidden">
          <div className="absolute -top-32 -left-32 w-96 h-96 bg-primary/10 rounded-full blur-3xl" />
          <div className="absolute -bottom-32 -right-32 w-96 h-96 bg-primary/10 rounded-full blur-3xl" />
        </div>

        <div className="relative z-10 text-center max-w-md w-full space-y-8">
          {/* Decoration only — it carries no information, so it is hidden
              from assistive tech and can never take a click. */}
          <div aria-hidden="true" className="pointer-events-none relative inline-block select-none">
            <div className="text-[8rem] sm:text-[10rem] font-bold leading-none tracking-[-0.022em] text-brand-gradient">
              404
            </div>
            <div className="absolute inset-0 text-[8rem] sm:text-[10rem] font-bold leading-none tracking-[-0.022em] text-brand-gradient blur-2xl opacity-30">
              404
            </div>
          </div>

          {/* Tip 19 — an empty state says what is empty, why, and offers one
              next step. The cause here is "it failed to load / no such page",
              so the step is the way back into real content. */}
          <div className="space-y-2">
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">Page not found</h1>
            <p className="text-muted-foreground leading-[1.5]">
              Nothing lives at{" "}
              <code className="bg-muted px-2 py-0.5 rounded text-sm font-mono text-primary break-all">
                {location.pathname}
              </code>
              . The link may be out of date.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            {/* One filled button, and it is the next step (Von Restorff). */}
            <Button asChild size="lg" className="gap-2 rounded-xl font-semibold shadow-token-brand">
              <Link to="/explore">
                <Search className="h-5 w-5" />
                Browse artwork
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg" className="gap-2 rounded-xl font-medium">
              <Link to="/">
                <Home className="h-5 w-5" />
                Go to home page
              </Link>
            </Button>
          </div>
        </div>
      </div>

      <Footer />
    </div>
  );
};

export default NotFound;
