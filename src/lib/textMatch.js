/**
 * The same matching rule as the API's search (app/core/text_search.py):
 * case is ignored, and only the accents the user typed count: "nguyen"
 * matches "Nguyễn", "nguyễn van" matches "Nguyễn Văn", while "thánh" does
 * not match "Thanh". Both sides are compared in NFC.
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
  const q = query.normalize('NFC').toLocaleLowerCase();
  const plain = stripAccents(q);
  // words typed with accents must be there with those accents
  const accented = q.split(/\s+/).filter((w) => w && stripAccents(w) !== w);
  // compare without accents character by character, remembering where each
  // one came from, so the indexes stay right when a character folds to a
  // different length
  let folded = '';
  const from = [];
  let i = 0;
  for (const ch of text) {
    const c = stripAccents(ch.toLocaleLowerCase());
    for (let k = 0; k < c.length; k += 1) from.push([i, i + ch.length]);
    folded += c;
    i += ch.length;
  }
  for (let at = folded.indexOf(plain); at >= 0; at = folded.indexOf(plain, at + 1)) {
    const range = [from[at][0], from[at + plain.length - 1][1]];
    const found = text
      .slice(...range)
      .normalize('NFC')
      .toLocaleLowerCase();
    if (accented.every((w) => found.includes(w))) return range;
  }
  return null;
}
