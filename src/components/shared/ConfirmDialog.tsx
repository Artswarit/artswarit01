import * as React from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Loader2 } from "lucide-react";

/**
 * Canonical confirmation dialog.
 *
 * Wraps shadcn AlertDialog and standardizes:
 *  - destructive styling for dangerous confirms
 *  - async onConfirm with built-in loading + auto-close on success
 *  - keyboard / ARIA semantics inherited from Radix AlertDialog
 *
 * Existing ad-hoc AlertDialog usages remain valid (BlockUserButton, settings
 * delete account dialogs, etc.) — migration to this primitive is optional and
 * out of scope for Batch 2.
 */
export interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: React.ReactNode;
  description?: React.ReactNode;
  /**
   * Names the outcome, verb first ("Delete 3 files", "Decline project").
   * Required on purpose: a bare "Confirm"/"OK" tells nobody what will happen.
   */
  confirmLabel: string;
  cancelLabel?: string;
  /** Shown on the confirm button while the action runs, e.g. "Deleting…". */
  loadingLabel?: string;
  destructive?: boolean;
  loading?: boolean;
  onConfirm: () => void | Promise<void>;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  cancelLabel = "Cancel",
  loadingLabel,
  destructive,
  loading: loadingProp,
  onConfirm,
}) => {
  const [internalLoading, setInternalLoading] = React.useState(false);
  const loading = loadingProp ?? internalLoading;

  const handleConfirm = async (e: React.MouseEvent) => {
    e.preventDefault();
    try {
      setInternalLoading(true);
      await onConfirm();
      onOpenChange(false);
    } finally {
      setInternalLoading(false);
    }
  };

  return (
    <AlertDialog open={open} onOpenChange={(v) => !loading && onOpenChange(v)}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          {description ? (
            <AlertDialogDescription>{description}</AlertDialogDescription>
          ) : null}
        </AlertDialogHeader>
        {/* Cancel and the confirm stay together, and Cancel takes the default
            focus so Enter never fires a destructive action by accident. */}
        <AlertDialogFooter>
          <AlertDialogCancel autoFocus disabled={loading} className="min-h-[44px]">
            {cancelLabel}
          </AlertDialogCancel>
          <AlertDialogAction
            onClick={handleConfirm}
            disabled={loading}
            className={cn(
              "min-h-[44px]",
              destructive && buttonVariants({ variant: "destructive" }),
            )}
          >
            {loading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />
                {loadingLabel ?? `${confirmLabel}…`}
              </>
            ) : (
              confirmLabel
            )}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

export default ConfirmDialog;
