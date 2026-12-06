import { fireEvent, render, screen } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import i18n from '@/lib/i18n';
import ReportAiCard from './ReportAiCard';

const BASE = {
  date_from: '2026-11-07',
  date_to: '2026-12-06',
  previous_from: '2026-10-08',
  previous_to: '2026-11-06',
  scope: 'team',
  metrics: {
    done: 10,
    previous_done: 5,
    on_time: 8,
    late: 2,
    on_time_rate: 80,
    previous_on_time_rate: 60,
    avg_days_late: 2.5,
    overdue_now: 1,
    due_this_week: 0,
    blocked: 0,
  },
  signals: [
    { type: 'risk', key: 'reports.ai.signal.rate_down', params: { change: 12, rate: 48 } },
    { type: 'success', key: 'reports.ai.signal.throughput_up', params: { done: 10, previous: 5 } },
  ],
  summary: null,
  highlights: [],
  risks: [],
  recommendations: [],
  ai_powered: false,
  ai_enabled: true,
  ai_configured: false,
  generated_at: '2026-12-06T05:00:00Z',
};

function show(report, props = {}) {
  return render(
    <ReportAiCard
      report={report}
      days={30}
      onDaysChange={() => {}}
      onRefresh={() => {}}
      {...props}
    />
  );
}

beforeAll(() => i18n.changeLanguage('vi'));

describe('ReportAiCard', () => {
  it('shows the trend against the previous period', () => {
    show(BASE);
    expect(screen.getByText('80%')).toBeTruthy();
    expect(screen.getByText('Kỳ trước: 60%')).toBeTruthy();
    expect(screen.getByText('Kỳ trước: 5')).toBeTruthy();
    expect(screen.getByText('Trễ trung bình 2.5 ngày')).toBeTruthy();
    expect(
      screen.getByText(/2026-11-07 → 2026-12-06, so với 2026-10-08 → 2026-11-06/)
    ).toBeTruthy();
  });

  it('translates the rule signals and says why there is no AI text', () => {
    show(BASE);
    expect(screen.getByText('Tỷ lệ đúng hạn giảm 12 điểm, còn 48%.')).toBeTruthy();
    expect(screen.getByText('Số việc hoàn thành tăng: 10 (kỳ trước 5).')).toBeTruthy();
    expect(screen.getByText(/Máy chủ chưa có khoá AI/)).toBeTruthy();
    expect(screen.queryByText('Đề xuất')).toBeNull();
  });

  it('shows what the model wrote when AI answered', () => {
    show({
      ...BASE,
      ai_powered: true,
      ai_configured: true,
      summary: 'Nhóm làm tốt hơn kỳ trước.',
      highlights: ['Tỷ lệ đúng hạn tăng'],
      risks: ['An còn việc quá hạn'],
      recommendations: ['Chốt lại hạn chót với An'],
    });
    expect(screen.getByText('Nhóm làm tốt hơn kỳ trước.')).toBeTruthy();
    expect(screen.getByText('Chốt lại hạn chót với An')).toBeTruthy();
    expect(screen.getByText('Đề xuất')).toBeTruthy();
    expect(screen.queryByText(/chỉ hiện các tín hiệu/)).toBeNull();
  });

  it('says so when nothing changed much', () => {
    show({ ...BASE, signals: [] });
    expect(screen.getByText('Không có thay đổi đáng chú ý so với kỳ trước.')).toBeTruthy();
  });

  it('analyses again on request, not while it is already working', () => {
    const onRefresh = vi.fn();
    const { rerender } = show(BASE, { onRefresh });
    fireEvent.click(screen.getByRole('button', { name: /Phân tích lại/ }));
    expect(onRefresh).toHaveBeenCalledTimes(1);
    rerender(
      <ReportAiCard
        report={BASE}
        days={30}
        onDaysChange={() => {}}
        onRefresh={onRefresh}
        isRefreshing
      />
    );
    expect(screen.getByRole('button', { name: /Phân tích lại/ }).disabled).toBe(true);
  });

  it('waits for the first analysis', () => {
    show(undefined, { isLoading: true });
    expect(screen.getByText('Đang phân tích kỳ báo cáo…')).toBeTruthy();
  });
});
