import { describe, expect, it } from 'vitest';
import vi from './vi/translation.json';
import en from './en/translation.json';

// every source file, as text (tests excluded)
const sources = import.meta.glob(['../**/*.{js,jsx}', '!../**/*.test.{js,jsx}'], {
  query: '?raw',
  import: 'default',
  eager: true,
});

function has(dict, key) {
  let cur = dict;
  for (const part of key.split('.')) {
    if (cur === null || typeof cur !== 'object') return false;
    if (part in cur) {
      cur = cur[part];
      continue;
    }
    // plural forms: key_one / key_other
    return Object.keys(cur).some((k) => k.startsWith(`${part}_`));
  }
  return true;
}

describe('translations', () => {
  it('every t("a.b") used in the code exists in vi and en', () => {
    expect(Object.keys(sources).length).toBeGreaterThan(100);
    const missing = [];
    // t('key') or t('key', {...}) without a defaultValue; keys ending in "."
    // are built at run time (t(`workspace.type.${x}`)) and skipped
    const call =
      /\bt\(\s*['"]([A-Za-z0-9_]+(?:\.[A-Za-z0-9_]+)+)['"]\s*(,\s*\{[^)]*defaultValue)?/g;
    for (const [file, text] of Object.entries(sources)) {
      for (const m of text.matchAll(call)) {
        if (m[2]) continue;
        for (const [lang, dict] of [
          ['vi', vi],
          ['en', en],
        ]) {
          if (!has(dict, m[1])) missing.push(`${lang}: ${m[1]} (${file})`);
        }
      }
    }
    expect(missing).toEqual([]);
  });
});
