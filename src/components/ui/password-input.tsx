import * as React from "react";
import { Eye, EyeOff } from "lucide-react";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";

export interface PasswordInputProps
  extends Omit<React.ComponentProps<"input">, "type"> {
  /** Optional override for the toggle button aria-label */
  toggleLabel?: string;
}

/**
 * Password input with built-in show/hide toggle.
 * Drop-in replacement for <Input type="password" />.
 */
const PasswordInput = React.forwardRef<HTMLInputElement, PasswordInputProps>(
  ({ className, toggleLabel, disabled, ...props }, ref) => {
    const [visible, setVisible] = React.useState(false);
    return (
      <div className="relative w-full">
        <Input
          {...props}
          ref={ref}
          type={visible ? "text" : "password"}
          disabled={disabled}
          className={cn("pr-11", className)}
        />
        <button
          type="button"
          // `tabIndex={-1}` put the only way to reveal the password out of
          // reach of the keyboard.
          aria-label={
            toggleLabel ?? (visible ? "Hide password" : "Show password")
          }
          aria-pressed={visible}
          onClick={() => setVisible((v) => !v)}
          disabled={disabled}
          className="hit-target-44 absolute right-1 top-1/2 -translate-y-1/2 inline-flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground ring-offset-background transition-colors duration-200 ease-apple hover:text-foreground hover:bg-accent disabled:opacity-50 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          {/* Off the icon scale (`h-[18px]`) and onto it. */}
          {visible ? (
            <EyeOff className="size-icon-md" aria-hidden="true" />
          ) : (
            <Eye className="size-icon-md" aria-hidden="true" />
          )}
        </button>
      </div>
    );
  }
);
PasswordInput.displayName = "PasswordInput";

export { PasswordInput };
