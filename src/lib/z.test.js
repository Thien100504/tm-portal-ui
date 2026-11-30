import { expect, it } from 'vitest';
import { z } from './z';

it('zod is configured without eval before any schema is built', () => {
  // the production Content-Security-Policy forbids eval; zod v4 would probe it
  expect(z.config().jitless).toBe(true);
  expect(z.object({ email: z.string().email() }).safeParse({ email: 'a@b.co' }).success).toBe(true);
});
