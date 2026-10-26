import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';

// Remove whatever the previous test rendered, so tests never see each other's pages.
afterEach(() => cleanup());
