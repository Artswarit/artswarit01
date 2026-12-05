import React from "react";
import { cn } from "@/lib/utils";
import { Avatar } from "@/components/ui/avatar";
import { onImageError } from "@/lib/default-images";

interface Message {
  id: string;
  content: string;
  sender?: string;
  created_at?: string | Date;
  sender_id?: string;
  user_id?: string;
}

interface MessageBubbleProps {
  message: Message;
  isOwn: boolean;
  nextSame?: boolean;
  prevSame?: boolean;
  avatarUrl?: string | null;
  senderName?: string;
  /**
   * Plays the iMessage pop-in. Only the newest bubble gets it: an entrance on
   * every row replays the whole thread on each render, and a thread is read
   * many times a day. `prefers-reduced-motion` kills it globally (index.css).
   */
  animateIn?: boolean;
  children?: React.ReactNode;
}

/** Bubble corner radii. The tail corner is the same 6px on both sides, so a
 *  sent and a received bubble are mirror images rather than two shapes. */
const BUBBLE_RADIUS = "26px";
const TAIL_RADIUS = "8px";

export const MessageBubble: React.FC<MessageBubbleProps> = ({
  message,
  isOwn,
  nextSame = false,
  prevSame = false,
  avatarUrl,
  senderName,
  animateIn = false,
  children,
}) => {
  const timeString = message.created_at
    ? new Date(message.created_at).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      })
    : "";

  return (
    <div
      className={cn(
        "flex items-end gap-2.5 max-w-[85%] sm:max-w-[75%]",
        isOwn ? "ml-auto flex-row-reverse" : "mr-auto"
      )}
    >
      {!isOwn && (
        <div className="w-8 h-8 shrink-0">
          {!nextSame && (
            <Avatar className="h-8 w-8 rounded-full shadow-token-sm">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt=""
                  onError={onImageError("avatar")}
                  className="h-full w-full rounded-full object-cover aspect-square"
                />
              ) : (
                <div className="w-full h-full bg-primary/10 text-primary flex items-center justify-center font-semibold text-xs uppercase rounded-full">
                  {(senderName || "U").slice(0, 1)}
                </div>
              )}
            </Avatar>
          )}
        </div>
      )}

      <div className={cn("flex flex-col min-w-0", isOwn ? "items-end" : "items-start")}>
        {!isOwn && !nextSame && senderName && (
          // Sits on the bubble's own text inset (16px) so the name and the
          // first line of the message share one left edge.
          // whitespace-nowrap: this column is only as wide as its widest
          // child, so next to a two-character message like "hh" the name wrapped
          // mid-surname and read as centred. Letting it set the column width
          // keeps it on one line, flush with the bubble's text inset.
          <span className="mb-1 ml-4 max-w-[14rem] truncate text-footnote font-semibold leading-[1.3] text-foreground/80">
            {senderName}
          </span>
        )}
        <div
          className={cn(
            // No hairline on the received bubble: against the thread's tinted
            // background the soft shadow already lifts it off, and a border
            // plus a shadow reads as two outlines of the same shape.
            "px-5 py-2.5 select-text shadow-token-md",
            animateIn && (isOwn ? "bubble-in bubble-in-right" : "bubble-in"),
            isOwn
              ? "bg-primary text-primary-foreground"
              : "bg-card text-card-foreground"
          )}
          style={{
            // 200ms on --ease-apple, overriding the 320ms default of .bubble-in.
            animationDuration: animateIn ? "200ms" : undefined,
            borderBottomRightRadius: isOwn && nextSame ? TAIL_RADIUS : BUBBLE_RADIUS,
            borderTopRightRadius: isOwn && prevSame ? TAIL_RADIUS : BUBBLE_RADIUS,
            borderBottomLeftRadius: !isOwn && nextSame ? TAIL_RADIUS : BUBBLE_RADIUS,
            borderTopLeftRadius: !isOwn && prevSame ? TAIL_RADIUS : BUBBLE_RADIUS,
          }}
        >
          {message.content && (
            // 15px / 1.47 line height, measure capped at 52ch so a long
            // paragraph never runs the full width of a desktop thread.
            <p className="whitespace-pre-wrap break-words text-subhead font-normal leading-[1.47] max-w-[52ch]">
              {message.content}
            </p>
          )}
          {children}
          {timeString && (
            <span
              className={cn(
                // Full opacity on the coloured bubble: white on --primary is
                // 4.65:1, and any opacity below 100% drops under 4.5:1.
                "block text-caption2 leading-[1.4] mt-1 text-right tabular-nums",
                isOwn ? "text-primary-foreground" : "text-muted-foreground"
              )}
            >
              {timeString}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

export default MessageBubble;
