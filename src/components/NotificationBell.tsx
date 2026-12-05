import { useState, useEffect } from 'react';
import { Bell } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Link } from 'react-router-dom';
import { formatDistanceToNow } from 'date-fns';
import { cn } from '@/lib/utils';
import { getNotificationLink } from '@/lib/notificationLinks';

interface Notification {
  id: string;
  title: string;
  message: string;
  type: string;
  is_read: boolean;
  created_at: string;
  metadata: Record<string, any> | null;
}

const NotificationBell = () => {
  const { user, profile } = useAuth();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isOpen, setIsOpen] = useState(false);

  // Fetch notifications
  useEffect(() => {
    async function fetchNotifications() {
      if (!user?.id) return;

      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(50);

      if (!error && data) {
        setNotifications(data as Notification[]);
        setUnreadCount(data.filter(n => !n.is_read).length);
      }
    }

    fetchNotifications();

    // Subscribe to real-time notifications
    const channel = supabase
      .channel(`user-notifications-${user?.id}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${user?.id}`
        },
        (payload) => {
          const newNotification = payload.new as Notification;
          setNotifications(prev => [newNotification, ...prev.slice(0, 49)]);
          setUnreadCount(prev => prev + 1);
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${user?.id}`
        },
        () => {
          // Refetch on updates
          fetchNotifications();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id]);

  // Mark notification as read
  const markAsRead = async (notificationId: string) => {
    await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('id', notificationId);

    setNotifications(prev =>
      prev.map(n => (n.id === notificationId ? { ...n, is_read: true } : n))
    );
    setUnreadCount(prev => Math.max(0, prev - 1));
  };

  // Mark all as read
  const markAllAsRead = async () => {
    if (!user?.id) return;

    await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('user_id', user.id)
      .eq('is_read', false);

    setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
    setUnreadCount(0);
  };

  if (!user) return null;

  return (
    <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'} className="relative h-11 w-11 p-0 hover:bg-primary/5 rounded-xl transition-[transform,background-color,border-color,color] duration-200 ease-[var(--ease-apple)]">
          <Bell className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
          {unreadCount > 0 && (
            <span aria-hidden="true" className="absolute top-0.5 right-0.5 h-5 min-w-[20px] px-1 flex items-center justify-center bg-destructive text-destructive-foreground text-caption2 font-semibold tabular-nums rounded-full border-2 border-background animate-in zoom-in duration-200 ease-[var(--ease-apple)]">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        /* Capped in both directions: w-80 overflowed a small phone, and with
           no max-height a busy inbox ran the panel the full length of the
           page. It is a menu, so it stays the size of its corner. */
        className="liquid-glass z-50 w-[min(22rem,calc(100vw-1.5rem))] max-h-[70dvh] overflow-y-auto scrollbar-hide rounded-2xl p-0"
        align="end"
        forceMount
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-muted/10 bg-muted/5">
          <span className="text-sm font-semibold text-foreground">Notifications</span>
          {unreadCount > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={(e) => {
                e.stopPropagation();
                markAllAsRead();
              }}
              className="h-9 px-4 text-xs font-medium text-primary hover:text-primary/80"
            >
              Mark all as read
            </Button>
          )}
        </div>

        <div className="max-h-[320px] overflow-y-auto">
          {notifications.length === 0 ? (
            <div className="px-6 py-12 text-center" role="status">
              <Bell className="h-8 w-8 mx-auto mb-4 text-muted-foreground" aria-hidden="true" />
              <p className="text-sm font-semibold text-foreground leading-[1.4]">No notifications yet</p>
              <p className="mt-2 text-xs leading-[1.5] text-muted-foreground">
                Updates about projects, messages and activity land here.
              </p>
              <Button asChild variant="outline" className="mt-5 h-11 rounded-full px-5" onClick={() => setIsOpen(false)}>
                <Link to="/notifications">See all notifications</Link>
              </Button>
            </div>
          ) : (
            notifications.map((notification) => {
              const isAlert = notification.type === 'error' || notification.type === 'warning' || notification.type === 'ADMIN_DISPUTE_MESSAGE_SENT';
              
              return (
                <DropdownMenuItem
                  key={notification.id}
                  asChild
                  className={cn(
                    "px-4 py-3.5 cursor-pointer focus:bg-primary/5 border-l-4 transition-colors duration-200 ease-[var(--ease-apple)]",
                    !notification.is_read
                      ? (isAlert ? 'bg-destructive/5 border-destructive' : 'bg-primary/5 border-primary')
                      : 'border-transparent'
                  )}
                >
                  <Link
                    to={getNotificationLink(notification, profile?.role)}
                    onClick={() => {
                      if (!notification.is_read) {
                        markAsRead(notification.id);
                      }
                      setIsOpen(false);
                    }}
                    className="block outline-none"
                  >
                    <div className="flex items-start gap-3">
                      <div className="flex-1 min-w-0">
                        <p className={cn(
                          "font-semibold text-sm leading-[1.4] mb-1",
                          isAlert ? 'text-destructive' : 'text-foreground'
                        )}>
                          {notification.title}
                        </p>
                        <p className={cn(
                          "text-xs font-normal line-clamp-2 leading-[1.5]",
                          isAlert ? 'text-destructive' : 'text-muted-foreground'
                        )}>
                          {notification.message}
                        </p>
                        <p className="text-caption2 leading-[1.4] mt-2 text-muted-foreground">
                          {formatDistanceToNow(new Date(notification.created_at), { addSuffix: true })}
                        </p>
                      </div>
                    </div>
                  </Link>
                </DropdownMenuItem>
              );
            })
          )}
        </div>

        <div className="p-2 border-t border-muted/10 bg-muted/5">
          <Button asChild variant="ghost" className="w-full h-11 text-xs font-medium hover:bg-primary/10 hover:text-primary rounded-xl" onClick={() => setIsOpen(false)}>
            <Link to="/notifications">See all notifications</Link>
          </Button>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export default NotificationBell;
