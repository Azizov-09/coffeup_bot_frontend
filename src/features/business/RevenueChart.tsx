import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatMoney } from '../../lib/format';

export function RevenueAreaChart({
  data,
  stroke = '#795548',
  fill = '#F2E8DC',
}: {
  data: { label: string; amount: number }[];
  stroke?: string;
  fill?: string;
}) {
  return (
    <div className="chart-container">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ left: 0, right: 16, top: 15, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E7DDD3" />
          <XAxis dataKey="label" axisLine={false} tickLine={false} />
          <YAxis tickFormatter={value => String(value)} axisLine={false} tickLine={false} />
          <Tooltip
            formatter={value => (typeof value === 'number' ? formatMoney(value) : '—')}
          />
          <Area
            type="monotone"
            dataKey="amount"
            name="Tushum"
            stroke={stroke}
            fill={fill}
            strokeWidth={2}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function BestsellersBarChart({
  data,
}: {
  data: { name: string; quantity: number }[];
}) {
  return (
    <div className="chart-container">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E7DDD3" />
          <XAxis dataKey="name" axisLine={false} tickLine={false} />
          <YAxis axisLine={false} tickLine={false} />
          <Tooltip />
          <Bar dataKey="quantity" name="Soni" fill="#B8875B" radius={[6, 6, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
