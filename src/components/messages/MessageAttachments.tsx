import React, { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Paperclip, X, Image, FileText, Loader2, Download } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { getSignedStorageUrl, inferStorageBucket } from "@/lib/storage/signedUrl";

// Attachments live in the private "message-attachments" bucket; the stored URL
// is only a path carrier and is resolved to a signed URL before use.
export const MESSAGE_ATTACHMENT_BUCKET = "message-attachments";

/**
 * Buckets a message attachment can legitimately live in, current first.
 *
 * Attachments sent before the move to a private bucket are still stored under
 * the public `media` bucket. Those URLs must be signed too — otherwise they
 * only resolve while `media` stays publicly readable, which is the exposure
 * we're closing.
 */
const MESSAGE_ATTACHMENT_BUCKETS = [MESSAGE_ATTACHMENT_BUCKET, "media"] as const;

export interface Attachment {
  name: string;
  url: string;
  type: string;
  size: number;
}

/** Resolves a stored attachment URL into a short-lived signed URL. */
const useSignedAttachmentUrl = (url?: string) => {
  const [signedUrl, setSignedUrl] = useState<string>("");

  useEffect(() => {
    let cancelled = false;
    if (!url) {
      setSignedUrl("");
      return;
    }
    const bucket = inferStorageBucket(url, MESSAGE_ATTACHMENT_BUCKETS) ?? MESSAGE_ATTACHMENT_BUCKET;
    getSignedStorageUrl(url, bucket).then((resolved) => {
      if (!cancelled) setSignedUrl(resolved);
    });
    return () => {
      cancelled = true;
    };
  }, [url]);

  return signedUrl;
};


interface AttachmentInputProps {
  onAttach: (attachment: Attachment) => void;
  disabled?: boolean;
}

