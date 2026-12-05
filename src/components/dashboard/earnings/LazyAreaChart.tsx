import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip } from "recharts";
import { useCurrencyFormat } from "@/hooks/useCurrencyFormat";

interface LazyAreaChartProps {
  data: any[];
}

/**
 * One series, one hue, drawn flat (law of Prägnanz): no gradient fill, no
 * oversized stroke, and the y-axis is visible so values can be read off the
 * chart instead of only through a hover tooltip. Colours come from the theme
 * tokens so the chart follows dark mode.
 */
const LazyAreaChart = ({ data }: LazyAreaChartProps) => {
  const { format } = useCurrencyFormat();

  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart
        data={data}
        margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
      >
        <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="currentColor" opacity={0.08} />
        <XAxis
          dataKey="name"
          axisLine={false}
          tickLine={false}
          tick={{ fontSize: 11, fill: "currentColor", opacity: 0.6 }}
          dy={10}
        />
        <YAxis
          axisLine={false}
          tickLine={false}
          width={56}
          tick={{ fontSize: 11, fill: "currentColor", opacity: 0.6 }}
          tickFormatter={(value) => format(Number(value))}
        />
        <Tooltip
          cursor={{ stroke: "hsl(var(--border))" }}
          contentStyle={{
            borderRadius: "12px",
            border: "1px solid hsl(var(--border))",
            background: "hsl(var(--popover))",
            color: "hsl(var(--popover-foreground))",
            boxShadow: "var(--shadow-md)",
            padding: "10px 14px",
            fontSize: "12px",
          }}
          labelStyle={{ fontWeight: 600, marginBottom: "4px", color: "hsl(var(--popover-foreground))" }}
          itemStyle={{ fontWeight: 500, fontSize: "12px", color: "hsl(var(--popover-foreground))" }}
          formatter={(value) => [format(Number(value)), "Earnings"]}
        />
        <Area
          type="monotone"
          dataKey="earnings"
          stroke="hsl(var(--primary))"
          strokeWidth={2}
          fill="hsl(var(--primary))"
          fillOpacity={0.12}
          animationDuration={600}
          activeDot={{ r: 5, strokeWidth: 0, fill: "hsl(var(--primary))" }}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
};

export default LazyAreaChart;
