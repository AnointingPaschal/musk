/**
 * UI/session slice — Zustand store for the small, fast-changing UI state
 * that does NOT belong in the big persisted context store
 * (`src/lib/store.tsx`):
 *
 * - `theme`        — 'dark' | 'light'. Mirrored with the context store's
 *                    `settings.theme` (see the sync effects in
 *                    `StoreProvider`): the context store still owns
 *                    persistence (localStorage `musk-state-v2`) and the
 *                    `document.documentElement` dark-class toggle, while
 *                    this slice is the cheap, re-render-free way for any
 *                    component to read or set the theme without
 *                    subscribing to the whole AppState. `setTheme` here is
 *                    picked up by the context store and persisted there.
 * - `sidebarCollapsed` — left-nav collapsed state. New state with no
 *                    context-store equivalent; persisted in localStorage
 *                    under `musk-sidebar-collapsed` by this slice itself.
 * - `toasts`       — the toast queue. The context store's `pushToast` /
 *                    `dismissToast` delegate to this slice, and
 *                    `StoreProvider` exposes `useUiStore(s => s.toasts)`
 *                    as the context API's `toasts`, so the existing
 *                    `useStore()` API (and Layout's `<Toasts>`) keep
 *                    working unchanged while toasts live in Zustand.
 * - `currentSessionId` — id of the current browser session (from
 *                    `state.sessions`, the entry with `current: true`).
 *                    Set on login/register and cleared on logout by the
 *                    context store; memory-only, never persisted.
 *
 * Rule of thumb: domain data (posts, users, messages, …) stays in the
 * context store; ephemeral UI/session state lives here.
 */

import { create } from 'zustand'
import { API_BASE_URL, __resetHealthCacheForTests, checkApiHealth } from './api'

/**
 * Live-API reachability for the Worker at VITE_API_URL:
 * - 'demo'    — no VITE_API_URL configured. Demo data is the honest
 *               default, not an outage, so nothing warns about it.
 * - 'unknown' — a Worker URL is configured but has not been probed yet
 *               (app start, before the first probe resolves).
 * - 'live'    — the last /health probe succeeded.
 * - 'offline' — a Worker URL is configured but /health failed, or a live
 *               query failed — pages fall back to demo data and say so.
 */
export type ApiStatus = 'unknown' | 'live' | 'offline' | 'demo'

export interface UiToast {
  id: string
  title: string
  body?: string
  kind: 'success' | 'error' | 'info'
}

type Theme = 'dark' | 'light'

const SIDEBAR_KEY = 'musk-sidebar-collapsed'
const TOAST_TTL_MS = 4200

function loadSidebarCollapsed(): boolean {
  try {
    return localStorage.getItem(SIDEBAR_KEY) === '1'
  } catch {
    return false
  }
}

function uid(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

interface UiState {
  theme: Theme
  setTheme: (t: Theme) => void
  toggleTheme: () => void
  sidebarCollapsed: boolean
  setSidebarCollapsed: (v: boolean) => void
  toggleSidebar: () => void
  toasts: UiToast[]
  pushToast: (t: Omit<UiToast, 'id'>) => string
  dismissToast: (id: string) => void
  currentSessionId: string | null
  setCurrentSessionId: (id: string | null) => void
  /** Live-API reachability (see ApiStatus above). */
  apiStatus: ApiStatus
  setApiStatus: (s: ApiStatus) => void
  /** Probe /health once and record the result. `force` skips the 60s
   * health cache (used by the Settings Retest button). The caller
   * (app start, Settings Retest) decides when to call it. */
  probeApiStatus: (force?: boolean) => Promise<ApiStatus>
}

export const useUiStore = create<UiState>()((set, get) => ({
  apiStatus: API_BASE_URL ? 'unknown' : 'demo',
  setApiStatus: (s) => {
    if (get().apiStatus !== s) set({ apiStatus: s })
  },
  probeApiStatus: async (force = false) => {
    if (!API_BASE_URL) {
      get().setApiStatus('demo')
      return 'demo'
    }
    if (force) __resetHealthCacheForTests()
    const live = await checkApiHealth()
    const next: ApiStatus = live ? 'live' : 'offline'
    get().setApiStatus(next)
    return next
  },

  theme: 'light',
  setTheme: (t) => {
    if (get().theme !== t) set({ theme: t })
  },
  toggleTheme: () => set((s) => ({ theme: s.theme === 'dark' ? 'light' : 'dark' })),

  sidebarCollapsed: loadSidebarCollapsed(),
  setSidebarCollapsed: (v) => {
    try {
      localStorage.setItem(SIDEBAR_KEY, v ? '1' : '0')
    } catch {
      /* storage unavailable — in-memory state still works */
    }
    set({ sidebarCollapsed: v })
  },
  toggleSidebar: () => get().setSidebarCollapsed(!get().sidebarCollapsed),

  toasts: [],
  pushToast: (t) => {
    const id = uid()
    set((s) => ({ toasts: [...s.toasts.slice(-3), { ...t, id }] }))
    window.setTimeout(() => get().dismissToast(id), TOAST_TTL_MS)
    return id
  },
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((x) => x.id !== id) })),

  currentSessionId: null,
  setCurrentSessionId: (id) => {
    if (get().currentSessionId !== id) set({ currentSessionId: id })
  },
}))

/** Convenience selector hooks — subscribe to one slice only. */
export const useUiTheme = () => useUiStore((s) => s.theme)
export const useSidebarCollapsed = () => useUiStore((s) => s.sidebarCollapsed)
export const useUiToasts = () => useUiStore((s) => s.toasts)
export const useCurrentSessionId = () => useUiStore((s) => s.currentSessionId)
export const useApiStatus = () => useUiStore((s) => s.apiStatus)
