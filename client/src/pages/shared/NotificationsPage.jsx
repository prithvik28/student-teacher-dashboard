import { useState } from 'react';
import { Link } from 'react-router';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import Icon from '../../components/ui/Icon.jsx';
import { useApi } from '../../hooks/useApi.js';
import { apiRequest } from '../../api/client.js';
import { formatDateTime } from '../../utils/format.js';
import { refreshNotificationCount } from '../../layouts/AppShell.jsx';

const TYPES = {
  assignment: ['New assignment', 'clipboard', 'tone-lav'],
  deadline: ['Deadline', 'clock', 'tone-peach'],
  marks: ['Marks update', 'chart', 'tone-sky'],
  feedback: ['Teacher feedback', 'check', 'tone-mint'],
  announcement: ['Announcement', 'megaphone', 'tone-lav'],
  remedial: ['Remedial practice', 'lifebuoy', 'tone-peach'],
  system: ['System', 'bell', 'tone-sky'],
};

// The notification centre: newest first, filter unread, mark one or all as read.
export default function NotificationsPage() {
  const [onlyUnread, setOnlyUnread] = useState(false);
  const [page, setPage] = useState(1);
  const { data, error, loading, reload } = useApi(`/notifications?page=${page}&limit=20${onlyUnread ? '&unread=true' : ''}`);
  const [actionError, setActionError] = useState('');

  async function act(path) {
    setActionError('');
    try {
      await apiRequest(path, { method: 'POST', body: {} });
      reload();
      refreshNotificationCount();
    } catch (err) {
      setActionError(err.message);
    }
  }

  return (
    <>
      <PageHeader eyebrow="Notification centre" title="Notifications" description="New work, deadlines, marks, feedback and announcements in one place."
        actions={data?.unreadCount > 0 && <Button variant="secondary" onClick={() => act('/notifications/read-all')}><Icon name="check" /> Mark all as read</Button>} />
      <div className="filters">
        <label className="checkbox"><input type="checkbox" checked={onlyUnread} onChange={(e) => { setOnlyUnread(e.target.checked); setPage(1); }} /> Show unread only</label>
        {data && <span className="muted small">{data.unreadCount} unread</span>}
      </div>
      {actionError && <Alert tone="error">{actionError}</Alert>}
      <Card>
        {loading && !data && <p role="status">Loading…</p>}
        {error && <Alert tone="error">{error}</Alert>}
        {data && data.items.length === 0 && <EmptyState message={onlyUnread ? 'No unread notifications.' : 'No notifications yet.'} hint="You will be told about new assignments, deadlines, marks and announcements here." />}
        {data?.items.length > 0 && (
          <ul className="item-list">
            {data.items.map((n) => {
              const [label, icon, tone] = TYPES[n.type] || TYPES.system;
              return (
                <li key={n.id} className={n.read ? '' : 'is-unread'}>
                  <span className={`item-list__icon chip ${tone}`}><Icon name={icon} /></span>
                  <span className="item-list__body">
                    <p className="item-list__title">{n.link ? <Link to={n.link} onClick={() => !n.read && act(`/notifications/${n.id}/read`)}>{n.title}</Link> : n.title}</p>
                    {n.body && <p className="item-list__meta">{n.body}</p>}
                    <p className="item-list__meta">{label} · {formatDateTime(n.createdAt)}{n.read ? '' : ' · Unread'}</p>
                  </span>
                  {!n.read && <button type="button" className="btn btn--ghost btn--small" onClick={() => act(`/notifications/${n.id}/read`)}>Mark read</button>}
                </li>
              );
            })}
          </ul>
        )}
        {data && data.pages > 1 && (
          <div className="actions" style={{ justifyContent: 'center', marginTop: '1rem' }}>
            <button type="button" className="btn btn--secondary btn--small" disabled={page <= 1} onClick={() => setPage(page - 1)}>Newer</button>
            <span className="muted small">Page {page} of {data.pages}</span>
            <button type="button" className="btn btn--secondary btn--small" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>Older</button>
          </div>
        )}
      </Card>
    </>
  );
}
