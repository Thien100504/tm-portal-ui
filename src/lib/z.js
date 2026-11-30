import * as z from 'zod';

// zod for the forms, configured before any schema is built. zod v4 probes
// `new Function` to compile faster validators; the production
// Content-Security-Policy forbids eval, and the browser reports even the
// swallowed probe as a violation: validate without it. Importing zod through
// this module (not in main.jsx) keeps it out of the main chunk: only the pages
// with forms load it.
z.config({ jitless: true });

export { z };
