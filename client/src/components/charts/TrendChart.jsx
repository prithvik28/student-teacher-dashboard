import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';

// Line chart of percentage per assessment. A table with the same numbers is always shown nearby,
// so screen-reader users get the data too.
export default function TrendChart({ points, label }) {
  const data = points.filter((p) => p.percentage !== null).map((p) => ({ name: p.title, percentage: p.percentage }));
  if (data.length < 2) return <p className="muted">The trend chart appears after two or more assessments.</p>;
  return (
    <div className="chart" role="img" aria-label={label}>
      <ResponsiveContainer width="100%" height={220}>
        <LineChart data={data} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#ece8f7" />
          <XAxis dataKey="name" />
          <YAxis domain={[0, 100]} unit="%" />
          <Tooltip formatter={(v) => `${v}%`} />
          <Line type="monotone" dataKey="percentage" stroke="#7c66e8" strokeWidth={3} dot={{ r: 5, fill: "#fff", stroke: "#7c66e8", strokeWidth: 2 }} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
