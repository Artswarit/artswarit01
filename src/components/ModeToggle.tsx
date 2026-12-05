import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';
import { useTheme } from 'next-themes';

/**
 * Light/dark switch.
 *
 * - Built on the shared `Switch` primitive, which already gives 200ms thumb
 *   travel on --ease-apple, a 44×44 hit region and the designed focus ring,
 *   so nothing is overridden locally.
 * - `resolvedTheme` drives the state: the old `theme === 'light'` check left
 *   the first click doing nothing visible when the stored value was "system".
 * - The icons swap with the state in both themes and are decoration; the
 *   control is named for assistive tech with aria-label.
 */
export function ModeToggle({ className }: { className?: string }) {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);

  // Resolve the theme before the switch renders a state, so it never shows
  // the wrong position and then corrects itself.
  React.useEffect(() => setMounted(true), []);

  const isDark = mounted && resolvedTheme === 'dark';

  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <Sun
        aria-hidden="true"
        className={cn(
          'h-4 w-4 transition-colors duration-200 ease-apple',
          isDark ? 'text-muted-foreground' : 'text-foreground'
        )}
      />
      <Switch
        checked={isDark}
        onCheckedChange={(checked) => setTheme(checked ? 'dark' : 'light')}
        aria-label="Dark mode"
      />
      <Moon
        aria-hidden="true"
        className={cn(
          'h-4 w-4 transition-colors duration-200 ease-apple',
          isDark ? 'text-foreground' : 'text-muted-foreground'
        )}
      />
    </span>
  );
}

export default ModeToggle;
