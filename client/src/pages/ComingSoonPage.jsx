import PageHeader from '../components/ui/PageHeader.jsx';
import Card from '../components/ui/Card.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';

// Used for pages whose features come in a later milestone, so nothing pretends to work.
export default function ComingSoonPage({ title, description, milestone }) {
  return (
    <>
      <PageHeader title={title} description={description} />
      <Card>
        <EmptyState message="This page is not built yet." hint={`Planned for Milestone ${milestone}.`} />
      </Card>
    </>
  );
}
