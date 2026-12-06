import React, { useState } from "react";
import { cn } from "@/lib/utils";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { ModeToggle } from "@/components/ModeToggle";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useIsMobile } from "@/hooks/use-mobile";
import { Home, Users, Search as SearchIcon, TrendingUp, X } from "lucide-react";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import NotificationBell from "@/components/NotificationBell";
import MessageBadge from "@/components/MessageBadge";
import { getOptimizedImageUrl, ImagePresets } from "@/lib/image-optimization";

// Serial position effect — the two most-used destinations sit at the ends and
// the least-used in the middle. Ranked from the product's core task (assumed,
// no usage data): browsing work first, finding artists last; Home is in the
// middle because the logo already links home (Jakob's law).
// Home first: it is the destination people expect at the left of a nav and
// the one the logo also points at. Then the two ways to browse, then the
// editorial cut last.
const menuItems = [{
  name: "Home",
  path: "/",
  icon: <Home size={20} />
}, {
  name: "Explore",
  path: "/explore",
  icon: <SearchIcon size={20} />
}, {
  name: "Artists",
  path: "/explore-artists",
  icon: <Users size={20} />
}, {
  name: "Trending",
  path: "/trending",
  icon: <TrendingUp size={20} />
}];

const Navbar = () => {
  const {
    user,
    signOut,
    profile
  } = useAuth();
  const {
    isAdmin
  } = useIsAdmin();
  const location = useLocation();
  const [isOpen, setIsOpen] = useState(false);
  const isMobile = useIsMobile();
  const toggleMenu = () => setIsOpen(!isOpen);
  const closeMenu = () => setIsOpen(false);


  // Auto-close mobile menu on route change
  React.useEffect(() => {
    setIsOpen(false);
  }, [location.pathname]);

  // Lock body scroll while mobile menu is open
  React.useEffect(() => {
    if (!isOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [isOpen]);

  const handleLogoClick = (e: React.MouseEvent) => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({
      top: 0,
      behavior: reduced ? "auto" : "smooth"
    });
    if (location.pathname === "/") {
      e.preventDefault();
    }
  };

  return (
    <nav className="fixed top-0 z-50 w-full pt-[var(--safe-top)]">
      {/* The real material, not a translucent slab: .liquid-glass carries the
          same blur, saturation and rim as every other glass surface, so the
          header belongs to the same system as the dashboard bar and the menus.
          No border-b — the rim's lower inset line already draws that edge. */}
      {/* 64px at every width. It was sm:h-20, so on desktop the bar was 80px
          tall before a single word of the page had been read, and every sticky
          offset below had to be pushed down to clear it.

          Horizontal padding was sm:px-8 lg:px-12, which held the logo 48px off
          the left edge on a large screen — far enough that it read as inset
          rather than as the corner mark it is. px-4/px-6 puts it in the corner
          and lines its left edge up with the content below. */}
      <div className="liquid-glass mx-auto flex h-16 w-full max-w-none items-center justify-between gap-3 px-3 sm:px-4 lg:px-6">


        {/* Left: logo + desktop menu */}
        <div className="flex items-center gap-4 lg:gap-8">
          {/* Logo */}
          <Link to="/" aria-label="Artswarit — home" onClick={handleLogoClick} className="relative group flex h-11 w-11 shrink-0 items-center justify-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background">
            <div aria-hidden="true" className="pointer-events-none absolute -inset-2 bg-primary/5 rounded-full blur-xl opacity-0 group-hover:opacity-100 transition-opacity duration-150" />
            <img decoding="async" {...({ fetchpriority: "high" } as { fetchpriority?: "high" | "low" | "auto" })}
              src="/icons/artswarit-logo-96.png" 
              alt="Artswarit Logo" 
              className="relative h-10 w-10 object-contain transition-transform duration-500 ease-apple group-hover:scale-105 group-active:scale-95 sm:h-11 sm:w-11" 
            />
          </Link>

          {/* Desktop nav */}
          <div className="hidden lg:flex items-center gap-1">
            {menuItems.map(item => (
              <Link 
                key={item.name} 
                to={item.path} 
                aria-current={location.pathname === item.path ? "page" : undefined}
                className={cn(
                  "group relative flex items-center gap-2 h-11 rounded-md px-4 py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background text-subhead font-medium tracking-normal transition-colors duration-150 ease-apple",
                  location.pathname === item.path 
                    ? "bg-primary/10 text-primary" 
                    : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                )}
              >
                <span className={cn(
                  "transition-colors duration-150 ease-apple",
                  location.pathname === item.path ? "text-primary" : "text-muted-foreground group-hover:text-primary"
                )}>
                  {item.icon}
                </span>
                <span>{item.name}</span>
              </Link>
            ))}

          </div>
        </div>

        {/* Right side controls */}
        <div className="flex items-center gap-2 sm:gap-4">
          {/* The theme switch is deliberately NOT in the header. It is a
              set-once preference, not a navigation action, and giving it
              permanent space in the top bar next to Messages, Notifications
              and the account menu overstated it. It lives in the menu
              (mobile) and the account dropdown (desktop) instead. */}

          {user ? (
            <div className="flex items-center gap-1 sm:gap-3">
              <div className="flex items-center gap-1 sm:gap-2 pr-1 sm:pr-2 border-r border-muted/20">
                <MessageBadge />
                <NotificationBell />
              </div>
              
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" aria-label="Account menu" className="relative h-11 w-11 sm:h-12 sm:w-12 p-0 rounded-2xl hover:bg-primary/5 transition-[transform,background-color,border-color,color] duration-150 group">
                    <Avatar className="h-8 w-8 sm:h-10 sm:w-10 rounded-xl border-2 border-background shadow-sm transition-transform group-hover:scale-105 group-active:scale-95">
                      <AvatarImage src={getOptimizedImageUrl(profile?.avatar_url || user?.user_metadata?.avatar_url || '', ImagePresets.AVATAR)} />
                      <AvatarFallback className="bg-primary/5 text-primary text-xs font-semibold">
                        {(profile?.full_name || user?.user_metadata?.full_name || user?.email || 'U').charAt(0).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div className="absolute -bottom-1 -right-1 h-4 w-4 bg-success border-2 border-background dark:border-card rounded-full shadow-sm opacity-0 scale-50 group-hover:opacity-100 group-hover:scale-100 transition-[transform,opacity] duration-200 ease-apple" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="w-56 p-2 z-50 rounded-2xl liquid-glass" align="end" sideOffset={8}>
                  <div className="px-3 py-2.5 mb-2">
                    <p className="text-xs font-medium uppercase tracking-[0.08em] text-muted-foreground">Account</p>
                    <p className="text-sm font-medium truncate mt-1">{user.email}</p>
                  </div>
                  <DropdownMenuSeparator className="bg-muted/50" />
                  <DropdownMenuItem asChild className="rounded-xl focus:bg-primary/5 focus:text-primary cursor-pointer py-2.5 font-medium">
                    <Link to={isAdmin ? "/admin-dashboard" : (profile?.role || user?.user_metadata?.role) === "artist" ? "/artist-dashboard" : "/client-dashboard"}>
                      <Home className="mr-2 h-4 w-4" />
                      Dashboard
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator className="bg-muted/50" />
                  {/* ModeToggle existed but was rendered nowhere in the app, so
                      dark mode was unreachable despite the ThemeProvider and
                      every dark: variant being in place.

                      Deliberately NOT a DropdownMenuItem: Radix closes the menu
                      on select, so flipping the switch would dismiss the menu
                      before you could see the theme change. */}
                  <div className="flex items-center justify-between gap-3 rounded-xl px-3 py-2.5">
                    <span className="text-sm font-medium">Dark mode</span>
                    <ModeToggle />
                  </div>
                  <DropdownMenuSeparator className="bg-muted/50" />
                  <DropdownMenuItem onClick={signOut} className="rounded-xl focus:bg-destructive/10 focus:text-destructive cursor-pointer py-2.5 font-medium text-destructive">
                    Log out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          ) : (
            <div className="hidden sm:flex items-center gap-2">
              <Button variant="ghost" asChild className="h-11 rounded-full px-5 text-subhead font-medium text-foreground transition-[transform,background-color,border-color,color] duration-150 ease-apple hover:bg-muted/60">
                <Link to="/login">Log in</Link>
              </Button>
              <Button asChild className="h-11 rounded-full bg-brand-gradient px-5 text-subhead font-semibold text-primary-foreground border-none shadow-token-brand transition-[transform,box-shadow] duration-200 ease-apple active:scale-[0.97]">
                <Link to="/signup">Sign up</Link>
              </Button>
            </div>
          )}


          {/* Mobile Menu Toggle */}
          <Button 
            variant="ghost" 
            onClick={toggleMenu} 
            aria-expanded={isOpen}
            aria-controls="mobile-menu"
            className="lg:hidden h-12 w-12 p-0 rounded-xl hover:bg-primary/5 text-primary transition-[transform,background-color] duration-150 active:scale-[0.97] flex items-center justify-center min-h-[48px] min-w-[48px]"
          >
            <span className="sr-only">{isOpen ? "Close menu" : "Open menu"}</span>
            {isOpen ? (
              <X className="h-6 w-6" aria-hidden="true" />
            ) : (
              <div className="flex flex-col items-center justify-center gap-1.5 w-6 h-6">
                <div className="w-6 h-0.5 bg-current rounded-full" />
                <div className="w-4 h-0.5 bg-current rounded-full ml-auto" />
                <div className="w-6 h-0.5 bg-current rounded-full" />
              </div>
            )}
          </Button>
        </div>
      </div>

      {/* Modern Mobile Menu Overlay */}
      {isOpen && (
        <div 
          className="lg:hidden fixed inset-0 bg-black/20 dark:bg-black/40 backdrop-blur-sm z-40 transition-opacity duration-300"
          onClick={closeMenu}
        />
      )}

      {/* Mobile menu. Anchored to the right corner under the trigger, not
          stretched across the full width: on a tablet a full-bleed sheet made
          four nav links look like a takeover. It is a menu, so it should be
          the size of its contents and sit under the button that opened it. */}
      {isOpen && (
        <div id="mobile-menu" className="lg:hidden absolute top-full right-0 w-[min(20rem,calc(100vw-1.5rem))] p-3 animate-in fade-in slide-in-from-top-2 duration-200 z-50">
          {/* scrollbar-hide: the panel still scrolls when the menu is taller
              than the viewport, but a native scrollbar track cutting down the
              side of a glass surface ruins it — and with this few items it
              almost never actually needs to scroll. */}
          <div className="liquid-glass rounded-3xl overflow-y-auto scrollbar-hide max-h-[calc(100dvh-4rem-var(--safe-top)-var(--safe-bottom)-2rem)] sm:max-h-[calc(100dvh-5rem-var(--safe-top)-var(--safe-bottom)-2rem)]">
            {/* pb must ADD to the p-4, not replace it. `pb-[var(--safe-bottom)]`
                overrode the padding-bottom from p-4, so on any device where
                safe-bottom is 0 the last row sat flush against the panel edge
                and looked cut off. */}
            <div className="p-3 space-y-1 pb-[calc(0.75rem+var(--safe-bottom))]">
              {menuItems.map(item => (
                <Link 
                  to={item.path} 
                  key={item.name} 
                  aria-current={location.pathname === item.path ? "page" : undefined}
                  className={cn(
                    "flex min-h-[44px] items-center gap-3 px-4 py-2.5 rounded-xl font-medium transition-[transform,background-color,border-color,color] duration-150 ease-apple",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-popover",
                    location.pathname === item.path
                      ? "bg-primary text-primary-foreground liquid-glass-active"
                      : "text-foreground hover:bg-foreground/5 hover:text-primary"
                  )}
                  onClick={closeMenu}
                >
                  <span className={cn(
                    location.pathname === item.path ? "text-primary-foreground" : "text-primary"
                  )}>
                    {item.icon}
                  </span>
                  <span className="text-base tracking-normal">{item.name}</span>
                </Link>
              ))}
              
              {!user && (
                /* Same two roles as the desktop header, so they get the same
                   two styles and the same two labels (law of similarity). */
                <div className="grid grid-cols-2 gap-3 pt-4 border-t border-border/60 mt-4">
                  <Button variant="ghost" asChild className="rounded-full h-11 font-medium text-foreground hover:bg-muted/60" onClick={closeMenu}>
                    <Link to="/login" state={{ backgroundLocation: location }}>Log in</Link>
                  </Button>
                  <Button asChild className="rounded-full h-11 font-semibold bg-brand-gradient text-primary-foreground border-none shadow-token-brand" onClick={closeMenu}>
                    <Link to="/signup" state={{ backgroundLocation: location }}>Sign up</Link>
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </nav>
  );
};

export default Navbar;
