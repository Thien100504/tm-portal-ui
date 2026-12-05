import { beforeAll, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import i18n from '@/lib/i18n';
import { Pagination } from './Pagination';

describe('Pagination', () => {
  beforeAll(() => i18n.changeLanguage('en'));

  it('shows the range and moves between pages', () => {
    const onPageChange = vi.fn();
    render(<Pagination page={1} pageSize={20} total={57} onPageChange={onPageChange} />);
    expect(screen.getByText('21–40 of 57')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Page 2' }).getAttribute('aria-current')).toBe(
      'page'
    );
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    expect(onPageChange).toHaveBeenLastCalledWith(2);
    fireEvent.click(screen.getByRole('button', { name: 'Page 1' }));
    expect(onPageChange).toHaveBeenLastCalledWith(0);
  });

  it('disables the ends and hides page buttons for a single page', () => {
    const { rerender } = render(
      <Pagination page={2} pageSize={20} total={57} onPageChange={() => {}} />
    );
    expect(screen.getByRole('button', { name: 'Next page' }).disabled).toBe(true);
    rerender(<Pagination page={0} pageSize={20} total={5} onPageChange={() => {}} />);
    expect(screen.getByText('1–5 of 5')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Next page' })).toBeNull();
  });

  it('renders nothing for an empty list', () => {
    const { container } = render(
      <Pagination page={0} pageSize={20} total={0} onPageChange={() => {}} />
    );
    expect(container.innerHTML).toBe('');
  });
});

describe('Pagination by cursor (sequential)', () => {
  beforeAll(() => i18n.changeLanguage('en'));

  it('shows the rows of this page and only previous / next', () => {
    const onPageChange = vi.fn();
    const { rerender } = render(
      <Pagination
        sequential
        page={1}
        pageSize={20}
        count={20}
        hasNext
        onPageChange={onPageChange}
      />
    );
    expect(screen.getByText('21–40')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Page 1' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    expect(onPageChange).toHaveBeenLastCalledWith(2);

    rerender(
      <Pagination
        sequential
        page={2}
        pageSize={20}
        total={47}
        count={7}
        hasNext={false}
        onPageChange={onPageChange}
      />
    );
    expect(screen.getByText('41–47 of 47')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Next page' }).disabled).toBe(true);
  });

  it('renders nothing when the first page is empty', () => {
    const { container } = render(
      <Pagination sequential page={0} pageSize={20} count={0} onPageChange={() => {}} />
    );
    expect(container.innerHTML).toBe('');
  });
});
