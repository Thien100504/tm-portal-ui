import { findMatch } from '@/lib/textMatch';

/** The commands that match what is typed (by title or keyword); the suggested ones when nothing is. */
export function matchCommands(commands, query, limit = 6) {
  const q = query.trim();
  const hits = q
    ? commands.filter((c) => findMatch(c.title, q) || c.keywords.some((k) => findMatch(k, q)))
    : commands.filter((c) => c.suggest);
  return hits.slice(0, limit);
}
