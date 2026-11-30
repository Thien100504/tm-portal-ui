import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() },
}));

import { toast } from 'sonner';
import { extractConfirms, renderMarkers } from './chatMarkers';

// A stand-in for i18next's t: shows the key and its params
const t = vi.fn((key, params) => (params ? `${key}${JSON.stringify(params)}` : `<${key}>`));

beforeEach(() => {
  t.mockClear();
  Object.values(toast).forEach((fn) => fn.mockClear());
});

describe('extractConfirms', () => {
  it('takes confirmation cards out of the text', () => {
    const card = { token: 'tok1', kind: 'delete_tasks', titles: ['A'] };
    const { text, confirms } = extractConfirms(
      `Before.[confirm]${JSON.stringify(card)}[/confirm] After.`
    );
    expect(text).toBe('Before. After.');
    expect(confirms).toEqual([card]);
  });

  it('drops malformed cards and cards without a token instead of showing markup', () => {
    const { text, confirms } = extractConfirms(
      'a[confirm]{not json[/confirm]b[confirm]{"kind":"x"}[/confirm]c'
    );
    expect(text).toBe('abc');
    expect(confirms).toEqual([]);
  });

  it('leaves text without cards alone', () => {
    expect(extractConfirms('plain')).toEqual({ text: 'plain', confirms: [] });
  });
});

describe('renderMarkers', () => {
  it('shows a toast in the user language and removes the marker', () => {
    const out = renderMarkers(
      t,
      'Done.[toast:success]{"key":"chatbot.task_created","params":{"title":"A"}}[/toast]'
    );
    expect(out).toBe('Done.');
    expect(toast.success).toHaveBeenCalledWith('chatbot.task_created{"title":"A"}');
  });

  it('translates the reason of a failed action', () => {
    t.mockImplementation((key, params) =>
      key === 'sprint.error_already_active'
        ? 'a sprint is already active'
        : `${key}:${params?.reason}`
    );
    renderMarkers(
      t,
      '[toast:error]{"key":"chatbot.failed","params":{"reason_key":"sprint.error_already_active"}}[/toast]'
    );
    expect(toast.error).toHaveBeenCalledWith('chatbot.failed:a sprint is already active');
  });

  it('uses the generic reason when the reason key is unknown', () => {
    t.mockImplementation((key, params) => {
      if (key === 'chatbot.reason.unexpected') return 'unexpected';
      if (params?.defaultValue === '') return '';
      return `${key}:${params?.reason}`;
    });
    renderMarkers(
      t,
      '[toast:error]{"key":"chatbot.failed","params":{"reason_key":"nope.unknown"}}[/toast]'
    );
    expect(toast.error).toHaveBeenCalledWith('chatbot.failed:unexpected');
  });

  it('shows the plain text an older server sent', () => {
    renderMarkers(t, '[toast:info] Saved [/toast]');
    expect(toast.info).toHaveBeenCalledWith('Saved');
  });

  it('turns an error marker into a translated line', () => {
    t.mockImplementation((key) => `<${key}>`);
    expect(renderMarkers(t, 'Sorry.[error:chatbot.errors.rate_limited]')).toBe(
      'Sorry.\n\n<chatbot.errors.rate_limited>'
    );
  });
});
