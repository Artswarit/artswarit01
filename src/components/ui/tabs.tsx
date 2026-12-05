import * as React from "react"
import * as TabsPrimitive from "@radix-ui/react-tabs"

import { cn } from "@/lib/utils"

const Tabs = TabsPrimitive.Root

const TabsList = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.List>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.List>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.List
    ref={ref}
    className={cn(
      // h-11 so each trigger is a 36px visual inside a 44px row; the
      // hit-target pseudo-element takes every trigger to 44×44.
      "inline-flex h-11 items-center justify-start rounded-md bg-muted p-1 text-muted-foreground w-full overflow-x-auto snap-x snap-mandatory",
      className
    )}
    {...props}
  />
))
TabsList.displayName = TabsPrimitive.List.displayName

const TabsTrigger = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.Trigger
    ref={ref}
    className={cn(
      // Tip 2: the trigger fills the list's 36px inner height, so 12px text
      // reads 0.47 and 14px text 0.54. Tip 13: 16px sides is 2× the 8px.
      // `transition-all` replaced by named properties, and the active chip
      // takes the layered token shadow instead of Tailwind's single drop.
      "hit-target-44 inline-flex h-full items-center justify-center whitespace-normal sm:whitespace-nowrap break-words rounded-sm px-4 text-xs sm:text-sm font-medium leading-[1.4] ring-offset-background transition-[background-color,color,box-shadow] duration-200 ease-apple hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0 disabled:pointer-events-none disabled:opacity-50 disabled:cursor-not-allowed data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-token-xs min-w-0 snap-start",
      className
    )}
    {...props}
  />
))
TabsTrigger.displayName = TabsPrimitive.Trigger.displayName

const TabsContent = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Content>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.Content
    ref={ref}
    className={cn(
      // Tabs are switched constantly and reachable from the arrow keys, so
      // the panel shows on the next frame: the 500ms fade-in that used to
      // run here fell behind the keys and only made people wait.
      "mt-2 ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0",
      className
    )}
    {...props}
  />
))
TabsContent.displayName = TabsPrimitive.Content.displayName

export { Tabs, TabsList, TabsTrigger, TabsContent }
