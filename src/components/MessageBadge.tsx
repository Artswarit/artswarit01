import React from 'react';
import { MessageCircle } from 'lucide-react';
import { useUnreadMessagesCount } from '@/hooks/useUnreadMessagesCount';
import { Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useIsAdmin } from '@/hooks/useIsAdmin';
import { Button } from '@/components/ui/button';

const MessageBadge = () => {
  const { user } = useAuth();
  const { isAdmin } = useIsAdmin();
  const { unreadCount } = useUnreadMessagesCount();

  if (!user) return null;

  const dashboardPath = isAdmin 
    ? "/admin-dashboard" 
    : user.user_metadata?.role === "artist" 
      ? "/artist-dashboard?tab=messages" 
      : "/client-dashboard?tab=messages";

  return (
    <Link to={dashboardPath}>
      <Button variant="ghost" aria-label={unreadCount > 0 ? `Messages, ${unreadCount} unread` : 'Messages'} className="relative h-11 w-11 p-0">
        <MessageCircle className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
        {unreadCount > 0 && (
          <span
            aria-hidden="true"
            className="absolute top-0.5 right-0.5 h-5 min-w-[20px] px-1 flex items-center justify-center bg-destructive text-destructive-foreground text-caption2 font-semibold tabular-nums rounded-full border-2 border-background animate-in zoom-in duration-200 ease-[var(--ease-apple)]"
          >
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </Button>
    </Link>
  );
};

export default MessageBadge;
