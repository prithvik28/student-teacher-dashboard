import { useState } from 'react';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Button from '../../components/ui/Button.jsx';
import Alert from '../../components/ui/Alert.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import ClassSubjectPicker from '../../components/ClassSubjectPicker.jsx';
import NewAssessmentForm from '../../components/marks/NewAssessmentForm.jsx';
import MarksSheet from '../../components/marks/MarksSheet.jsx';
import { useApi } from '../../hooks/useApi.js';
import { formatDate } from '../../utils/format.js';
import Score from '../../components/ui/Score.jsx';

// Three views on one page: list of assessments -> new assessment form -> marks sheet.
export default function EnterMarksPage() {
  const [pair, setPair] = useState(null);
  const [view, setView] = useState({ name: 'list' }); // { name: 'list' } | { name: 'new' } | { name: 'sheet', id }
  const listPath = pair ? `/assessments?classId=${pair.classId}&subjectId=${pair.subjectId}` : null;
  const list = useApi(listPath);

  function choosePair(next) {
    setPair(next);
    setView({ name: 'list' });
  }

  return (
    <>
      <PageHeader title="Enter marks" description="Create an assessment, then enter topic-wise marks for each student." />
      <Card>
        <ClassSubjectPicker value={pair} onChange={choosePair} />
      </Card>

      {pair && view.name === 'list' && (
        <Card title={`Assessments · ${pair.className} · ${pair.subjectName}`}>
          <div className="actions">
            <Button onClick={() => setView({ name: 'new' })}>+ New assessment</Button>
          </div>
          {list.loading && <p role="status">Loading…</p>}
          {list.error && <Alert tone="error">{list.error}</Alert>}
          {list.data && list.data.assessments.length === 0 && <EmptyState message="No assessments recorded yet." />}
          {list.data?.assessments.length > 0 && (
            <div className="table-scroll" tabIndex={0}>
              <table className="table">
                <thead>
                  <tr><th scope="col">Assessment</th><th scope="col">Date</th><th scope="col">Out of</th><th scope="col">Marks entered</th><th scope="col">Class average</th><th scope="col"><span className="visually-hidden">Actions</span></th></tr>
                </thead>
                <tbody>
                  {list.data.assessments.map((a) => (
                    <tr key={a.id}>
                      <td>{a.title}</td>
                      <td>{formatDate(a.date)}</td>
                      <td>{a.totalMax}</td>
                      <td>{a.resultsEntered} / {a.studentCount}</td>
                      <td><Score value={a.classAverage} /></td>
                      <td><Button variant="secondary" onClick={() => setView({ name: 'sheet', id: a.id })}>Open marks sheet</Button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {pair && view.name === 'new' && (
        <Card>
          <NewAssessmentForm pair={pair} onCancel={() => setView({ name: 'list' })} onCreated={(id) => { list.reload(); setView({ name: 'sheet', id }); }} />
        </Card>
      )}

      {pair && view.name === 'sheet' && (
        <Card>
          <MarksSheet assessmentId={view.id} onBack={() => { list.reload(); setView({ name: 'list' }); }} />
        </Card>
      )}
    </>
  );
}
