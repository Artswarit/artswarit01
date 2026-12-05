import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Bell, Check, Info, CheckCircle, AlertTriangle, XCircle } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import LogoLoader from '@/components/ui/LogoLoader';
import { cn } from '@/lib/utils';
import { EmptyState, PageHeader, RetryableError } from '@/components/shared';
import { useNavigate } from 'react-router-dom';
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

const ITEMS_PER_PAGE = 10;

const NotificationCenter = () => {
  const { user, profile } = useAuth();
  const { toast } = useToast();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [displayCount, setDisplayCount] = useState(ITEMS_PER_PAGE);
  const [error, setError] = useState<unknown>(null);
  const [markingAllRead, setMarkingAllRead] = useState(false);
  const navigate = useNavigate();

  const fetchNotifications = useCallback(async (showLoading = true) => {
    if (!user?.id) {
      if (showLoading) setLoading(false);
      return;
    }
    setError(null);
    if (showLoading) setLoading(true);
    try {
      const {
        data,
        error
      } = await supabase.from('notifications').select('*').eq('user_id', user?.id).order('created_at', {
        ascending: false
      }).limit(200);
      if (error) {
        console.error('Error fetching notifications:', error);
        setError(error);
        return;
      }
      setNotifications(data as Notification[] || []);
    } catch (error) {
      console.error('Error:', error);
      setError(error);
    } finally {
      if (showLoading) setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    if (user) {
      fetchNotifications();
    } else {
      setLoading(false);
    }
  }, [user, fetchNotifications]);

  // Real-time subscription for notifications
  useEffect(() => {
    if (!user?.id) return;
    const channel = supabase.channel(`notification-center-${user.id}`).on('postgres_changes', {
      event: '*',
      schema: 'public',
      table: 'notifications',
      filter: `user_id=eq.${user.id}`
    }, () => {
      fetchNotifications(false);
    }).subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id, fetchNotifications]);

  const displayedNotifications = notifications.slice(0, displayCount);
  const hasMore = notifications.length > displayCount;

  // No artificial 300ms wait: the rows are already in memory, so the only
  // thing the delay bought was a spinner.
  const handleLoadMore = () => {
    setDisplayCount(prev => prev + ITEMS_PER_PAGE);
  };

  /** Notification types arrive as enum codes; people read names, not codes. */
  const formatType = (type: string) => {
    const words = type.replace(/[_-]+/g, ' ').trim().toLowerCase();
    return words.charAt(0).toUpperCase() + words.slice(1);
  };

  const markAsRead = async (notificationId: string) => {
    try {
      const { error } = await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('id', notificationId);

      if (error) {
        console.error('Error marking notification as read:', error);
        toast({ title: 'Could not update notification', description: 'Please try again.', variant: 'destructive' });
        return;
      }

      setNotifications(prev =>
        prev.map(notif =>
          notif.id === notificationId ? { ...notif, is_read: true } : notif
        )
      );
    } catch (error) {
      console.error('Error:', error);
      toast({ title: 'Could not update notification', description: 'Please try again.', variant: 'destructive' });
    }
  };

  const markAllAsRead = async () => {
    if (!user?.id || markingAllRead) return;
    setMarkingAllRead(true);
    try {
      const { error } = await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('user_id', user?.id)
        .eq('is_read', false);

      if (error) {
        console.error('Error marking all notifications as read:', error);
        toast({ title: 'Could not update notifications', description: 'Please try again.', variant: 'destructive' });
        return;
      }

      setNotifications(prev =>
        prev.map(notif => ({ ...notif, is_read: true }))
      );

      toast({
        title: "Success",
        description: "All notifications marked as read"
      });
    } catch (error) {
      console.error('Error:', error);
      toast({ title: 'Could not update notifications', description: 'Please try again.', variant: 'destructive' });
    } finally {
      setMarkingAllRead(false);
    }
  };

  const getNotificationIcon = (type: string) => {
    switch (type) {
      case 'success':
        return <CheckCircle className="h-5 w-5 text-emerald-500" />;
      case 'warning':
        return <AlertTriangle className="h-5 w-5 text-amber-500" />;
      case 'error':
        return <XCircle className="h-5 w-5 text-destructive" />;
      default:
        return <Info className="h-5 w-5 text-primary" />;
    }
  };

  const getNotificationBadgeColor = (type: string) => {
    switch (type) {
      case 'success':
        return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400';
      case 'warning':
        return 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400';
      case 'error':
        return 'bg-destructive/10 text-destructive';
      default:
        return 'bg-primary/10 text-primary';
    }
  };

  const unreadCount = notifications.filter(n => !n.is_read).length;

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <LogoLoader text="Loading notifications…" />
      </div>
    );
  }

  if (error) {
    return (
      <RetryableError
        title="Could not load notifications"
        description="Please check your connection and try again."
        error={error}
        onRetry={fetchNotifications}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <PageHeader
          title="Notifications"
          description="Stay up to date with activity across your work and profile."
          size="sm"
          className="flex-1"
          eyebrow={<span className="inline-flex items-center gap-2"><Bell className="h-3.5 w-3.5" aria-hidden /> Activity</span>}
        />
        <div className="flex items-center gap-2 sm:shrink-0">
          {unreadCount > 0 && (
            <Badge variant="destructive" className="ml-2">
              {unreadCount} unread
            </Badge>
          )}
          {unreadCount > 0 && (
          <Button onClick={markAllAsRead} variant="outline" size="sm" loading={markingAllRead}>
            <Check className="h-4 w-4 mr-1" />
            Mark all as read
          </Button>
          )}
        </div>
      </div>

      {notifications.length === 0 ? (
        <Card>
          <EmptyState
            icon={Bell}
            title="No notifications yet"
            description="Updates about projects, messages and activity will appear here."
            action={
              <Button variant="outline" onClick={() => navigate('/')}>
                Go to the dashboard
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="space-y-4">
          {displayedNotifications.map((notification) => {
            const link = getNotificationLink(notification, profile?.role);
            const isActionable = link !== '#';
            return (
            <Card
              key={notification.id}
              className={`transition-shadow duration-200 ease-[var(--ease-apple)] hover:shadow-token-md ${
                !notification.is_read
                  ? 'border-l-4 border-l-primary bg-primary/5'
                  : 'border-l-4 border-l-muted'
              }`}
            >
              <div
                role={isActionable ? "button" : undefined}
                tabIndex={isActionable ? 0 : undefined}
                className={isActionable ? "cursor-pointer rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" : "cursor-default"}
                onKeyDown={(e) => {
                  if (!isActionable) return;
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    if (!notification.is_read) markAsRead(notification.id);
                    navigate(link);
                  }
                }}
                onClick={() => {
                  if (!notification.is_read) markAsRead(notification.id);
                  if (isActionable) navigate(link);
                }}
              >
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <div className="flex items-start gap-3">
                      {getNotificationIcon(notification.type)}
                      <div className="min-w-0">
                        <CardTitle className="text-base leading-[1.4]">{notification.title}</CardTitle>
                        <CardDescription className="mt-1 text-sm font-normal leading-[1.5] max-w-[70ch]">
                          {notification.message}
                        </CardDescription>
                      </div>
                    </div>
                    <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                      <Badge
                        variant="outline"
                        className={getNotificationBadgeColor(notification.type)}
                      >
                        {formatType(notification.type)}
                      </Badge>
                      {!notification.is_read && (
                        <Button
                          onClick={() => markAsRead(notification.id)}
                          variant="ghost"
                          size="sm"
                          aria-label={`Mark "${notification.title}" as read`}
                          className="h-11 w-11 p-0"
                        >
                          <Check className="h-4 w-4" aria-hidden="true" />
                        </Button>
                      )}
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="pt-0 pb-4">
                  <p className="text-xs leading-[1.4] text-muted-foreground tabular-nums">
                    {new Date(notification.created_at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}
                  </p>
                </CardContent>
              </div>
            </Card>
            );
          })}

          {hasMore && (
            <div className="flex flex-col items-center gap-3 pt-8 pb-4">
              <p className="text-xs leading-[1.4] text-muted-foreground tabular-nums">
                Showing {displayedNotifications.length} of {notifications.length} notifications
              </p>
              <Button
                variant="ghost"
                onClick={handleLoadMore}
                className="h-11 px-8 rounded-2xl bg-primary/5 hover:bg-primary/10 text-primary transition-colors duration-200 ease-[var(--ease-apple)]"
              >
                Load {Math.min(ITEMS_PER_PAGE, notifications.length - displayedNotifications.length)} more
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default NotificationCenter;
