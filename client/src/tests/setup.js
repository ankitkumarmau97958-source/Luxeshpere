import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';

// Node 25 ships its own (file-backed) global localStorage that shadows jsdom's and
// throws without --localstorage-file. Provide a plain in-memory Storage for tests.
class MemoryStorage {
  constructor() { this.m = new Map(); }
  get length() { return this.m.size; }
  key(i) { return [...this.m.keys()][i] ?? null; }
  getItem(k) { return this.m.has(String(k)) ? this.m.get(String(k)) : null; }
  setItem(k, v) { this.m.set(String(k), String(v)); }
  removeItem(k) { this.m.delete(String(k)); }
  clear() { this.m.clear(); }
}
for (const name of ['localStorage', 'sessionStorage']) {
  Object.defineProperty(globalThis, name, { value: new MemoryStorage(), configurable: true, writable: true });
  if (typeof window !== 'undefined') Object.defineProperty(window, name, { value: globalThis[name], configurable: true, writable: true });
}

afterEach(() => {
  cleanup();
  localStorage.clear();
});
