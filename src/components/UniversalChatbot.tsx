import React, { useState, useRef, useEffect } from "react";
import { X, Loader2, Send, MessageCircle } from "lucide-react";
import { useProfile } from "@/hooks/useProfile";
import { useLocation, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import MessageBubble from "@/components/shared/MessageBubble";

type Message = {
  sender: "user" | "bot";
  text: string;
};

const onboardingTips = {
  artist: [
    "Hey! I can help with uploads, projects, earnings & more.",
    "Try asking: 'How do I upload artwork?'",
  ],
  client: [
    "Hey! Looking for artists or project help?",
    "Try: 'How do I message an artist?'",
  ],
  admin: [
    "Hi Admin! Ask about moderation or analytics.",
    "Try: 'Show platform stats'",
  ],
  general: [
    "Hi! I'm your Artswarit Assistant.",
    "Ask me anything about the platform!",
  ],
};

const UniversalChatbot: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const { profile } = useProfile();
  const navigate = useNavigate();
  const location = useLocation();
  const role = profile?.role || "client";
  const panel =
    location.pathname.includes("artist-dashboard") || role === "artist"
      ? "artist"
      : location.pathname.includes("client-dashboard") || role === "client"
      ? "client"
      : location.pathname.includes("admin-dashboard") || role === "admin"
      ? "admin"
      : "general";
  const isDashboardRoute =
    location.pathname.includes("artist-dashboard") ||
    location.pathname.includes("client-dashboard") ||
    location.pathname.includes("admin-dashboard");
  const isDashboardMessages =
    isDashboardRoute &&
    new URLSearchParams(location.search).get("tab") === "messages";

  useEffect(() => {
    if (open && messages.length === 0) {
      setMessages([
        { sender: "bot", text: onboardingTips[panel]?.[0] || onboardingTips.general[0] },
        { sender: "bot", text: onboardingTips[panel]?.[1] || onboardingTips.general[1] },
      ]);
    }
  }, [open]);

  const chatRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    setTimeout(() => {
      if (chatRef.current) chatRef.current.scrollTop = chatRef.current.scrollHeight;
    }, 50);
  }, [messages, open]);

  const callChatGpt = async (
    userMessages: { role: string; content: string }[]
  ) => {
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData.session) {
      setMessages((m) => [
        ...m,
        { sender: "bot", text: "Please sign in to chat with the Artswarit Assistant." },
      ]);
      return;
    }
    setIsLoading(true);
    try {
      const { data: out, error } = await supabase.functions.invoke(
        "universal-chatgpt-assistant",
        {
          body: {
            messages: userMessages,
            userRole: panel,
            location: location.pathname,
          },
        }
      );
      if (error) throw error;
      if (out.answer) {
        setMessages((m) => [...m, { sender: "bot", text: out.answer }]);
      } else if (out.error) {
        const errorMessage =
          typeof out.error === "object" ? JSON.stringify(out.error) : out.error;
        setMessages((m) => [
          ...m,
          { sender: "bot", text: `Error: ${errorMessage}` },
        ]);
      } else {
        setMessages((m) => [
          ...m,
          { sender: "bot", text: "Sorry, I couldn't get an answer." },
        ]);
      }
    } catch (err: any) {
      setMessages((m) => [
        ...m,
        { sender: "bot", text: `Error: ${err.message}` },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSend = async (value?: string) => {
    const text = typeof value === "string" ? value.trim() : input.trim();
    if (!text) return;
    setMessages((m) => [...m, { sender: "user", text }]);
    setInput("");
    const mapped = [
      ...messages.map((msg) => ({
        role: msg.sender === "user" ? "user" : "assistant",
        content: msg.text,
      })),
      { role: "user", content: text },
    ];
    await callChatGpt(mapped);
  };

  const handleInputKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") handleSend();
  };

  const quickActions =
    panel === "artist"
      ? [
          { label: "Upload artwork", onClick: () => navigate("/artist-dashboard?tab=artworks") },
          { label: "View earnings", onClick: () => navigate("/artist-dashboard?tab=earnings") },
          { label: "Edit profile", onClick: () => navigate("/artist-dashboard?tab=profile") },
        ]
      : panel === "client"
      ? [
          { label: "Browse artists", onClick: () => navigate("/explore-artists") },
          { label: "My projects", onClick: () => navigate("/client-dashboard?tab=projects") },
          { label: "Saved artists", onClick: () => navigate("/client-dashboard?tab=artists") },
        ]
      : panel === "admin"
      ? [
          { label: "Pending artists", onClick: () => navigate("/admin-dashboard") },
          { label: "All artworks", onClick: () => navigate("/admin-dashboard?tab=artworks") },
        ]
      : [{ label: "Explore", onClick: () => navigate("/explore") }];

  return (
    <>
      {/* Floating icon button */}
      {!open && !isDashboardRoute && !isDashboardMessages && (
        <button
          onClick={() => setOpen(true)}
          className="fixed z-[100] bottom-[calc(5rem+var(--safe-bottom))] right-5 md:bottom-7 md:right-7 h-12 w-12 rounded-full bg-primary backdrop-blur-sm shadow-token-brand transition-[box-shadow] duration-200 ease-[var(--ease-apple)] flex items-center justify-center ring-4 ring-primary/20 cursor-pointer p-0"
          aria-label="Open the Artswarit assistant"
        >
          <div className="h-8 w-8 rounded-full bg-background flex items-center justify-center p-0.5 overflow-hidden">
            <img
              src="/icons/artswarit-logo-96.png"
              alt=""
              className="h-full w-full object-contain"
            />
          </div>
        </button>
      )}

      {/* Expanded Chat Window */}
      {open && (
        <div className="fixed z-[1000] inset-x-0 bottom-0 md:inset-x-auto md:bottom-7 md:right-7 md:w-[350px] animate-in slide-in-from-bottom-6 zoom-in-95 fade-in duration-300 ease-[var(--ease-apple)] fill-mode-both shadow-token-lg md:rounded-2xl overflow-hidden chat-window-container">
          <div className="rounded-none md:rounded-2xl border-t md:border border-border/60 overflow-hidden flex flex-col bg-card/70 backdrop-blur-[80px] shadow-token-lg h-[100dvh] md:h-auto md:max-h-[85vh] pt-[var(--safe-top)] md:pt-0">
            {/* Header */}
            <div className="bg-primary text-primary-foreground px-4 py-3.5 flex items-center justify-between shrink-0 border-b border-white/10">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 flex items-center justify-center shrink-0">
                  <img
                    src="/icons/artswarit-logo-96.png"
                    alt=""
                    className="h-10 w-10 object-contain"
                  />
                </div>
                <div className="leading-tight">
                  <p className="font-semibold text-sm leading-[1.4]">Artswarit assistant</p>
                  <p className="text-xs leading-[1.4] text-primary-foreground">Online • Ready to help</p>
                </div>
              </div>
              <button
                onClick={() => setOpen(false)}
                className="h-11 w-11 rounded-full hover:bg-primary-foreground/15 flex items-center justify-center transition-colors duration-200 ease-[var(--ease-apple)] shrink-0"
                aria-label="Close the assistant"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            {/* Quick Actions */}
            <div className="flex gap-2 px-3 py-2.5 overflow-x-auto border-b border-white/10 bg-transparent shrink-0 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
              {quickActions.map(({ label, onClick }) => (
                <button
                  key={label}
                  onClick={() => {
                    setOpen(false);
                    onClick();
                  }}
                  className="shrink-0 text-xs font-medium leading-[1.4] px-4 py-2 min-h-[36px] rounded-full border border-border bg-card hover:bg-accent hover:text-accent-foreground transition-colors duration-200 ease-[var(--ease-apple)] whitespace-nowrap"
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Messages Area */}
            <div
              role="log"
              aria-label="Conversation with the Artswarit assistant"
              className="flex-1 flex flex-col gap-3 px-3 py-4 overflow-y-auto min-h-[220px] bg-transparent [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]"
              style={{ scrollBehavior: "smooth" }}
              ref={chatRef}
            >
              {messages.map((msg, i) => (
                <MessageBubble
                  key={i}
                  message={{
                    id: String(i),
                    content: msg.text,
                    sender: msg.sender,
                  }}
                  isOwn={msg.sender === "user"}
                  animateIn={i === messages.length - 1}
                  avatarUrl={msg.sender === "bot" ? "/icons/artswarit-logo-96.png" : null}
                  senderName={msg.sender === "user" ? "You" : "Artswarit assistant"}
                />
              ))}
              {isLoading && (
                <div className="flex items-end gap-2.5 justify-start" role="status" aria-live="polite">
                  <div className="h-8 w-8 flex items-center justify-center shrink-0">
                    <img
                      src="/icons/artswarit-logo-96.png"
                      alt=""
                      className="h-7 w-7 object-contain"
                    />
                  </div>
                  {/* Same dots, shape and 200ms curve as the dashboard thread:
                      one role, one look. */}
                  <div
                    className="bg-card border border-border/60 rounded-[20px] px-4 py-2.5 flex items-center gap-1 bubble-in"
                    style={{ animationDuration: '200ms' }}
                  >
                    <span className="typing-dot" aria-hidden="true" />
                    <span className="typing-dot" aria-hidden="true" />
                    <span className="typing-dot" aria-hidden="true" />
                    <span className="sr-only">Assistant is typing</span>
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 px-3 py-2.5 border-t border-white/10 bg-white/10 shrink-0 pb-[calc(1.25rem+var(--safe-bottom))] xl:pb-2.5">
              <input
                ref={inputRef}
                aria-label="Ask the Artswarit assistant"
                className="flex-1 h-11 text-callout leading-[1.4] bg-background rounded-full px-5 outline-none border border-border focus:border-primary/40 focus-visible:ring-2 focus-visible:ring-ring transition-colors duration-200 ease-[var(--ease-apple)] placeholder:text-muted-foreground text-foreground"
                autoFocus={open}
                disabled={isLoading}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleInputKey}
                placeholder="Ask me anything…"
              />
              <button
                onClick={() => handleSend()}
                disabled={isLoading || !input.trim()}
                className="h-11 w-11 rounded-full bg-primary text-primary-foreground flex items-center justify-center shrink-0 disabled:opacity-40 hover:bg-primary/90 transition-colors duration-200 ease-[var(--ease-apple)]"
                aria-label="Send message"
              >
                {isLoading ? (
                  <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                ) : (
                  <Send className="h-5 w-5" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default UniversalChatbot;
