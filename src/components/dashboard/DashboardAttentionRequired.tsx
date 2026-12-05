import { useEffect, useState } from "react";
import { AlertCircle, MessageSquare, Clock, CreditCard, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

interface AttentionItem {
  id: string;
  type: 'message' | 'project' | 'payment' | 'profile';
  title: string;
  description: string;
  actionLabel: string;
  actionTab: string;
  severity: 'high' | 'medium' | 'low';
}

interface DashboardAttentionRequiredProps {
  role: 'artist' | 'client';
  profile: any;
  onAction: (tab: string) => void;
}

const DashboardAttentionRequired = ({ role, profile, onAction }: DashboardAttentionRequiredProps) => {
  const { user } = useAuth();
  const [items, setItems] = useState<AttentionItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchAttentionItems = async () => {
      if (!user?.id) return;

      const attentionItems: AttentionItem[] = [];

      // Profile completion deliberately lives in ProfileCompletionBanner only.
      // It used to appear here too, so an incomplete profile was asked for
      // twice on the same screen, in two different styles.

      // 1. Unread messages (high severity)
      // First get conversations where user is a participant
      const { data: convos } = await supabase
        .from('conversations')
        .select('id')
        .or(`client_id.eq.${user.id},artist_id.eq.${user.id}`);
      
      let unreadCount = 0;
      if (convos && convos.length > 0) {
        const convoIds = convos.map(c => c.id);
        const { count } = await supabase
          .from('messages')
          .select('*', { count: 'exact', head: true })
          .in('conversation_id', convoIds)
          .neq('sender_id', user.id)
          .eq('is_read', false);
        unreadCount = count || 0;
      }

      if (unreadCount && unreadCount > 0) {
        attentionItems.push({
          id: 'unread-messages',
          type: 'message',
          title: `${unreadCount} unread message${unreadCount > 1 ? 's' : ''}`,
          description: 'Respond to project enquiries and keep your response rate high.',
          actionLabel: 'Read messages',
          actionTab: 'messages',
          severity: 'high'
        });
      }

      // 2. Projects / deadlines
      if (role === 'artist') {
        const { data: nearingDeadlines } = await supabase
          .from('projects')
          .select('title, deadline')
          .eq('artist_id', user.id)
          .eq('status', 'accepted')
          .not('deadline', 'is', null)
          .order('deadline', { ascending: true })
          .limit(1);

        if (nearingDeadlines && nearingDeadlines.length > 0) {
          const deadline = new Date(nearingDeadlines[0].deadline);
          const now = new Date();
          const daysLeft = Math.ceil((deadline.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
          
          if (daysLeft <= 3) {
            const isOverdue = daysLeft < 0;
            attentionItems.push({
              id: 'deadline-approaching',
              type: 'project',
              title: isOverdue ? 'Project deadline passed' : 'Project deadline approaching',
              description: isOverdue
                ? `"${nearingDeadlines[0].title}" was due ${Math.abs(daysLeft)} day${Math.abs(daysLeft) !== 1 ? 's' : ''} ago.`
                : `"${nearingDeadlines[0].title}" is due in ${daysLeft} day${daysLeft !== 1 ? 's' : ''}.`,
              actionLabel: 'Open project',
              actionTab: 'projects',
              severity: daysLeft <= 1 ? 'high' : 'medium'
            });
          }
        }
      } else {
        // Client: Check for milestones needing funding
        // Logic: Milestones in 'PENDING_FUNDING' or similar status
        // For now, let's look for active projects where the next milestone isn't funded
        // Simplification: Check if they have any projects without an active milestone
        const { count: pendingFunding } = await supabase
          .from('project_milestones')
          .select('id, projects!inner(client_id)', { count: 'exact', head: true })
          .eq('status', 'pending')
          .eq('projects.client_id', user.id);

        if (pendingFunding && pendingFunding > 0) {
            attentionItems.push({
              id: 'pending-funding',
              type: 'payment',
              title: 'Funding required',
              description: `You have ${pendingFunding} milestone${pendingFunding > 1 ? 's' : ''} waiting to be funded.`,
              actionLabel: 'Fund milestones',
              actionTab: 'projects',
              severity: 'high'
            });
        }
      }

      setItems(attentionItems);
      setLoading(false);
    };

    fetchAttentionItems();
  }, [user?.id, role, profile]);

  if (loading || items.length === 0) return null;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-sm font-semibold leading-tight tracking-tight text-foreground">
          <AlertCircle className="size-icon-sm text-muted-foreground" />
          Needs your attention
        </h2>
        {items.length > 1 && (
          <span className="rounded-full bg-muted px-2 py-0.5 text-caption2 font-medium leading-none tabular-nums text-muted-foreground">
            {items.length} items
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {items.map((item) => (
          <div 
            key={item.id}
            className={cn(
              // One card anatomy, one edge, token colours only.
              "group rounded-2xl border bg-card p-4 shadow-token-xs transition-[border-color,box-shadow] duration-200 ease-apple hover:shadow-token-sm sm:p-5",
              item.severity === 'high'
                ? "border-destructive/30"
                : "border-border/60"
            )}
          >
            <div className="flex h-full items-start gap-4">
              <div className={cn(
                "grid h-10 w-10 shrink-0 place-items-center rounded-xl",
                item.severity === 'high' ? "bg-destructive/10 text-destructive" : "bg-primary/10 text-primary"
              )}>
                {item.type === 'message' && <MessageSquare className="size-icon-lg" />}
                {item.type === 'project' && <Clock className="size-icon-lg" />}
                {item.type === 'payment' && <CreditCard className="size-icon-lg" />}
              </div>

              <div className="min-w-0 flex-1">
                <h3 className="mb-1 text-sm font-semibold leading-tight tracking-tight">{item.title}</h3>
                <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">{item.description}</p>

                {/* One control per card: the duplicate chevron button that did
                    exactly the same thing has been removed. */}
                <Button
                  onClick={() => onAction(item.actionTab)}
                  variant="link"
                  size="sm"
                  className="mt-2 h-auto min-h-[44px] p-0 text-xs font-semibold text-primary hover:text-primary/80"
                >
                  {item.actionLabel}
                  <ChevronRight className="ml-0.5 size-icon-sm" />
                </Button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default DashboardAttentionRequired;
