import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';

// Each test starts with an empty page and storage (Testing Library only
// cleans up by itself when Vitest globals are on)
afterEach(() => {
  cleanup();
  localStorage.clear();
});
