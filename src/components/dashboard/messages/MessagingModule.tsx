import React, { useState, useRef, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Search, Send, Loader2, MoreVertical, ArrowLeft, MessageSquare, Clock, Check, CheckCheck, Trash2, BellOff, User, Ban, X } from "lucide-react";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/use-toast";
import { useRealtimeMessages } from "@/hooks/useRealtimeMessages";
import { useAuth } from "@/contexts/AuthContext";
import { useRealtime } from "@/providers/RealtimeProvider";
import { AttachmentInput, AttachmentPreview, AttachmentDisplay, Attachment } from "@/components/messages/MessageAttachments";
import MessageBubble from "@/components/shared/MessageBubble";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { cn } from "@/lib/utils";
import { broadcastRefresh } from "@/lib/realtime-sync";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface MessagingModuleProps {
  onChatActiveChange?: (isActive: boolean) => void;
}

const MessagingModule = ({ onChatActiveChange }: MessagingModuleProps) => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user } = useAuth();
  const {
    conversations,
    messages,
    setMessages,
    activeConversationId,
    setActiveConversationId,
    sendMessage,
    loading,
    hasMoreMessages,
    loadingOlderMessages,
    loadOlderMessages,
  } = useRealtimeMessages();

  const { typingUsers, broadcastTyping } = useRealtime();

  const [messageInput, setMessageInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [messageSearchQuery, setMessageSearchQuery] = useState("");
  const [isSearchingMessages, setIsSearchingMessages] = useState(false);
  const [pendingAttachments, setPendingAttachments] = useState<Attachment[]>([]);
  const [showConversationList, setShowConversationList] = useState(true);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [showBlockConfirm, setShowBlockConfirm] = useState(false);
  const messagesViewportRef = useRef<HTMLDivElement | null>(null);
  const composerRef = useRef<HTMLTextAreaElement | null>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Smooth anchoring is motion; people who asked for less get the jump cut.
  const prefersReducedMotion = () =>
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

  // Get active conversation details
  const activeConversation = conversations.find(c => c.id === activeConversationId);

  // Filter conversations based on search query
  const filteredConversations = conversations.filter(conv => 
    conv.otherUser?.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
    conv.projectTitle?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Filter messages based on message search query
  const filteredMessages = messageSearchQuery 
    ? messages.filter(m => m.text.toLowerCase().includes(messageSearchQuery.toLowerCase()))
    : messages;

  // Track whether user is pinned at the bottom of the message list
  const isAtBottomRef = useRef(true);

  // Keep isAtBottomRef updated as user scrolls
  useEffect(() => {
    const viewport = messagesViewportRef.current;
    if (!viewport) return;
    const handleScroll = () => {
      const { scrollTop, scrollHeight, clientHeight } = viewport;
      // Consider "at bottom" if within 150px of the bottom edge
      isAtBottomRef.current = scrollHeight - scrollTop - clientHeight < 150;
    };
    viewport.addEventListener('scroll', handleScroll, { passive: true });
    return () => viewport.removeEventListener('scroll', handleScroll);
  }, [activeConversationId]);

  // Auto-scroll: only if user is already pinned at bottom
  useEffect(() => {
    const viewport = messagesViewportRef.current;
    if (!viewport || messages.length === 0) return;
    if (isAtBottomRef.current) {
      viewport.scrollTo({
        top: viewport.scrollHeight,
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
      });
    }
  }, [messages]);

  // Always jump to bottom when switching conversations. Two frames rather than
  // a 50ms timer: the thread is already laid out on the second frame, so the
  // user never sees the top of the thread flash past before it jumps.
  useEffect(() => {
    if (!activeConversationId) return;
    isAtBottomRef.current = true;
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        const viewport = messagesViewportRef.current;
        if (!viewport) return;
        viewport.scrollTop = viewport.scrollHeight;
      });
    });
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
    };
  }, [activeConversationId]);

  // Handle mobile view toggling
  useEffect(() => {
    if (activeConversationId) {
      setShowConversationList(false);
      onChatActiveChange?.(true);
    } else {
      setShowConversationList(true);
      onChatActiveChange?.(false);
    }
  }, [activeConversationId, onChatActiveChange]);

  useEffect(() => {
    if (!activeConversationId) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [activeConversationId]);

  // Handle URL sync for conversation ID
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const convId = params.get('conversationId');
    if (convId && convId !== activeConversationId) {
      setActiveConversationId(convId);
    }
  }, [setActiveConversationId, activeConversationId]);

  // Format timestamp for display
  const formatMessageTime = (timestamp: Date | null) => {
    if (!timestamp) return '';
    const now = new Date();
    const diffInDays = Math.floor((now.getTime() - timestamp.getTime()) / (1000 * 60 * 60 * 24));
    if (diffInDays === 0) {
      return timestamp.toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit'
      });
    } else if (diffInDays === 1) {
      return 'Yesterday';
    } else if (diffInDays < 7) {
      const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      return days[timestamp.getDay()];
    } else {
      return timestamp.toLocaleDateString();
    }
  };

  const [isClearing, setIsClearing] = useState(false);
  const controllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    controllerRef.current = new AbortController();
    return () => {
      controllerRef.current?.abort();
    };
  }, []);

  const handleSendMessage = async () => {
    if (!messageInput.trim() && pendingAttachments.length === 0) return;
    if (!activeConversationId) return;
    
    const content = messageInput.trim();
    const attachments = [...pendingAttachments];
    
    if (!content && attachments.length === 0) return;
    
    setMessageInput("");
    setPendingAttachments([]);
    
    try {
      await sendMessage(activeConversationId, content, attachments, controllerRef.current?.signal);
    } catch (error: any) {
      if (error.name === 'AbortError' || error.message?.includes('signal is aborted')) return;
      toast({
        variant: "destructive",
        title: "Failed to send",
        description: error.message || "Could not send message. Please try again."
      });
    }
  };

  const handleAttach = (attachment: Attachment) => {
    setPendingAttachments((prev) => [...prev, attachment]);
  };

  const handleLoadOlder = async () => {
    const viewport = messagesViewportRef.current;
    if (!viewport || loadingOlderMessages || !hasMoreMessages) return;
    const prevHeight = viewport.scrollHeight;
    const prevTop = viewport.scrollTop;
    const added = await loadOlderMessages();
    if (added > 0) {
      // Restore scroll so the previously visible message stays in place
      requestAnimationFrame(() => {
        const v = messagesViewportRef.current;
        if (!v) return;
        const delta = v.scrollHeight - prevHeight;
        v.scrollTop = prevTop + delta;
      });
    }
  };

  const handleRemoveAttachment = (index: number) => {
    setPendingAttachments((prev) => prev.filter((_, i) => i !== index));
  };

  // Get role from profile
  const { profile } = useAuth();
  const isArtist = profile?.role === 'artist';
  const isClient = profile?.role === 'client';

  const handleViewProfile = () => {
    if (activeConversation?.otherUser?.id) {
      // If current user is artist, they see client profile (/profile/:id)
      // If current user is client, they see artist profile (/artist/:id)
      const path = isArtist ? `/profile/${activeConversation.otherUser.id}` : `/artist/${activeConversation.otherUser.id}`;
      navigate(path);
    }
  };

  const emptyStateText = isArtist 
    ? "Connect with clients to discuss projects, share milestones, and grow your professional reputation."
    : "Start a conversation with an artist to discuss your creative vision, get quotes, and kickstart your project.";



  const handleClearChat = () => {
    setShowClearConfirm(true);
  };

  const executeClearChat = async () => {
    setShowClearConfirm(false);
    if (!activeConversationId || isClearing || !user?.id) return;

    setIsClearing(true);
    try {
      // Instead of deleting from DB, we update the last_cleared_at timestamp for the current user
      const now = new Date().toISOString();
      const isClient = activeConversation?.clientId === user.id;
      
      const { error } = await supabase
        .from('conversations')
        .update({
          [isClient ? 'client_last_cleared_at' : 'artist_last_cleared_at']: now
        })
        .eq('id', activeConversationId)
        .abortSignal(controllerRef.current?.signal);
        
      if (error) {
        if (error.name === 'AbortError' || (error as any).code === 'ABORT' || error.message?.includes('signal is aborted')) return;
        throw error;
      }
      
      // Explicitly clear local messages
      setMessages([]);
      
      toast({
        title: "Chat Cleared",
        description: "All previous messages have been hidden for you.",
      });
    } catch (error: any) {
      if (error.name === 'AbortError' || error.code === 'ABORT' || error.message?.includes('signal is aborted')) return;
      console.error('Error clearing chat:', error);
      toast({
        title: "Error",
        description: "Failed to clear chat. Please try again.",
        variant: "destructive"
      });
    } finally {
      setIsClearing(false);
    }
  };

  const handleBlockUser = () => {
    setShowBlockConfirm(true);
  };

  const executeBlockUser = async () => {
    setShowBlockConfirm(false);
    if (!activeConversation?.otherUser?.id || !user?.id) return;

    try {
      const { error } = await supabase
        .from('user_blocks')
        .insert({
          blocker_id: user.id,
          blocked_id: activeConversation.otherUser.id
        })
        .abortSignal(controllerRef.current?.signal);
        
      if (error) {
        if (error.name === 'AbortError' || (error as any).code === 'ABORT' || error.message?.includes('signal is aborted')) return;
        throw error;
      }

      toast({
        title: "User Blocked",
        description: `${activeConversation.otherUser.name} has been blocked.`,
      });

      // Let other mounted consumers of useBlockedUsers (e.g. an open profile
      // page's BlockUserButton) know the blocked list changed.
      broadcastRefresh('all');

      // Clear active conversation
      setActiveConversationId(null);
    } catch (error: any) {
      if (error.name === 'AbortError' || error.code === 'ABORT' || error.message?.includes('signal is aborted')) return;
      console.error('Error blocking user:', error);
      toast({
        title: "Error",
        description: error.code === '23505' ? "User is already blocked." : "Failed to block user. Please try again.",
        variant: "destructive"
      });
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[calc(100dvh-10rem)] min-h-[420px] bg-card rounded-2xl sm:rounded-3xl shadow-token-md border border-border/60">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-10 w-10 animate-spin text-primary" />
          <p className="text-xs sm:text-sm font-medium text-muted-foreground">Loading your messages...</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className={cn(
        "flex flex-col bg-card overflow-hidden animate-fade-in relative mx-auto w-full overscroll-contain",
        activeConversationId
          ? "fixed inset-0 z-[170] h-[100dvh] max-w-none rounded-none border-0 shadow-none pt-[var(--safe-top)] pb-[var(--safe-bottom)]"
          : "h-[calc(100dvh-10rem)] sm:h-[calc(100dvh-12rem)] min-h-[460px] max-h-[900px] rounded-2xl sm:rounded-[2.5rem] shadow-token-lg border border-border/60 max-w-[1400px]"
      )}>
      <div className="flex flex-1 overflow-hidden relative">

        {/* Conversations Sidebar */}
        <aside className={cn(
          "w-full lg:w-96 border-r border-muted/20 flex flex-col bg-muted/20 dark:bg-card/30 z-20",
          !showConversationList && "hidden lg:flex"
        )}>
          <div className="p-4 sm:p-7 space-y-4 sm:space-y-6">
            <div className="flex items-center justify-between px-1">
              {/* The "options" button beside this heading did nothing; a control
                  with no outcome is one more thing to read and skip. */}
              <h2 className="text-2xl sm:text-3xl font-black text-brand-gradient tracking-tighter">Messages</h2>
            </div>
            <div className="relative group px-1">
              <Search className="absolute left-5 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground group-focus-within:text-primary transition-colors duration-200 ease-[var(--ease-apple)]" aria-hidden="true" />
              <Input
                aria-label="Search conversations"
                placeholder="Search conversations…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-12 bg-card/80 dark:bg-background/40 border-muted/20 focus:border-primary/40 focus:ring-4 focus:ring-primary/5 rounded-[1.25rem] h-12 sm:h-11 text-base shadow-token-xs min-h-[48px]"
              />
            </div>
          </div>

          <ScrollArea className="flex-1 px-3 sm:px-4">
            <div className="pb-8 space-y-3">
              {filteredConversations.length === 0 ? (
                // One state per cause: a search that matched nothing clears the
                // search; a genuinely empty inbox offers the first step.
                <div className="flex flex-col items-center justify-center py-20 px-6 text-center animate-in fade-in duration-200 ease-[var(--ease-apple)]" role="status">
                  <div className="p-7 rounded-[2rem] bg-primary/5 mb-6">
                    <MessageSquare className="h-10 w-10 text-primary/40" aria-hidden="true" />
                  </div>
                  {searchQuery ? (
                    <>
                      <p className="text-base font-bold tracking-tight text-foreground">No conversations match “{searchQuery}”</p>
                      <p className="mt-2 text-sm leading-[1.5] text-muted-foreground max-w-[26ch]">
                        Search looks at names and project titles only.
                      </p>
                      <Button variant="outline" className="mt-6 h-11 rounded-full px-6" onClick={() => setSearchQuery("")}>
                        Clear search
                      </Button>
                    </>
                  ) : (
                    <>
                      <p className="text-base font-bold tracking-tight text-foreground">No conversations yet</p>
                      <p className="mt-2 text-sm leading-[1.5] text-muted-foreground max-w-[30ch]">
                        {emptyStateText}
                      </p>
                      {isClient && (
                        <Button asChild className="mt-6 h-11 rounded-full px-6">
                          <Link to="/explore-artists">Explore artists</Link>
                        </Button>
                      )}
                    </>
                  )}
                </div>
              ) : (
                filteredConversations.map((conv, index) => (
                  <div
                    key={conv.id}
                    role="button"
                    tabIndex={0}
                    aria-current={activeConversationId === conv.id}
                    data-no-press-scale
                    className={cn(
                      // A wide row changes background rather than moving itself:
                      // an element that slides under the cursor loses its hover.
                      "group relative p-4 sm:p-5 rounded-[1.75rem] cursor-pointer border-2 border-transparent min-h-[80px] sm:min-h-[100px] animate-fade-in",
                      "transition-[background-color,border-color,box-shadow] duration-200 ease-[var(--ease-apple)]",
                      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                      activeConversationId === conv.id
                        ? "bg-card dark:bg-background shadow-token-md border-primary/20"
                        : "hover:bg-card/90 dark:hover:bg-background/60"
                    )}
                    style={{ animationDelay: `${Math.min(index, 5) * 50}ms` }}
                    onClick={() => setActiveConversationId(conv.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setActiveConversationId(conv.id);
                      }
                    }}
                  >
                    {/* 12/16px inside the row; rows sit 12px apart plus 2x 16–20px
                        of padding, so the gap between rows clears 2x the gaps
                        inside one. */}
                    <div className="flex gap-3 sm:gap-4 items-center">
                      <div className="relative shrink-0">
                        <Avatar className="h-12 w-12 sm:h-16 sm:w-16 rounded-[1.25rem] shadow-token-sm border-2 border-background">
                          <AvatarImage src={conv.otherUser?.avatar} alt="" />
                          <AvatarFallback className="bg-primary/5 text-primary text-base font-semibold">
                            {conv.otherUser?.name?.charAt(0)}
                          </AvatarFallback>
                        </Avatar>
                        {conv.otherUser?.isOnline && (
                          <span
                            className="absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 sm:h-4 sm:w-4 bg-emerald-500 border-2 border-background rounded-full"
                            aria-label="Online"
                          />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        {/* Name and time are two sizes of bare text on one line:
                            baseline-aligned, not centred on each other. */}
                        <div className="flex items-baseline justify-between gap-3 mb-1">
                          <h3 className={cn(
                            "text-sm sm:text-base font-semibold truncate leading-[1.4] tracking-tight transition-colors duration-200 ease-[var(--ease-apple)]",
                            activeConversationId === conv.id ? "text-primary" : "text-foreground"
                          )}>
                            {conv.otherUser?.name || 'Unknown'}
                          </h3>
                          {conv.lastMessageTime && (
                            <span className="text-caption2 sm:text-xs text-muted-foreground whitespace-nowrap shrink-0 tabular-nums">
                              {formatMessageTime(conv.lastMessageTime)}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center justify-between gap-3">
                          <p className="text-xs sm:text-sm text-muted-foreground truncate leading-[1.45] font-normal">
                            {conv.lastMessage || "Start a conversation…"}
                          </p>
                          {conv.unreadCount > 0 && (
                            <Badge
                              aria-label={`${conv.unreadCount} unread`}
                              className="bg-destructive text-destructive-foreground text-caption2 h-5 min-w-[20px] px-1.5 rounded-full border-none shadow-none flex items-center justify-center font-semibold tabular-nums shrink-0"
                            >
                              {conv.unreadCount > 99 ? '99+' : conv.unreadCount}
                            </Badge>
                          )}
                        </div>
                        {conv.projectTitle && (
                          <div className="mt-2">
                            <Badge variant="outline" className="text-caption2 py-0.5 px-2 font-medium border-primary/20 bg-primary/5 text-primary rounded-md normal-case tracking-normal">
                              {conv.projectTitle}
                            </Badge>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </ScrollArea>
        </aside>

        {/* Chat Main Area */}
        <main className={cn(
          "flex-1 flex flex-col bg-card relative z-10",
          showConversationList && !activeConversationId && "hidden lg:flex"
        )}>
          {activeConversation ? (
            <>
              {/* Chat Header — a floating glass card rather than a full-bleed
                  bar with a hairline under it. It reads as the thread's own
                  title block, and it is the one place in the pane allowed to
                  sit above the messages. */}
              <div className="z-10 shrink-0 p-2 sm:p-3">
              <header className="liquid-glass flex items-center justify-between gap-2 rounded-3xl px-2 py-2 sm:px-3">
                <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Back to conversations"
                    className="rounded-full h-11 w-11 hover:bg-primary/10 text-primary shrink-0"
                    onClick={() => setActiveConversationId(null)}
                  >
                    <ArrowLeft className="h-5 w-5" aria-hidden="true" />
                  </Button>
                  <button
                    type="button"
                    data-no-press-scale
                    aria-label={`View ${activeConversation.otherUser?.name ?? "profile"}`}
                    className="relative shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    onClick={handleViewProfile}
                  >
                    <Avatar className="h-11 w-11 sm:h-12 sm:w-12 rounded-full shadow-token-xs">
                      <AvatarImage src={activeConversation.otherUser?.avatar} alt="" />
                      <AvatarFallback className="bg-primary/5 text-primary text-sm font-semibold">
                        {activeConversation.otherUser?.name?.charAt(0)}
                      </AvatarFallback>
                    </Avatar>
                    {activeConversation.otherUser?.isOnline && (
                      <span className="absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 bg-emerald-500 border-2 border-background rounded-full" aria-hidden="true" />
                    )}
                  </button>
                  <div className="min-w-0">
                    <h3
                      className="font-semibold text-sm sm:text-base truncate leading-[1.4] cursor-pointer hover:text-primary transition-colors duration-200 ease-[var(--ease-apple)]"
                      onClick={handleViewProfile}
                    >
                      {activeConversation.otherUser?.name}
                    </h3>
                    {/* Status and project sit on one baseline under the name. */}
                    <div className="flex items-baseline gap-2.5 leading-[1.4]">
                      <span className={cn(
                        "flex items-baseline gap-1.5 text-xs font-medium",
                        activeConversation.otherUser?.isOnline ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground"
                      )}>
                        {/* A looping pulse on an always-visible dot is a moving
                            target; the colour already says "online". */}
                        <span className={cn(
                          "h-2 w-2 rounded-full self-center",
                          activeConversation.otherUser?.isOnline ? "bg-emerald-500" : "bg-muted-foreground/40"
                        )} aria-hidden="true" />
                        {activeConversation.otherUser?.isOnline ? "Online" : "Offline"}
                      </span>
                      {activeConversation.projectTitle && (
                        <>
                          <span className="h-1 w-1 bg-muted-foreground/40 rounded-full self-center shrink-0" aria-hidden="true" />
                          <span className="text-xs text-muted-foreground truncate">
                            {activeConversation.projectTitle}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 sm:gap-4">
                  {/* Rendered only while open: a zero-width input left mounted
                      is an invisible stop on the keyboard path. */}
                  {isSearchingMessages && (
                    <div className="flex items-center w-32 sm:w-64 animate-in fade-in slide-in-from-right-2 duration-200 ease-[var(--ease-apple)]">
                      <Input
                        aria-label="Find in this conversation"
                        placeholder="Find in chat…"
                        value={messageSearchQuery}
                        onChange={(e) => setMessageSearchQuery(e.target.value)}
                        className="h-11 text-sm bg-muted/30 border-none focus-visible:ring-2 focus-visible:ring-ring rounded-xl"
                        autoFocus
                      />
                    </div>
                  )}
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={isSearchingMessages ? "Close message search" : "Search messages"}
                    aria-expanded={isSearchingMessages}
                    className={cn(
                      "rounded-full h-11 w-11 transition-colors duration-200 ease-[var(--ease-apple)]",
                      isSearchingMessages ? "text-primary bg-primary/10 shadow-inner" : "text-muted-foreground hover:text-primary hover:bg-primary/5"
                    )}
                    onClick={() => {
                      setIsSearchingMessages(!isSearchingMessages);
                      if (isSearchingMessages) setMessageSearchQuery("");
                    }}
                  >
                    {isSearchingMessages ? <X className="h-5 w-5" aria-hidden="true" /> : <Search className="h-5 w-5" aria-hidden="true" />}
                  </Button>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="rounded-full h-11 w-11 text-muted-foreground hover:text-primary hover:bg-primary/5 transition-colors duration-200 ease-[var(--ease-apple)]" aria-label="Conversation options">
                        <MoreVertical className="h-5 w-5" aria-hidden="true" />
                      </Button>
                    </DropdownMenuTrigger>
                    {/* Menu items: 12px top/bottom, 24px at the sides. */}
                    <DropdownMenuContent align="end" className="w-56 sm:w-64 rounded-2xl p-2 shadow-token-lg border-border/60">
                      <DropdownMenuItem className="gap-3 cursor-pointer text-sm rounded-xl py-3 px-3 min-h-[44px]" onSelect={handleViewProfile}>
                        <div className="p-2 bg-primary/10 text-primary rounded-md"><User className="h-4 w-4" aria-hidden="true" /></div>
                        <span className="font-medium">View profile</span>
                      </DropdownMenuItem>
                      <DropdownMenuSeparator className="my-1.5" />
                      <DropdownMenuItem 
                        className="gap-3 cursor-pointer text-sm text-destructive focus:text-destructive rounded-xl py-3 px-3 min-h-[44px]"
                        onSelect={(e) => {
                          e.preventDefault();
                          setTimeout(() => {
                            handleClearChat();
                          }, 100);
                        }}
                      >
                        <div className="p-2 bg-destructive/10 text-destructive rounded-md"><Trash2 className="h-4 w-4" aria-hidden="true" /></div>
                        <span className="font-medium">Clear history</span>
                      </DropdownMenuItem>
                      <DropdownMenuItem className="gap-3 cursor-pointer text-sm text-destructive focus:text-destructive rounded-xl py-3 px-3 min-h-[44px]" onSelect={(e) => {
                        e.preventDefault();
                        handleBlockUser();
                      }}>
                        <div className="p-2 bg-destructive/10 text-destructive rounded-md"><Ban className="h-4 w-4" aria-hidden="true" /></div>
                        <span className="font-medium">Block user</span>
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </header>
              </div>

              <ScrollArea
                className="flex-1 bg-muted/30 dark:bg-background/30"
                viewportRef={messagesViewportRef}
              >
                {/* No `space-y` here: it outranks each row's own mt-* and
                    flattens the grouping gap to a single value. */}
                <div className="p-4 sm:p-8">
                  {filteredMessages.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-24 text-center" role="status">
                      <div className="p-7 sm:p-10 rounded-[2.5rem] bg-card shadow-token-md border border-border/60 mb-8">
                        <MessageSquare className="h-10 w-10 sm:h-16 sm:w-16 text-primary/40" aria-hidden="true" />
                      </div>
                      {messageSearchQuery ? (
                        <>
                          <p className="font-bold text-xl sm:text-2xl tracking-tight">No messages match “{messageSearchQuery}”</p>
                          <p className="mt-2 text-sm sm:text-base text-muted-foreground max-w-[34ch] mx-auto leading-[1.5]">
                            Only this conversation is searched, and only its message text.
                          </p>
                          <Button variant="outline" className="mt-6 h-11 rounded-full px-6" onClick={() => setMessageSearchQuery("")}>
                            Clear search
                          </Button>
                        </>
                      ) : (
                        <>
                          <p className="font-bold text-xl sm:text-2xl tracking-tight">No messages yet</p>
                          <p className="mt-2 text-sm sm:text-base text-muted-foreground max-w-[34ch] mx-auto leading-[1.5]">
                            Say hello to {activeConversation?.otherUser?.name ?? "them"} and talk through the project.
                          </p>
                          <Button className="mt-6 h-11 rounded-full px-6" onClick={() => composerRef.current?.focus()}>
                            Write the first message
                          </Button>
                        </>
                      )}
                    </div>
                  ) : (
                    <>
                      {!messageSearchQuery && hasMoreMessages && (
                        <div className="flex justify-center py-3">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={handleLoadOlder}
                            loading={loadingOlderMessages}
                            className="rounded-full px-5 h-8 text-xs font-medium text-muted-foreground hover:text-primary hover:bg-primary/5 transition-colors duration-200 ease-[var(--ease-apple)]"
                          >
                            {loadingOlderMessages ? 'Loading…' : 'Load older messages'}
                          </Button>
                        </div>
                      )}
                      {filteredMessages.map((msg, idx) => {
                        const isOwn = msg.senderId === user?.id;
                        const prev = filteredMessages[idx - 1];
                        const next = filteredMessages[idx + 1];
                        const prevSame = prev && prev.senderId === msg.senderId && prev.timestamp &&
                          msg.timestamp && (msg.timestamp.getTime() - prev.timestamp.getTime() < 5 * 60 * 1000);
                        const nextSame = next && next.senderId === msg.senderId && next.timestamp &&
                          msg.timestamp && (next.timestamp.getTime() - msg.timestamp.getTime() < 5 * 60 * 1000);
                        const showDay = msg.timestamp && (!prev?.timestamp || prev.timestamp.toDateString() !== msg.timestamp.toDateString());

                        return (
                          <React.Fragment key={msg.id}>
                            {showDay && (
                              <div className="flex justify-center py-3">
                                {/* Chip padding 2x at the sides. */}
                                <span className="liquid-glass text-caption1 font-semibold leading-[1.4] text-muted-foreground py-1.5 px-5 rounded-full">
                                  {msg.timestamp?.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}
                                </span>
                              </div>
                            )}
                            {/* 2px inside one person's run, 12px between runs:
                                the gap between groups clears 2x the gap inside. */}
                            <div className={cn("flex group", isOwn ? "justify-end" : "justify-start", prevSame ? "mt-0.5" : "mt-3")}>
                              <div className={cn("flex flex-col max-w-[80%] sm:max-w-[68%]", isOwn ? "items-end" : "items-start")}>
                                <MessageBubble
                                  message={{
                                    id: msg.id,
                                    content: msg.text || ""
                                  }}
                                  isOwn={isOwn}
                                  nextSame={nextSame}
                                  prevSame={prevSame}
                                  animateIn={idx === filteredMessages.length - 1}
                                  avatarUrl={activeConversation?.otherUser?.avatar}
                                  senderName={activeConversation?.otherUser?.name}
                                >
                                  {msg.attachments && msg.attachments.length > 0 && (
                                    <AttachmentDisplay attachments={msg.attachments} isOwnMessage={isOwn} />
                                  )}
                                </MessageBubble>
                                {!nextSame && (
                                  // Text beside an icon centres on the icon.
                                  <div className="flex items-center gap-1.5 mt-1 px-1">
                                    <span className="text-caption2 leading-[1.4] text-muted-foreground tabular-nums">
                                      {formatMessageTime(msg.timestamp)}
                                    </span>
                                    {isOwn && (
                                      <span
                                        className={cn(
                                          "transition-colors duration-200 ease-[var(--ease-apple)]",
                                          msg.status === 'read' ? "text-primary" :
                                          msg.status === 'failed' ? "text-destructive" : "text-muted-foreground",
                                          msg.status === 'sending' ? "animate-pulse" : ""
                                        )}
                                        aria-label={
                                          msg.status === 'read' ? "Read" :
                                          msg.status === 'delivered' ? "Delivered" :
                                          msg.status === 'failed' ? "Not sent" : "Sent"
                                        }
                                      >
                                        {msg.status === 'read' ? <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" /> :
                                         msg.status === 'delivered' ? <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" /> :
                                         msg.status === 'failed' ? <X className="h-3.5 w-3.5" aria-hidden="true" /> :
                                         <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                                      </span>
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>
                          </React.Fragment>
                        );
                      })}

                      {activeConversationId && Array.from(typingUsers).some(key => key.startsWith(`${activeConversationId}:`)) && (
                        <div className="flex justify-start mt-3" role="status" aria-live="polite">
                          {/* Same shape and inset as a received bubble, so the
                              reply lands where the dots were. 200ms on
                              --ease-apple; reduced motion stills it. */}
                          <div
                            className="bg-card shadow-token-md rounded-[26px] px-5 py-3 flex items-center gap-1 bubble-in ml-[42px]"
                            style={{ animationDuration: '200ms' }}
                          >
                            <span className="typing-dot" aria-hidden="true" />
                            <span className="typing-dot" aria-hidden="true" />
                            <span className="typing-dot" aria-hidden="true" />
                            <span className="sr-only">
                              {activeConversation?.otherUser?.name ?? "They"} is typing
                            </span>
                          </div>
                        </div>
                      )}

                      <div className="h-2" />
                    </>
                  )}
                </div>
              </ScrollArea>

              {/* Message Input Area */}
              <div className="px-2 sm:px-3 py-2 sm:py-3 pb-[calc(0.75rem+var(--safe-bottom))] shrink-0">
                {pendingAttachments.length > 0 && (
                  <div className="flex flex-wrap gap-2 mb-2 animate-in slide-in-from-bottom-2 duration-300">
                    {pendingAttachments.map((attachment, index) => (
                      <AttachmentPreview 
                        key={index}
                        attachment={attachment} 
                        onRemove={() => handleRemoveAttachment(index)} 
                      />
                    ))}
                  </div>
                )}
                <div className="flex items-end gap-2">
                  <div className="flex-1 relative">
                    <label htmlFor="chat-composer" className="sr-only">Message</label>
                    <div className="absolute left-1 bottom-1 z-10">
                      <AttachmentInput
                        onAttach={handleAttach}
                        disabled={loading}
                      />
                    </div>
                    <textarea
                      id="chat-composer"
                      ref={composerRef}
                      aria-label="Message"
                      rows={1}
                      value={messageInput}
                      onChange={(e) => {
                        setMessageInput(e.target.value);
                        e.target.style.height = 'auto';
                        e.target.style.height = Math.min(e.target.scrollHeight, 120) + 'px';
                        
                        // Typing indicator
                        if (activeConversationId) {
                          broadcastTyping(activeConversationId, true);
                          if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
                          if (e.target.value.length === 0) {
                            broadcastTyping(activeConversationId, false);
                          } else {
                            typingTimeoutRef.current = setTimeout(() => {
                              broadcastTyping(activeConversationId, false);
                            }, 3000);
                          }
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          handleSendMessage();
                        }
                      }}
                      placeholder="Write a message…"
                      // Pill, glass, no hairline. The composer is the only
                      // interactive surface on this row, so the shape alone
                      // has to say "type here" — a border would re-draw the
                      // bar the header no longer has.
                      className="liquid-glass w-full focus-visible:outline-none focus:ring-2 focus:ring-ring rounded-[26px] py-3.5 pl-[52px] pr-5 text-subhead leading-[1.4] resize-none scrollbar-hide min-h-[52px] max-h-[120px]"
                    />
                  </div>
                  <Button
                    onClick={handleSendMessage}
                    disabled={!messageInput.trim() && pendingAttachments.length === 0}
                    size="icon"
                    className="h-[52px] w-[52px] rounded-full bg-primary hover:bg-primary/90 shadow-token-brand transition-colors duration-200 ease-[var(--ease-apple)] shrink-0 disabled:opacity-40"
                   aria-label="Send message">
                    <Send className="h-5 w-5" aria-hidden="true" />
                  </Button>
                </div>
              </div>

            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-8 sm:p-12 text-center bg-muted/10 dark:bg-background/10">
              <div className="relative mb-8">
                <div className="relative bg-card p-8 sm:p-12 rounded-[3rem] shadow-token-md border border-border/60">
                  <MessageSquare className="h-16 w-16 sm:h-24 sm:w-24 text-primary" aria-hidden="true" />
                </div>
              </div>
              {/* Heading sits far from what came before and close to the line
                  it introduces. */}
              <h2 className="text-2xl sm:text-4xl font-black mb-2 tracking-tight">
                {conversations.length === 0 ? "No conversations yet" : "Pick a conversation"}
              </h2>
              <p className="text-sm sm:text-base text-muted-foreground max-w-[38ch] mx-auto leading-[1.5]">
                {conversations.length === 0 ? emptyStateText : "Choose someone on the left to read and reply to the thread."}
              </p>
              {/* Only shown when the inbox is genuinely empty -- the same panel
                  also covers "you have conversations but haven't picked one
                  yet", where this CTA would be redundant clutter rather than
                  helpful. Previously the client-facing copy told the user to
                  "start a conversation with an artist" with no way to actually
                  do that from here. */}
              {isClient && conversations.length === 0 && (
                <Button asChild className="mt-6 rounded-full h-11 px-6">
                  <Link to="/explore-artists">Explore artists</Link>
                </Button>
              )}
            </div>
          )}
        </main>
      </div>
    </div>

    <AlertDialog open={showClearConfirm} onOpenChange={setShowClearConfirm}>
      <AlertDialogContent className="w-[92vw] max-w-md rounded-[2.5rem] border border-border/60 shadow-token-lg backdrop-blur-xl bg-background/95 p-8">
        <AlertDialogHeader className="space-y-4">
          <div className="mx-auto w-16 h-16 rounded-full bg-destructive/10 flex items-center justify-center mb-2">
            <Trash2 className="h-8 w-8 text-destructive" aria-hidden="true" />
          </div>
          <AlertDialogTitle className="text-2xl font-bold text-center tracking-tight">Clear chat history?</AlertDialogTitle>
          <AlertDialogDescription className="text-center text-muted-foreground text-base leading-[1.5]">
            This hides every message in this conversation for you. {activeConversation?.otherUser?.name ?? "The other person"} keeps their copy, and it can’t be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="flex flex-col sm:flex-row gap-3 mt-8">
          {/* 14px label in a 48px button is half its height; 10px in 56px was a
              quarter. The confirm here IS the destructive action, so Cancel
              sits beside it and takes focus. */}
          <AlertDialogCancel autoFocus className="h-12 flex-1 rounded-2xl text-sm font-medium border-border/50 hover:bg-muted">Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={executeClearChat}
            className="h-12 flex-1 rounded-2xl text-sm font-semibold bg-destructive text-destructive-foreground hover:bg-destructive/90 shadow-token-sm border-none"
          >
            Clear history
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>

    <AlertDialog open={showBlockConfirm} onOpenChange={setShowBlockConfirm}>
      <AlertDialogContent className="w-[92vw] max-w-md rounded-[2.5rem] border border-border/60 shadow-token-lg backdrop-blur-xl bg-background/95 p-8">
        <AlertDialogHeader className="space-y-4">
          {/* One look for every destructive action: amber here and red next
              door read as two different kinds of danger. */}
          <div className="mx-auto w-16 h-16 rounded-full bg-destructive/10 flex items-center justify-center mb-2">
            <Ban className="h-8 w-8 text-destructive" aria-hidden="true" />
          </div>
          <AlertDialogTitle className="text-2xl font-bold text-center tracking-tight">Block {activeConversation?.otherUser?.name}?</AlertDialogTitle>
          <AlertDialogDescription className="text-center text-muted-foreground text-base leading-[1.5]">
            You won’t receive messages from them, and this conversation closes.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="flex flex-col sm:flex-row gap-3 mt-8">
          <AlertDialogCancel autoFocus className="h-12 flex-1 rounded-2xl text-sm font-medium border-border/50 hover:bg-muted">Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={executeBlockUser}
            className="h-12 flex-1 rounded-2xl text-sm font-semibold bg-destructive text-destructive-foreground hover:bg-destructive/90 shadow-token-sm border-none"
          >
            Block user
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </>
  );
};

export default MessagingModule;
