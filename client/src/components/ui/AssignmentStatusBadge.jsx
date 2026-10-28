// Status words + colour (never colour alone).
const MAP = {
  // student statuses
  submitted: ['Submitted', 'strong'],
  submitted_late: ['Submitted late', 'needs_improvement'],
  pending: ['Not submitted yet', 'not_enough_data'],
  missed: ['Missed', 'needs_support'],
  not_published: ['Not published', 'not_enough_data'],
  // assignment life cycle (teacher view)
  draft: ['Draft', 'not_enough_data'],
  published: ['Published', 'strong'],
  closed: ['Closed', 'needs_improvement'],
};

export default function AssignmentStatusBadge({ status }) {
  const [label, tone] = MAP[status] || [status, 'not_enough_data'];
  return <span className={`category category--${tone}`}>{label}</span>;
}
