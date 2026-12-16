import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach } from 'vitest';

const createMemoryStorage = (): Storage => {
  const store = new Map<string, string>();

  return {
    get length() {
      return store.size;
    },
    clear: () => {
      store.clear();
    },
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => {
      store.set(key, String(value));
    },
    removeItem: (key) => {
      store.delete(key);
    },
    key: (index) => [...store.keys()][index] ?? null,
  };
};

/** jsdom + Node 26: keep a usable Storage API after global stubs. */
const ensureLocalStorage = () => {
  const storage = globalThis.localStorage;
  if (
    storage &&
    typeof storage.clear === 'function' &&
    typeof storage.getItem === 'function' &&
    typeof storage.setItem === 'function'
  ) {
    return;
  }

  const memory = createMemoryStorage();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    enumerable: true,
    value: memory,
  });
  Object.defineProperty(window, 'localStorage', {
    configurable: true,
    enumerable: true,
    value: memory,
  });
};

beforeEach(() => {
  ensureLocalStorage();
});

afterEach(() => {
  cleanup();
});
