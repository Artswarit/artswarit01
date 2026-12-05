import { ResponsiveContainer, PieChart, Pie, Tooltip, Cell } from "recharts";
import { useCurrencyFormat } from "@/hooks/useCurrencyFormat";

interface LazyPieChartProps {
  data: any[];
}

/**
 * Slices are shades of one hue (tip 12) rather than a violet → rose rainbow,
 * and each slice carries its own name on the chart so nothing has to be
 * matched back to a colour key (cognitive load).
 */
const SLICE_OPACITY = [1, 0.78, 0.56, 0.38, 0.24];

const LazyPieChart = ({ data }: LazyPieChartProps) => {
  const { format } = useCurrencyFormat();

  return (
    <ResponsiveContainer width="100%" height="100%">
      <PieChart>
        <Pie
          dataKey="value"
          nameKey="name"
          data={data}
          cx="50%"
          cy="50%"
          innerRadius={60}
          outerRadius={100}
          paddingAngle={2}
          fill="hsl(var(--primary))"
          animationDuration={600}
          label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
          labelLine={{ stroke: "hsl(var(--border))" }}
        >
          {data.map((entry, index) => (
            <Cell
              key={`cell-${index}`}
              fill="hsl(var(--primary))"
              fillOpacity={SLICE_OPACITY[index % SLICE_OPACITY.length]}
              stroke="hsl(var(--card))"
            />
          ))}
        </Pie>
        <Tooltip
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
          formatter={(value) => [format(Number(value)), "Revenue"]}
        />
      </PieChart>
    </ResponsiveContainer>
  );
};

export default LazyPieChart;
