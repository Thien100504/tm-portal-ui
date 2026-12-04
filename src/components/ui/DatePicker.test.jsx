import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { useForm } from 'react-hook-form';
import DatePicker from './DatePicker';

function Form({ start, onSubmit }) {
  const { register, handleSubmit } = useForm({ defaultValues: { start_date: start } });
  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <DatePicker {...register('start_date')} />
      <button type="submit">save</button>
    </form>
  );
}

describe('DatePicker with react-hook-form register', () => {
  it('shows the saved date', () => {
    render(<Form start="2026-12-01" onSubmit={() => {}} />);
    expect(screen.getByText('01/12/2026')).toBeTruthy();
  });

  it('submits a picked date', async () => {
    let sent;
    render(<Form start="" onSubmit={(d) => (sent = d)} />);
    fireEvent.click(screen.getByText(/dd\/mm\/yyyy|mm\/dd\/yyyy/));
    fireEvent.click(screen.getAllByText('15')[0]);
    fireEvent.click(screen.getByText('save'));
    await new Promise((r) => setTimeout(r, 50));
    expect(sent.start_date).toMatch(/^\d{4}-\d{2}-15$/);
  });
});

describe('DatePicker with value / onChange', () => {
  it('reports the picked date as e.target.value', () => {
    let picked;
    render(<DatePicker value="2026-12-01" onChange={(e) => (picked = e.target.value)} />);
    expect(screen.getByText('01/12/2026')).toBeTruthy();
    fireEvent.click(screen.getByText('01/12/2026'));
    fireEvent.click(screen.getAllByText('15')[0]);
    expect(picked).toBe('2026-12-15');
  });
});
