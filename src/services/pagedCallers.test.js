import { describe, expect, it } from 'vitest';

// every source file, as text (tests excluded)
const sources = import.meta.glob(['../**/*.{js,jsx}', '!../**/*.test.{js,jsx}'], {
  query: '?raw',
  import: 'default',
  eager: true,
});

// These return a page ({ items, total }) or need arguments; passed by reference
// (queryFn: projectService.getProjects) they were called with react-query's
// context and their result used as an array: the Automation page crashed with
// "h.find is not a function".
const PAGED = [
  'projectService.getProjects',
  'projectService.getMembers',
  'workspaceService.getMembers',
  'notificationService.list',
];

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

describe('paged list services', () => {
  it('are always called, never passed by reference', () => {
    const found = [];
    for (const [file, text] of Object.entries(sources)) {
      for (const name of PAGED) {
        const ref = new RegExp(escape(name) + '\\b(?!\\s*\\()', 'g');
        for (const m of text.matchAll(ref)) {
          found.push(`${file}: ${text.slice(m.index, m.index + 60).split('\n')[0]}`);
        }
      }
    }
    expect(found).toEqual([]);
  });
});
