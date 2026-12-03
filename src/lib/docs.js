/**
 * The user guide (tm-docs) is served by the web container at /docs/ — the
 * same origin as the app. Vietnamese is its root locale, English is /en/.
 */
export function docsUrl(page = '', language = 'vi') {
  const prefix = String(language).startsWith('en') ? 'en/' : '';
  return `/docs/${prefix}${page}`;
}
