import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'
import { webcrypto } from 'node:crypto'

// Unmount the rendered tree after every test so queries in one test never
// see another test's DOM.
afterEach(() => cleanup())

// jsdom's window.crypto has no subtle crypto; the store's SHA-256 demo
// hashing (crypto.subtle.digest) needs Node's WebCrypto instead.
if (!globalThis.crypto || !globalThis.crypto.subtle) {
  Object.defineProperty(globalThis, 'crypto', { value: webcrypto, configurable: true })
}
