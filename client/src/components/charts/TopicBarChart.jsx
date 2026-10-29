import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine, Cell } from 'recharts';
import { scoreBand, BAND_COLORS } from '../../utils/scoreBand.js';

// Bar per topic (class average %), coloured by score band (green / amber / red). Dashed lines mark the category thresholds.
export default function TopicBarChart({ topics, thresholds, label }) {
  if (topics.length === 0) return null;
  const data = topics.map((t) => ({ name: t.name, percentage: t.percentage }));
  return (
    <div className="chart" role="img" aria-label={label}>
      <ResponsiveContainer width="100%" height={240}>
        <BarChart data={data} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="name" />
          <YAxis domain={[0, 100]} unit="%" />
          <Tooltip formatter={(v) => `${v}%`} />
          <ReferenceLine y={thresholds.strongMin} stroke="#1e7b45" strokeDasharray="4 4" />
          <ReferenceLine y={thresholds.improvementMin} stroke="#b3261e" strokeDasharray="4 4" />
          <Bar dataKey="percentage" name="Class average" fill="#2457c5">
            {data.map((d) => <Cell key={d.name} fill={BAND_COLORS[scoreBand(d.percentage) || 'none']} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
