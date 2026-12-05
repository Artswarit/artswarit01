import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { TrendingUp, TrendingDown, Eye, Heart, DollarSign, Users } from 'lucide-react';
import { useCurrencyFormat } from '@/hooks/useCurrencyFormat';

interface AnalyticsData {
  totalViews: number;
  totalLikes: number;
  totalRevenue: number;
  totalFollowers: number;
  viewsGrowth: number;
  likesGrowth: number;
  revenueGrowth: number;
  followersGrowth: number;
}

interface ArtworkAnalyticsProps {
  data: AnalyticsData;
}

const ArtworkAnalytics = ({ data }: ArtworkAnalyticsProps) => {
  const { format: formatCurrency } = useCurrencyFormat();
  
  const formatNumber = (num: number) => {
    if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
    if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
    return num.toString();
  };

  const formatGrowth = (growth: number) => {
    const isPositive = growth >= 0;
    const Icon = isPositive ? TrendingUp : TrendingDown;
    const color = isPositive ? 'text-success' : 'text-destructive';
    
    return (
      <div className={`flex items-center gap-1 ${color}`}>
        <Icon className="h-3 w-3" />
        <span className="text-xs font-medium tabular-nums">{Math.abs(growth)}%</span>
      </div>
    );
  };

  const stats = [
    {
      title: 'Total views',
      value: formatNumber(data.totalViews),
      growth: data.viewsGrowth,
      icon: Eye,
      color: 'text-info'
    },
    {
      title: 'Total likes',
      value: formatNumber(data.totalLikes),
      growth: data.likesGrowth,
      icon: Heart,
      color: 'text-destructive'
    },
    {
      title: 'Total revenue',
      value: formatCurrency(data.totalRevenue),
      growth: data.revenueGrowth,
      icon: DollarSign,
      color: 'text-success'
    },
    {
      title: 'Total followers',
      value: formatNumber(data.totalFollowers),
      growth: data.followersGrowth,
      icon: Users,
      color: 'text-primary'
    }
  ];

  return (
    <Card className="rounded-[2rem] border-primary/10 backdrop-blur-md overflow-hidden">
      <CardHeader className="border-b border-primary/5 pb-4">
        <CardTitle className="text-xl font-black uppercase tracking-widest text-primary/80">Performance analytics</CardTitle>
      </CardHeader>
      <CardContent className="p-4 sm:p-6">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
          {stats.map((stat, index) => (
            <div key={index} className="p-4 sm:p-5 border border-primary/10 rounded-3xl bg-background/50 hover:bg-background hover:border-primary/30 transition-[transform,box-shadow,background-color,border-color,color,fill,stroke] duration-300 shadow-sm hover:shadow-md hover:-translate-y-1 group">
              <div className="flex items-center justify-between mb-3">
                <div className={`p-2 rounded-xl bg-muted/50 group-hover:bg-background transition-colors ${stat.color}`}>
                  <stat.icon className="h-5 w-5 sm:h-6 sm:w-6" />
                </div>
                {formatGrowth(stat.growth)}
              </div>
              {/* Tip 18: the gap under a stacked number equals the label's own font size. */}
              <div>
                <p className="text-2xl sm:text-3xl font-black tracking-tighter tabular-nums text-foreground group-hover:text-primary transition-colors">{stat.value}</p>
                <p className="mt-2.5 sm:mt-3 text-[10px] sm:text-xs font-bold text-muted-foreground uppercase tracking-[0.15em]">{stat.title}</p>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
};

export default ArtworkAnalytics;
