import { describe, it, expect } from 'vitest';
import { categorize, topicBreakdown, overall, trend } from '../src/services/analyticsService.js';

const cfg = { strongMin: 80, satisfactoryMin: 60, remedialBelow: 40, minAssessments: 2 };

describe('categorize', () => {
  it('uses the thresholds, with boundaries going to the higher category', () => {
    expect(categorize(80, 2, cfg)).toBe('strong');
    expect(categorize(79.9, 2, cfg)).toBe('satisfactory');
    expect(categorize(60, 2, cfg)).toBe('satisfactory');
    expect(categorize(59.9, 2, cfg)).toBe('needs_improvement');
    expect(categorize(40, 2, cfg)).toBe('needs_improvement');
    expect(categorize(39.9, 2, cfg)).toBe('remedial');
  });
  it('never labels from a single assessment', () => {
    expect(categorize(10, 1, cfg)).toBe('not_enough_data');
  });
});

const A = { _id: 'a', title: 'T1', date: '2026-08-01', totalMax: 25, topics: [{ topic: 'x', name: 'X', maxMarks: 20 }, { topic: 'y', name: 'Y', maxMarks: 5 }] };
const B = { _id: 'b', title: 'T2', date: '2026-09-01', totalMax: 10, topics: [{ topic: 'x', name: 'X', maxMarks: 10 }] };

describe('topicBreakdown', () => {
  it('sums marks before dividing (bigger topics weigh more)', () => {
    const results = [
      { assessment: 'a', absent: false, total: 15, topicScores: [{ topic: 'x', obtained: 10 }, { topic: 'y', obtained: 5 }] },
      { assessment: 'b', absent: false, total: 10, topicScores: [{ topic: 'x', obtained: 10 }] },
    ];
    const t = topicBreakdown([A, B], results, cfg);
    const x = t.find((r) => r.name === 'X');
    expect(x).toMatchObject({ obtained: 20, max: 30, percentage: 66.7, assessmentCount: 2, category: 'satisfactory' });
    expect(t.find((r) => r.name === 'Y').category).toBe('not_enough_data');
  });

  it('skips absences instead of counting them as zero', () => {
    const results = [
      { assessment: 'a', absent: true, total: 0, topicScores: [] },
      { assessment: 'b', absent: false, total: 9, topicScores: [{ topic: 'x', obtained: 9 }] },
    ];
    expect(topicBreakdown([A, B], results, cfg)).toEqual([expect.objectContaining({ name: 'X', percentage: 90, assessmentCount: 1 })]);
  });
});

describe('overall and trend', () => {
  const results = [
    { assessment: 'b', absent: false, total: 5, percentage: 50, topicScores: [] },
    { assessment: 'a', absent: true, total: 0, percentage: 0, topicScores: [] },
  ];
  it('overall ignores absences', () => {
    expect(overall([A, B], results)).toEqual({ percentage: 50, assessmentCount: 1 });
  });
  it('overall is null with no data', () => {
    expect(overall([A, B], [])).toEqual({ percentage: null, assessmentCount: 0 });
  });
  it('trend is oldest first and shows absences as null', () => {
    expect(trend([B, A], results).map((p) => [p.title, p.percentage])).toEqual([['T1', null], ['T2', 50]]);
  });
});
