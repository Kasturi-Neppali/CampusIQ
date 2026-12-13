// Single-series charts: one hue (viz slot 1), no legend, recessive grid, hover tooltips.
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, AreaChart, Area, ReferenceLine, Cell } from 'recharts';

const SERIES = '#257de0';
const AXIS = { fontSize: 12, fill: '#64748b' };
const tooltipStyle = { borderRadius: 10, border: '1px solid #e2e8f0', fontSize: 12, boxShadow: '0 4px 12px rgba(15,23,42,.08)' };

export function BarSeries({ data, x, y, height = 260, unit = '', max, threshold, name }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: threshold ? 56 : 8, left: -12, bottom: 0 }} barCategoryGap="28%">
        <CartesianGrid vertical={false} stroke="#eef2f6" />
        <XAxis dataKey={x} tick={AXIS} axisLine={false} tickLine={false} />
        <YAxis tick={AXIS} axisLine={false} tickLine={false} domain={[0, max ?? 'auto']} unit={unit} />
        <Tooltip cursor={{ fill: '#f1f5f9' }} contentStyle={tooltipStyle} formatter={(v) => [`${v}${unit}`, name || y]} />
        {threshold && <ReferenceLine y={threshold} stroke="#94a3b8" strokeDasharray="4 4" label={{ value: `${threshold}${unit} min`, position: 'right', fontSize: 11, fill: '#64748b' }} />}
        <Bar dataKey={y} radius={[4, 4, 0, 0]} maxBarSize={44} isAnimationActive={false}>
          {data.map((d, i) => <Cell key={i} fill={SERIES} fillOpacity={threshold && d[y] < threshold ? 0.45 : 1} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function TrendArea({ data, x, y, height = 260, unit = '', name, domain = ['auto', 'auto'] }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
        <defs>
          <linearGradient id="trendFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={SERIES} stopOpacity={0.22} />
            <stop offset="100%" stopColor={SERIES} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke="#eef2f6" />
        <XAxis dataKey={x} tick={AXIS} axisLine={false} tickLine={false} minTickGap={24}
          tickFormatter={(d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} />
        <YAxis tick={AXIS} axisLine={false} tickLine={false} domain={domain} unit={unit} />
        <Tooltip contentStyle={tooltipStyle} cursor={{ stroke: '#94a3b8', strokeDasharray: '3 3' }}
          labelFormatter={(d) => new Date(d).toDateString()} formatter={(v) => [`${v}${unit}`, name || y]} />
        <Area isAnimationActive={false} type="monotone" dataKey={y} stroke={SERIES} strokeWidth={2} fill="url(#trendFill)" activeDot={{ r: 5, strokeWidth: 2, stroke: '#fff' }} />
      </AreaChart>
    </ResponsiveContainer>
  );
}
