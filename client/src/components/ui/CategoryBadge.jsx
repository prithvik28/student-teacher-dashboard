// Shows a topic category as WORDS plus colour (never colour alone, for accessibility).
const LABELS = {
  strong: 'Strong',
  needs_improvement: 'Needs improvement',
  needs_support: 'Needs additional support',
  not_enough_data: 'Not enough data yet',
};

export default function CategoryBadge({ category }) {
  return <span className={`category category--${category}`}>{LABELS[category] || category}</span>;
}

export { LABELS as CATEGORY_LABELS };
