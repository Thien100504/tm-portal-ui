import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

import SearchPalette from './SearchPalette';
import searchService from '@/services/searchService';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (k) => k }) }));
vi.mock('@/hooks/useActiveWorkspace', () => ({
  useActiveWorkspace: () => ({ activeWorkspace: { icon: NoIcon, id: 'ws1' } }),
}));
// no 250 ms wait in the test
vi.mock('@/hooks/useDebounce', () => ({ useDebounce: (v) => v }));
vi.mock('@/services/searchService', () => ({ default: { globalSearch: vi.fn() } }));
// the commands are set by each test; matching is the real one
const commands = vi.hoisted(() => ({ list: [] }));
vi.mock('@/hooks/useCommands', () => ({ useCommands: () => commands.list }));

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
const NoIcon = () => null;
const keyBar = () => screen.queryByText('search.keys.move');
const project = (name) => ({ projects: [{ id: name, name }], tasks: [], users: [] });

describe('SearchPalette', () => {
  beforeEach(() => {
    commands.list = [];
    // jsdom has no layout
    Element.prototype.scrollIntoView = () => {};
  });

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

  it('lists the suggested commands before anything is typed', () => {
    commands.list = [
      {
        icon: NoIcon,
        id: 'dashboard',
        title: 'Tổng quan',
        keywords: ['dashboard'],
        suggest: true,
        run: vi.fn(),
      },
      { icon: NoIcon, id: 'logout', title: 'Đăng xuất', keywords: ['logout'], run: vi.fn() },
    ];
    setup();
    expect(screen.getByText('search.groups.commands')).toBeTruthy();
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Tổng quan']);
    expect(keyBar().parentElement.className).toMatch(/sm:flex/);
  });

  it('finds a command typed without accents or by a keyword, and Enter runs it at once', () => {
    const openReports = vi.fn();
    commands.list = [
      {
        icon: NoIcon,
        id: 'reports',
        title: 'Báo cáo',
        keywords: ['reports', 'thong ke'],
        run: openReports,
      },
      { icon: NoIcon, id: 'profile', title: 'Hồ sơ cá nhân', keywords: ['profile'], run: vi.fn() },
    ];
    // the data search never answers: the command does not wait for it
    searchService.globalSearch.mockReturnValue(new Promise(() => {}));
    const input = setup();

    type(input, 'bao cao');
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Báo cáo']);
    type(input, 'thong ke');
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Báo cáo']);

    fireEvent.keyDown(input, { key: 'Enter' });
    expect(openReports).toHaveBeenCalledTimes(1);
  });
});
