import ScoreLegend from './ScoreLegend.jsx';

// Explains the four levels and when a topic gets a label.
export default function ThresholdNote({ thresholds }) {
  if (!thresholds) return null;
  return (
    <div className="threshold-note">
      <ScoreLegend bands={thresholds} />
      <p className="muted small">A topic is only labelled after {thresholds.minAssessments ?? 2} or more assessments, so one bad day never labels a student.</p>
    </div>
  );
}
