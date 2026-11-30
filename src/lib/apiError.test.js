import { beforeAll, describe, expect, it } from 'vitest';
import { getApiError, getApiErrorOrNull, getApiStatus } from './apiError';
import i18n from './i18n';

const withDetail = (detail, status = 400) => ({ response: { status, data: { detail } } });

beforeAll(() => i18n.changeLanguage('en'));

describe('getApiError', () => {
  it('translates an error key of the API', () => {
    expect(getApiError(withDetail('auth.inactive_user'))).toBe(
      'Your account has been deactivated.'
    );
  });

  it('follows the language of the app', async () => {
    await i18n.changeLanguage('vi');
    expect(getApiError(withDetail('auth.inactive_user'))).toBe(
      'Tài khoản của bạn đã bị vô hiệu hóa.'
    );
    await i18n.changeLanguage('en');
  });

  it('shows an unknown key as it is rather than a generic message', () => {
    expect(getApiError(withDetail('some.new_error'))).toBe('some.new_error');
  });

  it('joins validation errors and drops the "Value error," prefix', () => {
    const detail = [
      { msg: 'Value error, auth.inactive_user', type: 'value_error' },
      { msg: 'Field required', type: 'missing' },
      { type: 'too_short' },
    ];
    expect(getApiError(withDetail(detail, 422))).toBe(
      'Your account has been deactivated. · Field required · too_short'
    );
  });

  it('falls back when there is no detail', () => {
    expect(getApiError(new Error('Network Error'))).toBe('An error occurred.');
    expect(getApiError(undefined, 'Try again')).toBe('Try again');
    expect(getApiError(withDetail([]), 'Try again')).toBe('Try again');
    expect(getApiError(withDetail({ unexpected: true }), 'Try again')).toBe('Try again');
  });
});

describe('getApiErrorOrNull / getApiStatus', () => {
  it('return null without a response', () => {
    expect(getApiErrorOrNull(new Error('x'))).toBeNull();
    expect(getApiStatus(new Error('x'))).toBeNull();
  });

  it('read the detail and the status', () => {
    expect(getApiErrorOrNull(withDetail('some.key', 409))).toBe('some.key');
    expect(getApiStatus(withDetail('some.key', 409))).toBe(409);
  });
});
