import PDFDocument from 'pdfkit';
import { gradeScale, scoreBands } from '../config/analytics.js';

// Draws the report card PDF with pdfkit and returns it as a Buffer.
// Uses the built-in Helvetica font (no font files needed). Colours match the app's bands, and every
// coloured value also has a text label (Good / Average / Weak), so it still reads in black and white.
const COLORS = { good: '#1b7a3d', average: '#8a6100', weak: '#b42318', none: '#566170', text: '#1b2430', muted: '#566170', line: '#dfe3e8', brand: '#1d5fa8' };
const BAND_LABEL = { good: 'Good', average: 'Average', weak: 'Weak' };
const pct = (v) => (v === null || v === undefined ? '—' : `${v}%`);
const bandOf = (v) => (v === null || v === undefined ? null : v >= scoreBands.goodMin ? 'good' : v >= scoreBands.weakBelow ? 'average' : 'weak');

export function renderReportCard(data, { appName = 'Student–Teacher Dashboard' } = {}) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 48, info: { Title: `Report card – ${data.student.name}`, Author: appName, Subject: 'Demo report card (synthetic data)' } });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const left = doc.page.margins.left;
    const width = doc.page.width - left - doc.page.margins.right;

    // Header band
    doc.rect(0, 0, doc.page.width, 86).fill(COLORS.brand);
    doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(20).text(appName, left, 24, { width });
    doc.font('Helvetica').fontSize(11).text('Progress report card · SDG 4 – Quality Education', left, 52, { width });

    // Demo notice
    doc.roundedRect(left, 100, width, 26, 4).fill('#fff6e0');
    doc.fillColor('#7a5600').font('Helvetica-Bold').fontSize(10).text('Demo data – not an official document. All names and marks are synthetic.', left + 10, 108, { width: width - 20 });

    // Student details (two columns)
    let y = 142;
    const detail = (label, value, x, w) => {
      doc.fillColor(COLORS.muted).font('Helvetica').fontSize(9).text(label.toUpperCase(), x, y, { width: w });
      doc.fillColor(COLORS.text).font('Helvetica-Bold').fontSize(12).text(String(value), x, y + 12, { width: w });
    };
    const half = width / 2;
    detail('Student', data.student.name, left, half);
    detail('Roll number', data.student.rollNumber, left + half, half);
    y += 38;
    detail('Section', data.section, left, half);
    detail('Academic year', data.academicYear, left + half, half);
    y += 44;
    if (data.scopeNote) {
      doc.fillColor(COLORS.muted).font('Helvetica-Oblique').fontSize(9).text(data.scopeNote, left, y, { width });
      y += 18;
    }

    // Subjects table
    const cols = [
      { key: 'subject', title: 'Subject', w: 0.23 },
      { key: 'average', title: 'Average', w: 0.165 },
      { key: 'grade', title: 'Grade', w: 0.08 },
      { key: 'attendance', title: 'Attendance', w: 0.165 },
      { key: 'remark', title: 'Remarks', w: 0.36 },
    ].map((c) => ({ ...c, w: c.w * width }));
    const drawRow = (cells, opts = {}) => {
      const heights = cols.map((c, i) => doc.font(opts.bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(9.5).heightOfString(cells[i].text, { width: c.w - 10 }));
      const h = Math.max(...heights) + 10;
      if (opts.fill) doc.rect(left, y, width, h).fill(opts.fill);
      let x = left;
      cols.forEach((c, i) => {
        doc.fillColor(cells[i].color || COLORS.text).font(cells[i].bold || opts.bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(9.5).text(cells[i].text, x + 5, y + 5, { width: c.w - 10 });
        x += c.w;
      });
      y += h;
      doc.moveTo(left, y).lineTo(left + width, y).lineWidth(0.5).strokeColor(COLORS.line).stroke();
    };
    const banded = (v) => {
      const b = bandOf(v);
      return { text: b ? `${pct(v)} (${BAND_LABEL[b]})` : pct(v), color: COLORS[b || 'none'], bold: true };
    };

    doc.fillColor(COLORS.text).font('Helvetica-Bold').fontSize(13).text('Subjects', left, y);
    y += 20;
    drawRow(cols.map((c) => ({ text: c.title, color: COLORS.muted })), { bold: true, fill: '#f0f2f5' });
    if (data.rows.length === 0) drawRow([{ text: 'No subjects to show.' }, { text: '' }, { text: '' }, { text: '' }, { text: '' }]);
    for (const r of data.rows) {
      drawRow([{ text: `${r.subjectName} (${r.subjectCode})` }, banded(r.average), { text: r.grade, bold: true }, banded(r.attendance), { text: r.remark, color: COLORS.muted }]);
    }
    drawRow([{ text: 'Overall', bold: true }, banded(data.overallAverage), { text: data.overallGrade, bold: true }, banded(data.attendanceOverall), { text: 'Overall average = mean of the subject averages above.', color: COLORS.muted }], { fill: '#e8f0fa' });

    // Weak topics
    y += 16;
    doc.fillColor(COLORS.text).font('Helvetica-Bold').fontSize(13).text('Topics to work on', left, y);
    y += 20;
    if (data.weakTopics.length === 0) {
      doc.fillColor(COLORS.muted).font('Helvetica').fontSize(10).text(`No topics below ${scoreBands.goodMin}% – well done.`, left, y, { width });
      y += 16;
    } else {
      for (const t of data.weakTopics) {
        const b = bandOf(t.percentage);
        doc.fillColor(COLORS.text).font('Helvetica').fontSize(10).text(`•  ${t.subjectName}: ${t.name} – `, left, y, { continued: true, width });
        doc.fillColor(COLORS[b]).font('Helvetica-Bold').text(`${t.percentage}% (${BAND_LABEL[b]})`);
        y += 15;
      }
    }

    // Grade scale + legend
    y += 14;
    doc.fillColor(COLORS.text).font('Helvetica-Bold').fontSize(11).text('Grade scale', left, y);
    y += 15;
    const scale = gradeScale.map((g, i) => (i === 0 ? `${g.grade} ≥ ${g.min}%` : `${g.grade} ${g.min}–${gradeScale[i - 1].min - 0.1}%`)).join('   ·   ');
    doc.fillColor(COLORS.muted).font('Helvetica').fontSize(9).text(scale.replace('≥', '>='), left, y, { width });
    y += 14;
    doc.text(`Colour bands: Good >= ${scoreBands.goodMin}%, Average ${scoreBands.weakBelow}–${scoreBands.goodMin - 0.1}%, Weak < ${scoreBands.weakBelow}%. Attendance counts late arrivals as attended.`, left, y, { width });

    // Footer
    const generated = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' }).format(data.generatedAt);
    doc.fillColor(COLORS.muted).font('Helvetica').fontSize(8.5)
      .text(`Generated on ${generated} IST by ${appName}. Demo data – not an official document.`, left, doc.page.height - doc.page.margins.bottom - 12, { width, align: 'center', lineBreak: false });

    doc.end();
  });
}
