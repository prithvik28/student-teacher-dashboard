// Shows a topic level as WORDS plus colour (never colour alone, for accessibility).
const LABELS = {
  strong: 'Strong performance',
  satisfactory: 'Satisfactory',
  needs_improvement: 'Needs improvement',
  remedial: 'Remedial recommended',
  not_enough_data: 'Not enough data yet',
};

export default function CategoryBadge({ category }) {
  return <span className={`category category--${category}`}>{LABELS[category] || category}</span>;
}

export { LABELS as CATEGORY_LABELS };
