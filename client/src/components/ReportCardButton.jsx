// "Download report card (PDF)". A normal link: the browser sends the session cookie with it,
// and the server checks permissions before generating the PDF.
// studentId: omit for the signed-in student's own card.
export default function ReportCardButton({ studentId, label = 'Download report card (PDF)' }) {
  const href = studentId ? `/api/students/${studentId}/report-card.pdf` : '/api/students/me/report-card.pdf';
  return (
    <a className="btn btn--secondary btn--link" href={href} download>
      <span aria-hidden="true">⬇ </span>{label}
    </a>
  );
}
