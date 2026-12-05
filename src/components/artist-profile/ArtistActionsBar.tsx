
import React from "react";
import { MessageCircle, Save, FilePlus, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface ArtistActionsBarProps {
  isFollowing: boolean;
  onFollow: () => void;
  onMessage: () => void;
  isSaved: boolean;
  onSave: () => void;
  onRequest: () => void;
  loadingFollow?: boolean;
  loadingSave: boolean;
  canMessage?: boolean;
}

const ArtistActionsBar: React.FC<ArtistActionsBarProps> = ({
  isFollowing,
  onFollow,
  onMessage,
  isSaved,
  onSave,
  onRequest,
  loadingFollow = false,
  loadingSave,
  canMessage = true,
}) => {
  return (
    <div className="grid grid-cols-1 gap-3 w-full">
      {/* Primary Follow Button - Full width responsive */}
      <Button
        onClick={onFollow}
        loading={loadingFollow}
        variant={isFollowing ? "secondary" : "default"}
        className={cn(
          "w-full relative min-h-14 rounded-2xl font-semibold text-subhead tracking-tight transition-all duration-300",
          isFollowing
            ? "bg-success text-success-foreground hover:bg-success/90"
            : "bg-primary hover:bg-primary/90 text-primary-foreground active:scale-95"
        )}
      >
        {!loadingFollow && <UserPlus className="mr-2 h-5 w-5" />}
        {isFollowing ? "Following" : "Follow artist"}
      </Button>

      {/* Message Button - High Contrast Glass Style */}
      <Button
        onClick={onMessage}
        disabled={!canMessage}
        variant="ghost"
        className={cn(
          "w-full min-h-14 rounded-2xl font-semibold text-subhead transition-all duration-300 relative isolate overflow-hidden",
          !canMessage 
            ? "opacity-50 cursor-not-allowed bg-muted" 
            : "liquid-glass-dark liquid-glass-dark-hover active:scale-95"
        )}
      >
        {!canMessage && <div className="absolute inset-0 bg-black/5 z-[-1]" />}
        <MessageCircle className="mr-2 h-5 w-5 drop-shadow-md" />
        <span className="drop-shadow-md">
          {canMessage ? 'Message artist' : 'Messaging unavailable'}
        </span>
        {canMessage && (
          <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent -translate-x-[100%] group-hover:translate-x-[100%] transition-transform duration-1000" />
        )}
      </Button>

      {/* Secondary Actions - 2 column grid on small screens, expands later */}
      <div className="grid grid-cols-1 min-[390px]:grid-cols-2 gap-3">
        <Button
          onClick={onSave}
          variant="outline"
          disabled={loadingSave}
          className={cn(
            "min-h-14 rounded-2xl font-semibold text-subhead transition-all duration-300",
            isSaved 
              ? "bg-primary/10 border-primary text-primary" 
              : "border-border text-foreground hover:bg-muted"
          )}
        >
          <Save className={cn("mr-2 h-4 w-4 sm:h-5 sm:w-5", isSaved && "fill-current")} />
          {isSaved ? "Saved" : "Save"}
        </Button>

        <Button
          onClick={onRequest}
          variant="outline"
          className="min-h-14 rounded-2xl font-semibold text-subhead border-border text-foreground hover:bg-muted transition-[background-color,border-color,color,fill,stroke] duration-300"
        >
          <FilePlus className="mr-2 h-4 w-4 sm:h-5 sm:w-5" />
          Request work
        </Button>
      </div>
    </div>
  );
};

export default ArtistActionsBar;
