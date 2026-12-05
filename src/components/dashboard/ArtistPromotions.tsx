
import { useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";

const EMPTY_COPY = {
  active: {
    title: "No promotions running",
    why: "A promotion discounts your work for a set window, which is the usual nudge for undecided buyers.",
    action: "Create promotion",
  },
  scheduled: {
    title: "Nothing scheduled",
    why: "Scheduled promotions start on their own, so you can line up a sale well before it runs.",
    action: "Schedule a promotion",
  },
  ended: {
    title: "No past promotions",
    why: "Finished promotions stay here so you can see which discounts actually sold work.",
    action: "Create promotion",
  },
} as const;

interface ArtistPromotionsProps {
  isLoading?: boolean;
}

const ArtistPromotions = ({ isLoading = false }: ArtistPromotionsProps) => {
  const [promotions] = useState([
    {
      id: "1",
      title: "Summer Sale",
      status: "active",
      startDate: "2023-07-01",
      endDate: "2023-07-31",
      discount: "20%",
    },
    {
      id: "2",
      title: "New Collection Launch",
      status: "scheduled",
      startDate: "2023-08-15",
      endDate: "2023-09-15",
      discount: "15%",
    },
    {
      id: "3",
      title: "Back to School",
      status: "ended",
      startDate: "2023-08-01",
      endDate: "2023-08-31",
      discount: "10%",
    },
  ]);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-10 w-48 bg-muted animate-pulse rounded-md"></div>
        <div className="h-64 bg-muted animate-pulse rounded-md"></div>
        <div className="h-64 bg-muted animate-pulse rounded-md"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-semibold">Promotions</h2>
        <Button>Create promotion</Button>
      </div>
      <Tabs defaultValue="active" className="w-full">
        <div className="overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0">
          <TabsList className="w-full h-auto min-h-[52px] sm:min-h-0 p-1 bg-muted/50 rounded-lg flex items-stretch gap-1">
            <TabsTrigger value="active" className="flex-1 min-w-[80px] py-2 sm:py-2.5 px-3 rounded-md transition-all">Active</TabsTrigger>
            <TabsTrigger value="scheduled" className="flex-1 min-w-[80px] py-2 sm:py-2.5 px-3 rounded-md transition-all">Scheduled</TabsTrigger>
            <TabsTrigger value="ended" className="flex-1 min-w-[80px] py-2 sm:py-2.5 px-3 rounded-md transition-all">Ended</TabsTrigger>
          </TabsList>
        </div>
        {(["active", "scheduled", "ended"] as const).map((state) => {
          const items = promotions.filter((promo) => promo.status === state);
          return (
            <TabsContent key={state} value={state} className="space-y-4 pt-4">
              {items.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-border/60 bg-muted/10 px-6 py-12 text-center">
                  <p className="font-medium text-foreground">{EMPTY_COPY[state].title}</p>
                  <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
                    {EMPTY_COPY[state].why}
                  </p>
                  <Button variant="outline" className="mt-5 rounded-xl">
                    {EMPTY_COPY[state].action}
                  </Button>
                </div>
              ) : (
                items.map((promo) => (
                  <Card key={promo.id}>
                    <CardHeader>
                      <CardTitle>{promo.title}</CardTitle>
                      <CardDescription className="tabular-nums">
                        {promo.startDate} – {promo.endDate}
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="flex items-baseline justify-between gap-4 border-t border-border/50 pt-3">
                        <span className="text-sm text-muted-foreground">Discount</span>
                        <span className="text-sm font-semibold tabular-nums">{promo.discount}</span>
                      </div>
                    </CardContent>
                    <CardFooter>
                      <Button variant="outline">View details</Button>
                    </CardFooter>
                  </Card>
                ))
              )}
            </TabsContent>
          );
        })}
      </Tabs>
    </div>
  );
};

export default ArtistPromotions;
