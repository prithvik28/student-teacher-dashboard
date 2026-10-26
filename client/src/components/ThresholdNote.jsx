export default function ThresholdNote({ thresholds }) {
  if (!thresholds) return null;
  return (
    <p className="muted small">
      Strong: {thresholds.strongMin}% and above. Needs improvement: {thresholds.improvementMin}–{thresholds.strongMin}%.
      Needs additional support: below {thresholds.improvementMin}%. A topic is only labelled after {thresholds.minAssessments} or more assessments.
      These are provisional settings.
    </p>
  );
}
