import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { SegmentedControl } from './SegmentedControl';

const options = [
  { value: 'active', label: 'Active', count: 4 },
  { value: 'archived', label: 'Archived', count: 0 },
  { value: 'trash', label: 'Trash' },
];

describe('SegmentedControl', () => {
  it('is a radio group with the chosen option checked and counts shown', () => {
    render(
      <SegmentedControl label="Projects" value="active" onChange={() => {}} options={options} />
    );
    expect(screen.getByRole('radiogroup', { name: 'Projects' })).toBeTruthy();
    const active = screen.getByRole('radio', { name: /Active/ });
    expect(active.getAttribute('aria-checked')).toBe('true');
    expect(active.textContent).toContain('4');
    // no "0" badge
    expect(screen.getByRole('radio', { name: 'Archived' }).textContent).toBe('Archived');
  });

  it('changes on click and with the arrow keys (wrapping)', () => {
    const onChange = vi.fn();
    render(<SegmentedControl label="P" value="active" onChange={onChange} options={options} />);
    fireEvent.click(screen.getByRole('radio', { name: 'Trash' }));
    expect(onChange).toHaveBeenLastCalledWith('trash');
    fireEvent.keyDown(screen.getByRole('radio', { name: /Active/ }), { key: 'ArrowLeft' });
    expect(onChange).toHaveBeenLastCalledWith('trash');
    fireEvent.keyDown(screen.getByRole('radio', { name: /Active/ }), { key: 'ArrowRight' });
    expect(onChange).toHaveBeenLastCalledWith('archived');
  });
});
