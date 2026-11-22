import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Cell, Legend } from 'recharts';
import { scoreBand, BAND_COLORS, BAND_INFO } from '../../utils/scoreBand.js';

// One bar per subject: the student's average %, coloured by band, with the class average next to it (grey).
// A table with the same numbers is shown alongside by the page, so screen-reader users get the data too.
export default function SubjectAverageChart({ subjects, label }) {
  const data = subjects
    .filter((s) => s.average !== null)
    .map((s) => ({ name: s.subjectName, average: s.average, classAverage: s.classAverage, band: scoreBand(s.average) }));
  if (data.length === 0) return <p className="muted">The chart appears once marks are recorded.</p>;
  const hasClass = data.some((d) => d.classAverage !== null && d.classAverage !== undefined);
  return (
    <div className="chart" role="img" aria-label={label}>
      <ResponsiveContainer width="100%" height={260}>
        <BarChart data={data} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#ece8f7" />
          <XAxis dataKey="name" interval={0} tick={{ fontSize: 12 }} />
          <YAxis domain={[0, 100]} unit="%" />
          <Tooltip formatter={(v, name, item) => (name === 'Your average' ? `${v}% (${BAND_INFO[item.payload.band]?.label})` : `${v}%`)} />
          <Legend />
          <Bar dataKey="average" name="Your average" fill={BAND_COLORS.strong} radius={[6, 6, 0, 0]}>
            {data.map((d) => <Cell key={d.name} fill={BAND_COLORS[d.band || 'none']} />)}
          </Bar>
          {hasClass && <Bar dataKey="classAverage" name="Class average" fill="#cfc8ea" radius={[6, 6, 0, 0]} />}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
