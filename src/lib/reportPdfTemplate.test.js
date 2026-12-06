import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import i18n from '@/lib/i18n';
import { exportReportPDF } from './reportPdfTemplate';

const STATS = {
  my_tasks: { todo: 1, in_progress: 2, review: 0, done_this_week: 0 },
  overdue_count: 1,
  my_projects_count: 1,
  upcoming_tasks: [],
  my_projects: [],
  is_pm: false,
  team_workload: [],
  blocked_tasks: [],
};
const AI = {
  date_from: '2026-11-07',
  date_to: '2026-12-06',
  previous_from: '2026-10-08',
  previous_to: '2026-11-06',
  signals: [{ type: 'risk', key: 'reports.ai.signal.rate_down', params: { change: 60, rate: 40 } }],
  summary: 'Kỳ này <b>trễ</b> nhiều hơn.',
  highlights: ['Làm xong nhiều việc hơn'],
  risks: ['Trễ trung bình 4 ngày'],
  recommendations: ['Chốt lại hạn chót'],
  ai_powered: true,
};

// The HTML handed to the off-screen iframe; the export stops there (no canvas in jsdom)
async function reportHtml(aiReport) {
  let html = '';
  const descriptor = Object.getOwnPropertyDescriptor(HTMLIFrameElement.prototype, 'srcdoc');
  Object.defineProperty(HTMLIFrameElement.prototype, 'srcdoc', {
    configurable: true,
    set(value) {
      html = value;
      throw new Error('stop');
    },
  });
  try {
    await exportReportPDF({ stats: STATS, onTime: null, aiReport, t: i18n.t, lang: 'vi' }).catch(
      () => {}
    );
  } finally {
    if (descriptor) Object.defineProperty(HTMLIFrameElement.prototype, 'srcdoc', descriptor);
    else delete HTMLIFrameElement.prototype.srcdoc;
  }
  return html;
}

beforeAll(() => i18n.changeLanguage('vi'));
afterEach(() => document.querySelectorAll('iframe').forEach((f) => f.remove()));

describe('the PDF report', () => {
  it('has the AI analysis, its signals translated and the text escaped', async () => {
    const html = await reportHtml(AI);
    expect(html).toContain('Phân tích AI');
    expect(html).toContain('Tỷ lệ đúng hạn giảm 60 điểm, còn 40%.');
    expect(html).toContain('Chốt lại hạn chót');
    expect(html).toContain('Kỳ này &lt;b&gt;trễ&lt;/b&gt; nhiều hơn.');
    expect(html).not.toContain('<b>trễ</b>');
  });

  it('keeps the rule signals alone when the AI did not write anything', async () => {
    const html = await reportHtml({ ...AI, ai_powered: false, summary: null });
    expect(html).toContain('Tỷ lệ đúng hạn giảm 60 điểm');
    expect(html).not.toContain('Đề xuất');
  });

  it('has no AI section without an analysis', async () => {
    expect(await reportHtml(undefined)).not.toContain('Phân tích AI');
  });
});
