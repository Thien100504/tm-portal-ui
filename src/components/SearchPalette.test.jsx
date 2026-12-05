import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

import SearchPalette from './SearchPalette';
import searchService from '@/services/searchService';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (k) => k }) }));
vi.mock('@/hooks/useActiveWorkspace', () => ({
  useActiveWorkspace: () => ({ activeWorkspace: { id: 'ws1' } }),
}));
// no 250 ms wait in the test
vi.mock('@/hooks/useDebounce', () => ({ useDebounce: (v) => v }));
vi.mock('@/services/searchService', () => ({ default: { globalSearch: vi.fn() } }));

function setup() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <SearchPalette open onClose={() => {}} />
      </MemoryRouter>
    </QueryClientProvider>
  );
  return screen.getByRole('combobox');
}

const type = (input, text) => fireEvent.change(input, { target: { value: text } });
const keyBar = () => screen.queryByText('search.keys.move');
const project = (name) => ({ projects: [{ id: name, name }], tasks: [], users: [] });

describe('SearchPalette', () => {
  it('shows "searching" on the first query and the keys only once there are results', async () => {
    let answer;
    searchService.globalSearch.mockReturnValue(new Promise((r) => (answer = r)));
    const input = setup();
    expect(keyBar().parentElement.className).not.toMatch(/sm:flex/);

    type(input, 'web');
    expect(await screen.findByText('search.searching')).toBeTruthy();

    answer(project('Web shop'));
    expect(await screen.findByRole('option')).toBeTruthy();
    expect(keyBar().parentElement.className).toMatch(/sm:flex/);
  });

  it('keeps the last results on screen while the next query loads', async () => {
    searchService.globalSearch.mockResolvedValueOnce(project('Web shop'));
    const input = setup();
    type(input, 'web');
    await screen.findByRole('option');

    searchService.globalSearch.mockReturnValue(new Promise(() => {}));
    type(input, 'webs');
    // still the previous result, not an empty box
    expect(screen.getAllByRole('option')).toHaveLength(1);
    expect(screen.queryByText('search.searching')).toBeNull();
  });
});
