import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine } from 'recharts';

// Bar per topic (class average %). Dashed lines mark the category thresholds.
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
          <Bar dataKey="percentage" fill="#2457c5" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
