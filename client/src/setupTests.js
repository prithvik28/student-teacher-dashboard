import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { cleanup, configure } from '@testing-library/react';

// Lazy-loaded chart pages can take a moment to load the first time in tests.
configure({ asyncUtilTimeout: 4000 });

// Remove whatever the previous test rendered, so tests never see each other's pages.
afterEach(() => cleanup());

// jsdom (the fake browser used in tests) has no ResizeObserver; charts need one.
if (!globalThis.ResizeObserver) {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}
