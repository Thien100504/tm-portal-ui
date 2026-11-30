import { config } from 'zod';

// zod v4 probes `new Function` to compile faster validators. The production
// Content-Security-Policy forbids eval, and the browser reports even the
// swallowed probe as a violation: validate without it.
config({ jitless: true });
