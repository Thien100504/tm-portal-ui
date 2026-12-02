/**
 * The same matching rule as the API's search (app/core/text_search.py):
 * case is ignored, and accents are ignored when the query has none, so
 * "nguyen" matches "Nguyễn" while "thánh" does not match "Thanh".
 */

/** 'Nguyễn Đức' -> 'Nguyen Duc' (đ/Đ are letters of their own, not d+accent). */
export function stripAccents(text) {
  return text
    .normalize('NFD')
    .replace(/\p{Mn}/gu, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

/**
 * Where `query` occurs in `text`, as [start, end) indexes into `text`, or null.
 */
export function findMatch(text, query) {
  if (!text || !query) return null;
  const q = query.toLocaleLowerCase();
  const fold = stripAccents(q) === q;
  // compare character by character, remembering where each one came from,
  // so the indexes stay right when a character folds to a different length
  let folded = '';
  const from = [];
  let i = 0;
  for (const ch of text) {
    let c = ch.toLocaleLowerCase();
    if (fold) c = stripAccents(c);
    for (let k = 0; k < c.length; k += 1) from.push([i, i + ch.length]);
    folded += c;
    i += ch.length;
  }
  const at = folded.indexOf(q);
  if (at < 0) return null;
  return [from[at][0], from[at + q.length - 1][1]];
}