export const AttachmentInput = ({ onAttach, disabled }: AttachmentInputProps) => {
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const abortControllerRef = useRef<AbortController | null>(null);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file size (max 10MB)
    if (file.size > 10 * 1024 * 1024) {
      toast({
        variant: "destructive",
        title: "File too large",
        description: "Please select a file smaller than 10MB.",
      });
      return;
    }

    setUploading(true);
    abortControllerRef.current = new AbortController();

    try {
      const { data: authData } = await supabase.auth.getUser();
      const userId = authData?.user?.id;
      if (!userId) throw new Error("You must be signed in to attach files.");

      const fileExt = file.name.split(".").pop();
      const fileName = `${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;
      // Owner-scoped folder: storage policies key access off the first segment.
      const filePath = `${userId}/${fileName}`;

      const uploadOptions: any = {
        signal: abortControllerRef.current?.signal
      };

      const { error: uploadError } = await supabase.storage
        .from(MESSAGE_ATTACHMENT_BUCKET)
        .upload(filePath, file, uploadOptions);
      if (uploadError) {
        if (uploadError.name === 'AbortError') return;
        throw uploadError;
      }

      const { data: urlData } = supabase.storage
        .from(MESSAGE_ATTACHMENT_BUCKET)
        .getPublicUrl(filePath);

      const attachment: Attachment = {
        name: file.name,
        url: urlData.publicUrl,
        type: file.type,
        size: file.size,
      };


      onAttach(attachment);
      toast({
        title: "File attached",
        description: `${file.name} is ready to send.`,
      });
    } catch (error: any) {
      if (error.name === 'AbortError') return;
      console.error("Error uploading file:", error);
      toast({
        variant: "destructive",
        title: "Upload failed",
        description: "Failed to upload file. Please try again.",
      });
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  React.useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        className="hidden"
        onChange={handleFileSelect}
        accept="image/*,.pdf,.doc,.docx,.txt,.xls,.xlsx"
        disabled={disabled || uploading}
      />
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label="Attach a file" onClick={() => fileInputRef.current?.click()}
        disabled={disabled || uploading}
        className="shrink-0 h-11 w-11 rounded-xl"
      >
        {uploading ? (
          <Loader2 className="h-5 w-5 animate-spin" />
        ) : (
          <Paperclip className="h-5 w-5" />
        )}
      </Button>
    </>
  );
};

interface AttachmentPreviewProps {
  attachment: Attachment;
  onRemove: () => void;
}

export const AttachmentPreview: React.FC<AttachmentPreviewProps> = ({
  attachment,
  onRemove,
}) => {
  const signedUrl = useSignedAttachmentUrl(attachment?.url);
  if (!attachment) return null;
  const isImage = attachment.type?.startsWith("image/");
  const formatFileSize = (bytes: number) => {
    if (typeof bytes !== 'number' || isNaN(bytes)) return '0 B';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };



  return (
    // Chip padding: 8px top/bottom, 16px on the trailing side (2x), 8px on the
    // leading side because the thumbnail already reads as an edge.
    <div className="relative inline-flex items-center gap-3 py-2 pl-2 pr-4 bg-muted rounded-md max-w-[220px]">
      {isImage ? (
        <img
          src={signedUrl || ""}
          alt=""
          className="h-10 w-10 shrink-0 object-cover rounded-sm"
        />
      ) : (
        <div className="h-10 w-10 shrink-0 bg-background rounded-sm flex items-center justify-center">
          <FileText className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
        </div>
      )}

      <div className="flex-1 min-w-0">
        <p className="text-xs font-medium leading-[1.4] truncate">{attachment.name || "Unnamed file"}</p>
        <p className="text-xs font-normal leading-[1.4] text-muted-foreground tabular-nums">
          {formatFileSize(attachment.size || 0)}
        </p>
      </div>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="h-8 w-8 absolute -top-3 -right-3 bg-destructive text-destructive-foreground rounded-full hover:bg-destructive/90 shadow-token-sm border-2 border-background after:absolute after:content-[''] after:-inset-1.5 after:rounded-full"
        onClick={onRemove}
       aria-label={`Remove ${attachment.name || "attachment"}`}>
        <X className="h-4 w-4" />
      </Button>
    </div>
  );
};

interface AttachmentDisplayProps {
  attachments: Attachment[];
  isOwnMessage?: boolean;
}

const formatFileSize = (bytes: number) => {
  if (typeof bytes !== 'number' || isNaN(bytes)) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

/**
 * One received attachment.
 *
 * This is its own component because the signed-URL hook has to run per
 * attachment and hooks cannot run inside a `.map()`. The previous version
 * rendered `attachment.url` — the raw stored path — so every file in the
 * private `message-attachments` bucket 403'd when opened, even though the
 * upload preview signed it correctly.
 *
 * Until the signed URL resolves the control is inert rather than pointing at
 * a URL that would fail: no href, aria-disabled, and clicks suppressed.
 */
const AttachmentDisplayItem = ({
  attachment,
  isOwnMessage,
}: {
  attachment: Attachment;
  isOwnMessage: boolean;
}) => {
  const signedUrl = useSignedAttachmentUrl(attachment?.url);
  const isImage = attachment?.type?.startsWith("image/");
  const ready = Boolean(signedUrl);

  const guard = (e: React.MouseEvent) => {
    if (!ready) e.preventDefault();
  };

  if (!attachment) return null;

  if (isImage) {
    return (
      <a
        href={ready ? signedUrl : undefined}
        onClick={guard}
        aria-disabled={!ready}
        target="_blank"
        rel="noopener noreferrer"
        className="block"
        aria-label={ready ? `Open image ${attachment.name || "attachment"}` : "Preparing image…"}
      >
        {ready ? (
          <img
            src={signedUrl}
            alt={attachment.name || "Image attachment"}
            className="max-w-[280px] sm:max-w-[400px] max-h-[300px] sm:max-h-[500px] rounded-xl object-cover cursor-pointer hover:opacity-90 transition-opacity duration-200 ease-[var(--ease-apple)] shadow-token-xs border border-border/20"
          />
        ) : (
          <div
            className="w-[280px] sm:w-[400px] h-[200px] rounded-xl bg-muted animate-pulse border border-border/20"
            role="status"
            aria-label="Preparing image"
          />
        )}
      </a>
    );
  }

  return (
    <a
      href={ready ? signedUrl : undefined}
      onClick={guard}
      aria-disabled={!ready}
      target="_blank"
      rel="noopener noreferrer"
      className={`flex items-center gap-3 py-2.5 px-5 rounded-xl transition-colors duration-200 ease-[var(--ease-apple)] border border-border/20 max-w-[300px] sm:max-w-[400px] min-h-[44px] ${
        !ready ? "opacity-70 cursor-default " : ""
      }${
        isOwnMessage
          ? "bg-primary-foreground/15 hover:bg-primary-foreground/25 text-primary-foreground"
          : "bg-background hover:bg-muted text-foreground"
      }`}
    >
      <div className={`p-2 rounded-md shrink-0 ${isOwnMessage ? 'bg-primary-foreground/15' : 'bg-primary/5 text-primary'}`}>
        <FileText className="h-5 w-5 shrink-0" aria-hidden="true" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium leading-[1.4] truncate">{attachment.name || "Unnamed file"}</p>
        {/* Full opacity on the coloured bubble — white on --primary is
            only 4.65:1 to begin with, so any fade drops under 4.5:1. */}
        <p className={`text-xs font-normal leading-[1.4] tabular-nums ${isOwnMessage ? 'text-primary-foreground' : 'text-muted-foreground'}`}>
          {formatFileSize(attachment.size || 0)}
        </p>
      </div>
      <Download className={`h-4 w-4 shrink-0 ${isOwnMessage ? 'text-primary-foreground' : 'text-muted-foreground'}`} aria-hidden="true" />
    </a>
  );
};

export const AttachmentDisplay = ({
  attachments,
  isOwnMessage = false,
}: AttachmentDisplayProps) => {
  if (!attachments || attachments.length === 0) return null;

  return (
    <div className="flex flex-col gap-2 mt-2">
      {attachments.map((attachment, index) => (
        <AttachmentDisplayItem
          key={index}
          attachment={attachment}
          isOwnMessage={isOwnMessage}
        />
      ))}
    </div>
  );
};
