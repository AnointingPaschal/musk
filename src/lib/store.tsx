import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { AccountList, AppState, Article, BookmarkCollection, Bot, BroadcastChannel, DevApp, FollowRequest, Invoice, MediaFile, Message, MuskEvent, MuskNotification, Post, SupportTicket, User, Webhook } from './types'
import { buildSeed } from './seed'
import { DEMO_CREDENTIALS, sha256Hex, uid, nowIso } from './utils'
import { setSessionToken } from './api'
import { useUiStore } from './uiStore'

export interface Toast { id: string; title: string; body?: string; kind: 'success' | 'error' | 'info' }

interface RegisteredCred { salt: string; hash: string }
// Registered demo accounts live in memory only — never persisted to localStorage.
const registeredCreds = new Map<string, RegisteredCred>()
// Password-reset codes live in memory only.
const resetCodes = new Map<string, string>()
const verifyCodes = new Map<string, string>()

const STORAGE_KEY = 'musk-state-v2'

// Monthly AI credit allowance per plan. Free has no AI credits; Pro and
// Business get a monthly allowance. Used credits live in state.aiCreditsUsed.
export const PLAN_AI_CREDITS: Record<string, number> = { 'plan-free': 0, 'plan-pro': 100, 'plan-business': 500 }

// Old persisted state lacks the fields added later. Merge the seed defaults
// for any missing array/object field so an old localStorage copy never
// crashes the app — stored data always wins where it exists.
// Old accent values ('violet' | 'cyan' | 'rose') were removed from the
// design system in favour of the navy/royal/slate set — see the Badge
// tone rename ('violet' -> 'royal', 'cyan' -> 'lightblue'). Any stored
// state still carrying an old accent value falls through to 'navy'
// below instead of being migrated through a lookup table.

function mergeWithSeed(parsed: Partial<AppState>): AppState {
  const seed = buildSeed()
  const merged = { ...seed, ...parsed } as AppState
  ;(Object.keys(seed) as (keyof AppState)[]).forEach((key) => {
    const seedVal = seed[key] as unknown
    const parsedVal = (parsed as Record<string, unknown>)[key]
    if (Array.isArray(seedVal) && !Array.isArray(parsedVal)) (merged as unknown as Record<string, unknown>)[key] = seedVal
    if (seedVal && typeof seedVal === 'object' && !Array.isArray(seedVal) && (parsedVal === undefined || parsedVal === null)) (merged as unknown as Record<string, unknown>)[key] = seedVal
  })
  // Nested objects merge, so one missing nested key never wipes the rest.
  merged.settings = { ...seed.settings, ...(parsed.settings ?? {}), notifications: { ...seed.settings.notifications, ...(parsed.settings?.notifications ?? {}) } }
  merged.featureFlags = { ...seed.featureFlags, ...(parsed.featureFlags ?? {}) }
  merged.quietHours = { ...seed.quietHours, ...(parsed.quietHours ?? {}) }
  merged.ai = { ...seed.ai, ...(parsed.ai ?? {}) }
  // Only the current accent values are valid; anything else (including
  // the removed 'violet' | 'cyan' | 'rose' values) falls back to 'navy'.
  const accent = (parsed.settings as { accent?: string } | undefined)?.accent
  merged.settings.accent = accent === 'navy' || accent === 'royal' || accent === 'slate' ? accent : 'navy'
  if (merged.settings.theme !== 'dark' && merged.settings.theme !== 'light') merged.settings.theme = seed.settings.theme
  // Old users lack the new privacy fields — fill them from the seed defaults.
  const defaultPrivacy = seed.users[0]?.privacy
  if (defaultPrivacy) merged.users = merged.users.map((u) => ({ ...u, onboardingComplete: u.onboardingComplete ?? true, interests: u.interests ?? [], privacy: { ...defaultPrivacy, ...(u.privacy ?? {}) } }))
  // Old plans lack entitlements — fill them from the seed plan with the same id.
  merged.plans = merged.plans.map((p) => ({ ...p, entitlements: p.entitlements ?? seed.plans.find((sp) => sp.id === p.id)?.entitlements ?? [] }))
  if (typeof merged.aiCreditsUsed !== 'number') merged.aiCreditsUsed = seed.aiCreditsUsed
  // Old communities / businesses lack the new fields — fill the required ones.
  merged.communities = merged.communities.map((c) => ({ ...c, isPrivate: c.isPrivate ?? false, rules: c.rules ?? [], joinQuestions: c.joinQuestions ?? [], bannedIds: c.bannedIds ?? [], mutedIds: c.mutedIds ?? [] }))
  merged.businesses = merged.businesses.map((b) => ({ ...b, catalogue: b.catalogue ?? [], labels: b.labels ?? [] }))
  return merged
}

function loadState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as AppState
      if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.posts)) return mergeWithSeed(parsed)
    }
  } catch {
    /* corrupted storage — fall through to seed */
  }
  return buildSeed()
}

export interface StoreApi {
  state: AppState
  me: User | null
  toasts: Toast[]
  pushToast: (t: Omit<Toast, 'id'>) => void
  dismissToast: (id: string) => void
  // auth (demo mode: salted SHA-256 hashes, in-memory session)
  login: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>
  register: (displayName: string, username: string, email: string, password: string) => Promise<{ ok: boolean; error?: string; verifyCode?: string }>
  logout: () => void
  requestPasswordReset: (email: string) => string | null
  resetPassword: (email: string, code: string, next: string) => Promise<{ ok: boolean; error?: string }>
  verifyEmail: (email: string, code: string) => boolean
  changePassword: (current: string, next: string) => Promise<{ ok: boolean; error?: string }>
  // AI key — memory only, never persisted
  aiKey: string
  setAiKey: (k: string) => void
  // profile / social
  updateProfile: (patch: Partial<User>) => void
  completeOnboarding: (patch: Partial<User>) => void
  follow: (userId: string) => void
  unfollow: (userId: string) => void
  blockUser: (userId: string) => void
  unblockUser: (userId: string) => void
  requestVerification: (kind: 'user' | 'business', businessId?: string) => void
  // chat
  sendMessage: (conversationId: string, text: string, opts?: Partial<Pick<Message, 'kind' | 'attachmentUrl' | 'attachmentName' | 'voiceDurationSec' | 'replyToId'>>) => Message
  editMessage: (id: string, text: string) => void
  deleteMessage: (id: string) => void
  reactMessage: (id: string, emoji: string) => void
  forwardMessage: (messageId: string, conversationId: string) => void
  createGroup: (name: string, memberIds: string[]) => string
  createDm: (userId: string) => string
  toggleMute: (id: string) => void
  toggleArchive: (id: string) => void
  markConversationRead: (id: string) => void
  // feed
  createPost: (text: string, opts?: { imageUrl?: string; communityId?: string; channelId?: string; poll?: Post['poll'] }) => void
  toggleLike: (postId: string) => void
  reactPost: (postId: string, emoji: string) => void
  addComment: (postId: string, text: string) => void
  toggleRepost: (postId: string) => void
  toggleSave: (postId: string) => void
  votePoll: (postId: string, optionId: string) => void
  reportPost: (postId: string, reason: string) => void
  // communities
  createCommunity: (name: string, description: string, category: string) => string
  joinCommunity: (id: string) => void
  leaveCommunity: (id: string) => void
  createChannel: (communityId: string, name: string, type: 'text' | 'announcement') => void
  removeMember: (communityId: string, userId: string) => void
  // live
  createRoom: (title: string, kind: 'audio' | 'video', topic: string, scheduledAt?: string) => string
  joinRoom: (id: string) => void
  leaveRoom: (id: string) => void
  toggleRaiseHand: (id: string) => void
  sendRoomChat: (id: string, text: string) => void
  // moments
  createMoment: (text: string, imageUrl: string | undefined, audience: 'everyone' | 'followers' | 'close') => void
  deleteMoment: (id: string) => void
  // workspace
  createTeam: (name: string, description: string) => string
  createProject: (teamId: string, name: string, description: string) => string
  addTask: (projectId: string, title: string, assigneeId?: string) => void
  moveTask: (projectId: string, taskId: string, status: 'todo' | 'doing' | 'done') => void
  deleteTask: (projectId: string, taskId: string) => void
  addFile: (teamId: string, name: string, size: string, type: string) => void
  updateProjectNotes: (projectId: string, notes: string) => void
  // business
  createBusiness: (name: string, category: string, description: string) => string
  updateBusiness: (id: string, patch: Partial<{ name: string; category: string; description: string }>) => void
  addBusinessAnnouncement: (id: string, title: string, body: string) => void
  addBusinessTeamMember: (id: string, userId: string) => void
  // notifications
  notify: (n: Omit<MuskNotification, 'id' | 'userId' | 'read' | 'createdAt'>, userId?: string) => void
  markAllNotificationsRead: () => void
  markNotificationRead: (id: string) => void
  setNotifPref: (key: keyof AppState['settings']['notifications'], value: boolean) => void
  // calls
  addCall: (peerId: string, kind: 'audio' | 'video', direction: 'in' | 'out', durationSec: number, missed: boolean) => void
  // settings / account
  setTheme: (t: 'dark' | 'light') => void
  setAccent: (a: 'navy' | 'royal' | 'slate') => void
  setSidebarCollapsed: (v: boolean) => void
  // articles
  createArticle: (title: string, body: string, opts?: { excerpt?: string; tags?: string[]; coverUrl?: string; status?: Article['status']; scheduledAt?: string }) => string
  updateArticle: (id: string, patch: Partial<Article>) => void
  publishArticle: (id: string) => void
  deleteArticle: (id: string) => void
  likeArticle: (id: string) => void
  // events
  createEvent: (title: string, startAt: string, endAt: string, opts?: { description?: string; coverUrl?: string; communityId?: string; timezone?: string; location?: string; online?: boolean }) => string
  rsvpEvent: (id: string) => void
  cancelRsvpEvent: (id: string) => void
  deleteEvent: (id: string) => void
  // broadcast channels
  createBroadcastChannel: (name: string, description: string, type: 'public' | 'private') => string
  subscribeBroadcast: (id: string) => void
  postBroadcast: (id: string, text: string) => void
  deleteBroadcast: (id: string) => void
  // lists & bookmark collections
  createList: (name: string, description: string, isPublic: boolean) => string
  addUserToList: (listId: string, userId: string) => void
  removeUserFromList: (listId: string, userId: string) => void
  deleteList: (id: string) => void
  createCollection: (name: string) => string
  savePostToCollection: (collectionId: string, postId: string) => void
  saveArticleToCollection: (collectionId: string, articleId: string) => void
  deleteCollection: (id: string) => void
  // developer
  registerDevApp: (name: string, description: string, redirectUris: string[], scopes: string[]) => { id: string; clientId: string }
  suspendDevApp: (id: string) => void
  createWebhook: (appId: string, url: string, events: string[]) => string
  toggleWebhook: (id: string) => void
  deleteWebhook: (id: string) => void
  installBot: (botId: string, communityId: string) => void
  removeBot: (botId: string, communityId: string) => void
  // media
  addMediaFile: (name: string, kind: MediaFile['kind'], sizeBytes: number) => string
  deleteMediaFile: (id: string) => void
  // support
  createTicket: (subject: string, category: string, body: string) => string
  replyTicket: (id: string, text: string) => void
  setTicketStatus: (id: string, status: SupportTicket['status']) => void
  // plans / billing
  selectPlan: (planId: string) => void
  cancelPlan: () => void
  addInvoice: (userId: string, planId: string, amount: number, status: Invoice['status']) => string
  // social extras
  pinPost: (id: string) => void
  unpinPost: (id: string) => void
  saveDraft: (text: string) => string
  deleteDraft: (id: string) => void
  saveSearch: (q: string) => void
  removeSavedSearch: (q: string) => void
  setLanguage: (lang: 'en' | 'es' | 'fr') => void
  setTextSize: (size: 'normal' | 'large') => void
  setTimezone: (tz: string) => void
  setQuietHours: (patch: Partial<AppState['quietHours']>) => void
  toggleMutedCategory: (cat: string) => void
  sendFollowRequest: (userId: string) => void
  decideFollowRequest: (id: string, approved: boolean) => void
  removeFollower: (userId: string) => void
  exportMyData: () => string
  submitContact: (name: string, email: string, subject: string, body: string) => void
  // admin extras
  setAdminRole: (userId: string, role: User['role']) => void
  adminSetPlanPrice: (planId: string, price: number) => void
  setTwoFactor: (v: boolean) => void
  revokeSession: (id: string) => void
  deleteAccount: () => void
  // admin
  adminAction: (action: string, detail: string) => void
  suspendUser: (userId: string) => void
  activateUser: (userId: string) => void
  verifyUser: (userId: string) => void
  setUserRole: (userId: string, role: User['role']) => void
  resolveReport: (reportId: string, outcome: 'resolved' | 'dismissed') => void
  removePost: (postId: string) => void
  decideVerification: (requestId: string, approved: boolean) => void
  publishAnnouncement: (title: string, body: string) => void
  generateApiKey: (name: string) => string
  revokeApiKey: (id: string) => void
  setFeatureFlag: (key: keyof AppState['featureFlags'], value: boolean) => void
  setAiSettings: (patch: Partial<AppState['ai']>) => void
  sendBroadcast: (title: string, body: string) => void
  resetDemoData: () => void
}

const StoreCtx = createContext<StoreApi | null>(null)

export function useStore(): StoreApi {
  const ctx = useContext(StoreCtx)
  if (!ctx) throw new Error('useStore must be used inside <StoreProvider>')
  return ctx
}

export function useMe(): User | null {
  return useStore().me
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>(loadState)
  // Toasts live in the Zustand UI slice (src/lib/uiStore.ts); the context
  // API below exposes them unchanged, so pages keep using `useStore()`.
  const uiToasts = useUiStore((s) => s.toasts)
  const uiTheme = useUiStore((s) => s.theme)
  const [aiKey, setAiKeyState] = useState('')
  const stateRef = useRef(state)
  stateRef.current = state

  // Persist non-sensitive state only. No passwords, hashes, tokens or keys are stored here.
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      /* storage full/unavailable — app still works in memory */
    }
  }, [state])

  useEffect(() => {
    document.documentElement.classList.toggle('dark', state.settings.theme === 'dark')
  }, [state.settings.theme])

  const update = useCallback((fn: (s: AppState) => AppState) => {
    setState((prev) => fn(prev))
  }, [])

  // Theme is mirrored between the Zustand UI slice and this store's
  // `settings.theme` (which owns persistence + the dark class). Either
  // side may change first; each effect only writes when the two differ,
  // so they converge in one pass and never loop.
  useEffect(() => {
    if (uiTheme !== stateRef.current.settings.theme) {
      setState((prev) => (prev.settings.theme === uiTheme ? prev : { ...prev, settings: { ...prev.settings, theme: uiTheme } }))
    }
  }, [uiTheme])
  useEffect(() => {
    if (useUiStore.getState().theme !== state.settings.theme) useUiStore.getState().setTheme(state.settings.theme)
  }, [state.settings.theme])

  // Current session id mirrors the signed-in state in the Zustand slice
  // (memory-only; the sessions themselves live in AppState).
  useEffect(() => {
    const ui = useUiStore.getState()
    if (state.currentUserId) {
      const current = state.sessions.find((s) => s.current)?.id ?? null
      if (ui.currentSessionId !== current) ui.setCurrentSessionId(current)
    } else if (ui.currentSessionId !== null) {
      ui.setCurrentSessionId(null)
    }
  }, [state.currentUserId, state.sessions])

  // Toasts delegate to the Zustand slice (auto-dismiss lives there).
  const pushToast = useCallback((t: Omit<Toast, 'id'>) => {
    useUiStore.getState().pushToast(t)
  }, [])
  const dismissToast = useCallback((id: string) => useUiStore.getState().dismissToast(id), [])

  const me = useMemo(() => state.users.find((u) => u.id === state.currentUserId) ?? null, [state.users, state.currentUserId])

  const notify = useCallback((n: Omit<MuskNotification, 'id' | 'userId' | 'read' | 'createdAt'>, userId?: string) => {
    const target = userId ?? stateRef.current.currentUserId
    if (!target) return
    update((s) => ({ ...s, notifications: [{ ...n, id: uid(), userId: target, read: false, createdAt: nowIso() }, ...s.notifications] }))
  }, [update])

  const adminAction = useCallback((action: string, detail: string) => {
    const adminId = stateRef.current.currentUserId ?? 'u-admin'
    update((s) => ({ ...s, auditLog: [{ id: uid(), adminId, action, detail, createdAt: nowIso() }, ...s.auditLog] }))
  }, [update])

  const api: StoreApi = useMemo(() => {
    const needMe = () => stateRef.current.users.find((u) => u.id === stateRef.current.currentUserId)
    return {
      state, me, toasts: uiToasts, pushToast, dismissToast, notify, adminAction,
      aiKey, setAiKey: setAiKeyState,

      login: async (email, password) => {
        const demo = DEMO_CREDENTIALS.find((c) => c.email.toLowerCase() === email.trim().toLowerCase())
        const reg = registeredCreds.get(email.trim().toLowerCase())
        const salt = demo?.salt ?? reg?.salt
        const hash = demo?.hash ?? reg?.hash
        const userId = demo?.userId
        if (!salt || !hash) return { ok: false, error: 'No account found for that email.' }
        const attempt = await sha256Hex(password + salt)
        if (attempt !== hash) return { ok: false, error: 'Incorrect password. Please try again.' }
        const targetId = userId ?? stateRef.current.users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase())?.id
        const target = stateRef.current.users.find((u) => u.id === targetId)
        if (!target) return { ok: false, error: 'Account record not found.' }
        if (target.status === 'suspended') return { ok: false, error: 'This account has been suspended.' }
        update((s) => ({ ...s, currentUserId: target.id }))
        // Demo accounts authenticate to the live Worker with the demo token
        // (the Worker only accepts `demo-session` while DEMO_MODE is true).
        // Without this, authed reads (notifications, messages) 401 and the
        // app silently falls back to demo data.
        setSessionToken(demo ? 'demo-session' : null)
        return { ok: true }
      },

      register: async (displayName, username, email, password) => {
        const cleanEmail = email.trim().toLowerCase()
        const cleanUser = username.trim().toLowerCase().replace(/[^a-z0-9_]/g, '')
        if (stateRef.current.users.some((u) => u.email.toLowerCase() === cleanEmail)) return { ok: false, error: 'An account with this email already exists.' }
        if (stateRef.current.users.some((u) => u.username === cleanUser)) return { ok: false, error: 'That username is taken.' }
        const salt = uid() + uid()
        const hash = await sha256Hex(password + salt)
        registeredCreds.set(cleanEmail, { salt, hash })
        const id = uid()
        const code = String(Math.floor(100000 + Math.random() * 900000))
        verifyCodes.set(cleanEmail, code)
        const colors = ['#142B4A', '#2864DC', '#64748B', '#1E3A5F', '#3B5B7A']
        update((s) => ({
          ...s,
          users: [...s.users, { id, username: cleanUser, displayName: displayName.trim(), email: cleanEmail, bio: '', avatarColor: colors[s.users.length % colors.length], verified: false, online: true, role: 'user', status: 'active', followers: [], following: [], blocked: [], onboardingComplete: false, interests: [], privacy: { profilePublic: true, showOnline: true, allowMessages: 'everyone', allowMentions: 'everyone', showActivity: true, discoverable: true }, createdAt: nowIso(), lastSeen: nowIso() }],
          currentUserId: id,
        }))
        return { ok: true, verifyCode: code }
      },

      logout: () => {
        setSessionToken(null)
        update((s) => ({ ...s, currentUserId: null }))
      },

      requestPasswordReset: (email) => {
        const clean = email.trim().toLowerCase()
        const exists = stateRef.current.users.some((u) => u.email.toLowerCase() === clean) || DEMO_CREDENTIALS.some((c) => c.email === clean)
        if (!exists) return null
        const code = String(Math.floor(100000 + Math.random() * 900000))
        resetCodes.set(clean, code)
        return code
      },

      resetPassword: async (email, code, next) => {
        const clean = email.trim().toLowerCase()
        if (resetCodes.get(clean) !== code) return { ok: false, error: 'That code is incorrect or has expired.' }
        const demo = DEMO_CREDENTIALS.find((c) => c.email === clean)
        const salt = demo?.salt ?? uid() + uid()
        const hash = await sha256Hex(next + salt)
        if (!demo) registeredCreds.set(clean, { salt, hash })
        resetCodes.delete(clean)
        return { ok: true }
      },

      verifyEmail: (email, code) => {
        const clean = email.trim().toLowerCase()
        if (verifyCodes.get(clean) !== code) return false
        verifyCodes.delete(clean)
        update((s) => ({ ...s, users: s.users.map((u) => (u.email.toLowerCase() === clean ? { ...u, verified: true } : u)) }))
        return true
      },

      changePassword: async (current, next) => {
        const m = needMe()
        if (!m) return { ok: false, error: 'Not signed in.' }
        const demo = DEMO_CREDENTIALS.find((c) => c.userId === m.id)
        const reg = registeredCreds.get(m.email.toLowerCase())
        const salt = demo?.salt ?? reg?.salt
        const hash = demo?.hash ?? reg?.hash
        if (!salt || !hash) return { ok: false, error: 'This demo account password cannot be changed here.' }
        if ((await sha256Hex(current + salt)) !== hash) return { ok: false, error: 'Your current password is incorrect.' }
        if (!demo) registeredCreds.set(m.email.toLowerCase(), { salt, hash: await sha256Hex(next + salt) })
        return { ok: true }
      },

      updateProfile: (patch) => {
        const m = needMe(); if (!m) return
        update((s) => ({ ...s, users: s.users.map((u) => (u.id === m.id ? { ...u, ...patch } : u)) }))
      },
      completeOnboarding: (patch) => {
        const m = needMe(); if (!m) return
        update((s) => ({ ...s, users: s.users.map((u) => (u.id === m.id ? { ...u, ...patch, onboardingComplete: true } : u)) }))
      },
      follow: (userId) => {
        const m = needMe(); if (!m || m.id === userId) return
        update((s) => ({
          ...s,
          users: s.users.map((u) => {
            if (u.id === m.id) return { ...u, following: [...new Set([...u.following, userId])] }
            if (u.id === userId) return { ...u, followers: [...new Set([...u.followers, m.id])] }
            return u
          }),
        }))
      },
      unfollow: (userId) => {
        const m = needMe(); if (!m) return
        update((s) => ({
          ...s,
          users: s.users.map((u) => {
            if (u.id === m.id) return { ...u, following: u.following.filter((x) => x !== userId) }
            if (u.id === userId) return { ...u, followers: u.followers.filter((x) => x !== m.id) }
            return u
          }),
        }))
      },
      blockUser: (userId) => {
        const m = needMe(); if (!m) return
        update((s) => ({ ...s, users: s.users.map((u) => (u.id === m.id ? { ...u, blocked: [...new Set([...u.blocked, userId])], following: u.following.filter((x) => x !== userId) } : u)) }))
      },
      unblockUser: (userId) => {
        const m = needMe(); if (!m) return
        update((s) => ({ ...s, users: s.users.map((u) => (u.id === m.id ? { ...u, blocked: u.blocked.filter((x) => x !== userId) } : u)) }))
      },
      requestVerification: (kind) => {
        const m = needMe(); if (!m) return
        update((s) => ({ ...s, verificationRequests: [{ id: uid(), userId: m.id, kind, status: 'pending', createdAt: nowIso() }, ...s.verificationRequests] }))
      },

      sendMessage: (conversationId, text, opts) => {
        const m = needMe()
        const msg: Message = { id: uid(), conversationId, senderId: m?.id ?? 'u-demo', text, kind: opts?.kind ?? 'text', attachmentUrl: opts?.attachmentUrl, attachmentName: opts?.attachmentName, voiceDurationSec: opts?.voiceDurationSec, replyToId: opts?.replyToId, reactions: [], edited: false, deleted: false, readBy: [m?.id ?? 'u-demo'], createdAt: nowIso() }
        update((s) => ({ ...s, messages: [...s.messages, msg] }))
        return msg
      },
      editMessage: (id, text) => update((s) => ({ ...s, messages: s.messages.map((x) => (x.id === id ? { ...x, text, edited: true } : x)) })),
      deleteMessage: (id) => update((s) => ({ ...s, messages: s.messages.map((x) => (x.id === id ? { ...x, deleted: true, text: '' } : x)) })),
      reactMessage: (id, emoji) => {
        const m = needMe(); if (!m) return
        update((s) => ({
          ...s,
          messages: s.messages.map((x) => {
            if (x.id !== id) return x
            const existing = x.reactions.find((r) => r.emoji === emoji)
            const reactions = existing
              ? existing.userIds.includes(m.id)
                ? x.reactions.map((r) => (r.emoji === emoji ? { ...r, userIds: r.userIds.filter((u) => u !== m.id) } : r)).filter((r) => r.userIds.length > 0)
                : x.reactions.map((r) => (r.emoji === emoji ? { ...r, userIds: [...r.userIds, m.id] } : r))
              : [...x.reactions, { emoji, userIds: [m.id] }]
            return { ...x, reactions }
          }),
        }))
      },
      forwardMessage: (messageId, conversationId) => {
        const orig = stateRef.current.messages.find((x) => x.id === messageId)
        const m = needMe(); if (!orig || !m) return
        const fwd: Message = { ...orig, id: uid(), conversationId, senderId: m.id, reactions: [], edited: false, deleted: false, readBy: [m.id], createdAt: nowIso() }
        update((s) => ({ ...s, messages: [...s.messages, fwd] }))
      },
      createGroup: (name, memberIds) => {
        const m = needMe()
        const id = uid()
        update((s) => ({ ...s, conversations: [{ id, type: 'group', name, memberIds: [...new Set([...memberIds, m?.id ?? 'u-demo'])], avatarColor: '#142B4A', muted: false, archived: false, createdAt: nowIso() }, ...s.conversations] }))
        return id
      },
      createDm: (userId) => {
        const m = needMe()
        const existing = stateRef.current.conversations.find((c) => c.type === 'dm' && c.memberIds.includes(userId) && c.memberIds.includes(m?.id ?? ''))
        if (existing) return existing.id
        const id = uid()
        update((s) => ({ ...s, conversations: [{ id, type: 'dm', memberIds: [m?.id ?? 'u-demo', userId], muted: false, archived: false, createdAt: nowIso() }, ...s.conversations] }))
        return id
      },
      toggleMute: (id) => update((s) => ({ ...s, conversations: s.conversations.map((c) => (c.id === id ? { ...c, muted: !c.muted } : c)) })),
      toggleArchive: (id) => update((s) => ({ ...s, conversations: s.conversations.map((c) => (c.id === id ? { ...c, archived: !c.archived } : c)) })),
      markConversationRead: (id) => {
        const m = needMe(); if (!m) return
        update((s) => ({ ...s, messages: s.messages.map((x) => (x.conversationId === id && !x.readBy.includes(m.id) ? { ...x, readBy: [...x.readBy, m.id] } : x)) }))
      },

      createPost: (text, opts) => {
        const m = needMe(); if (!m) return
        update((s) => ({
          ...s,
          posts: [{ id: uid(), authorId: m.id, text, imageUrl: opts?.imageUrl, communityId: opts?.communityId, channelId: opts?.channelId, likes: [], reactions: [], reposts: [], savedBy: [], comments: [], poll: opts?.poll, reported: false, createdAt: nowIso() }, ...s.posts],
        }))
      },
      toggleLike: (postId) => {
        const m = needMe(); if (!m) return
        const post = stateRef.current.posts.find((p) => p.id === postId)
        update((s) => ({ ...s, posts: s.posts.map((p) => (p.id === postId ? { ...p, likes: p.likes.includes(m.id) ? p.likes.filter((x) => x !== m.id) : [...p.likes, m.id] } : p)) }))
        if (post && !post.likes.includes(m.id) && post.authorId !== m.id) notify({ kind: 'like', title: `${m.displayName} liked your post`, body: post.text.slice(0, 80), actorId: m.id }, post.authorId)
      },
      reactPost: (postId, emoji) => {
        const m = needMe(); if (!m) return
        update((s) => ({
          ...s,
          posts: s.posts.map((p) => {
            if (p.id !== postId) return p
            const ex = p.reactions.find((r) => r.emoji === emoji)
            const reactions = ex
              ? p.reactions.map((r) => (r.emoji === emoji ? { ...r, userIds: r.userIds.includes(m.id) ? r.userIds.filter((u) => u !== m.id) : [...r.userIds, m.id] } : r)).filter((r) => r.userIds.length > 0)
              : [...p.reactions, { emoji, userIds: [m.id] }]
            return { ...p, reactions }
          }),
        }))
      },
      addComment: (postId, text) => {
        const m = needMe(); if (!m) return
        update((s) => ({ ...s, posts: s.posts.map((p) => (p.id === postId ? { ...p, comments: [...p.comments, { id: uid(), postId, authorId: m.id, text, createdAt: nowIso() }] } : p)) }))
      },
      toggleRepost: (postId) => {
        const m = needMe(); if (!m) return
        update((s) => ({ ...s, posts: s.posts.map((p) => (p.id === postId ? { ...p, reposts: p.reposts.includes(m.id) ? p.reposts.filter((x) => x !== m.id) : [...p.reposts, m.id] } : p)) }))
      },
      toggleSave: (postId) => {
        const m = needMe(); if (!m) return
        update((s) => ({ ...s, posts: s.posts.map((p) => (p.id === postId ? { ...p, savedBy: p.savedBy.includes(m.id) ? p.savedBy.filter((x) => x !== m.id) : [...p.savedBy, m.id] } : p)) }))
      },
      votePoll: (postId, optionId) => {
        const m = needMe(); if (!m) return
        update((s) => ({
          ...s,
          posts: s.posts.map((p) => {
            if (p.id !== postId || !p.poll) return p
            return { ...p, poll: { ...p.poll, options: p.poll.options.map((o) => ({ ...o, votes: o.id === optionId ? [...new Set([...o.votes, m.id])] : o.votes.filter((v) => v !== m.id) })) } }
          }),
        }))
      },
      reportPost: (postId, reason) => {
        const m = needMe(); if (!m) return
        update((s) => ({
          ...s,
          posts: s.posts.map((p) => (p.id === postId ? { ...p, reported: true } : p)),
          reports: [{ id: uid(), reporterId: m.id, targetType: 'post', targetId: postId, reason, status: 'open', createdAt: nowIso() }, ...s.reports],
        }))
      },

      createCommunity: (name, description, category) => {
        const m = needMe()
        const id = uid()
        update((s) => ({
          ...s,
          communities: [{ id, name, description, category, color: '#142B4A', members: [{ userId: m?.id ?? 'u-demo', role: 'owner' }], channels: [{ id: uid(), communityId: id, name: 'general', description: 'Open discussion', type: 'text' }], isPrivate: false, rules: [], joinQuestions: [], bannedIds: [], mutedIds: [], createdAt: nowIso() }, ...s.communities],
        }))
        return id
      },
      joinCommunity: (id) => {
        const m = needMe(); if (!m) return
        update((s) => ({ ...s, communities: s.communities.map((c) => (c.id === id && !c.members.some((x) => x.userId === m.id) ? { ...c, members: [...c.members, { userId: m.id, role: 'member' as const }] } : c)) }))
      },
      leaveCommunity: (id) => {
        const m = needMe(); if (!m) return
        update((s) => ({ ...s, communities: s.communities.map((c) => (c.id === id ? { ...c, members: c.members.filter((x) => x.userId !== m.id || x.role === 'owner') } : c)) }))
      },
      createChannel: (communityId, name, type) => update((s) => ({ ...s, communities: s.communities.map((c) => (c.id === communityId ? { ...c, channels: [...c.channels, { id: uid(), communityId, name: name.toLowerCase().replace(/\s+/g, '-'), description: '', type }] } : c)) })),
      removeMember: (communityId, userId) => update((s) => ({ ...s, communities: s.communities.map((c) => (c.id === communityId ? { ...c, members: c.members.filter((x) => x.userId !== userId) } : c)) })),

      createRoom: (title, kind, topic, scheduledAt) => {
        const m = needMe()
        const id = uid()
        update((s) => ({ ...s, liveRooms: [{ id, title, hostId: m?.id ?? 'u-demo', kind, topic, scheduledAt, live: !scheduledAt, audienceIds: [], speakers: [m?.id ?? 'u-demo'], raisedHands: [], chat: [] }, ...s.liveRooms] }))
        return id
      },
      joinRoom: (id) => {
        const m = needMe(); if (!m) return
        update((s) => ({ ...s, liveRooms: s.liveRooms.map((r) => (r.id === id && !r.audienceIds.includes(m.id) ? { ...r, audienceIds: [...r.audienceIds, m.id] } : r)) }))
      },
      leaveRoom: (id) => {
        const m = needMe(); if (!m) return
        update((s) => ({ ...s, liveRooms: s.liveRooms.map((r) => (r.id === id ? { ...r, audienceIds: r.audienceIds.filter((x) => x !== m.id), raisedHands: r.raisedHands.filter((x) => x !== m.id) } : r)) }))
      },
      toggleRaiseHand: (id) => {
        const m = needMe(); if (!m) return
        update((s) => ({ ...s, liveRooms: s.liveRooms.map((r) => (r.id === id ? { ...r, raisedHands: r.raisedHands.includes(m.id) ? r.raisedHands.filter((x) => x !== m.id) : [...r.raisedHands, m.id] } : r)) }))
      },
      sendRoomChat: (id, text) => {
        const m = needMe(); if (!m) return
        update((s) => ({ ...s, liveRooms: s.liveRooms.map((r) => (r.id === id ? { ...r, chat: [...r.chat, { id: uid(), userId: m.id, text, createdAt: nowIso() }] } : r)) }))
      },

      createMoment: (text, imageUrl, audience) => {
        const m = needMe(); if (!m) return
        update((s) => ({ ...s, moments: [{ id: uid(), authorId: m.id, kind: imageUrl ? 'image' : 'text', text, imageUrl, audience, createdAt: nowIso(), expiresAt: new Date(Date.now() + 24 * 3600000).toISOString() }, ...s.moments] }))
      },
      deleteMoment: (id) => update((s) => ({ ...s, moments: s.moments.filter((x) => x.id !== id) })),

      createTeam: (name, description) => {
        const m = needMe()
        const id = uid()
        update((s) => ({ ...s, teams: [{ id, name, description, color: '#2864DC', memberIds: [m?.id ?? 'u-demo'] }, ...s.teams] }))
        return id
      },
      createProject: (teamId, name, description) => {
        const id = uid()
        update((s) => ({ ...s, projects: [{ id, teamId, name, description, tasks: [], notes: '' }, ...s.projects] }))
        return id
      },
      addTask: (projectId, title, assigneeId) => update((s) => ({ ...s, projects: s.projects.map((p) => (p.id === projectId ? { ...p, tasks: [...p.tasks, { id: uid(), title, status: 'todo' as const, assigneeId }] } : p)) })),
      moveTask: (projectId, taskId, status) => update((s) => ({ ...s, projects: s.projects.map((p) => (p.id === projectId ? { ...p, tasks: p.tasks.map((t) => (t.id === taskId ? { ...t, status } : t)) } : p)) })),
      deleteTask: (projectId, taskId) => update((s) => ({ ...s, projects: s.projects.map((p) => (p.id === projectId ? { ...p, tasks: p.tasks.filter((t) => t.id !== taskId) } : p)) })),
      addFile: (teamId, name, size, type) => {
        const m = needMe()
        update((s) => ({ ...s, files: [{ id: uid(), teamId, name, size, type, uploadedBy: m?.id ?? 'u-demo', createdAt: nowIso() }, ...s.files] }))
      },
      updateProjectNotes: (projectId, notes) => update((s) => ({ ...s, projects: s.projects.map((p) => (p.id === projectId ? { ...p, notes } : p)) })),

      createBusiness: (name, category, description) => {
        const m = needMe()
        const id = uid()
        update((s) => ({ ...s, businesses: [{ id, ownerId: m?.id ?? 'u-demo', name, category, description, verified: false, verificationStatus: 'none', teamMemberIds: [m?.id ?? 'u-demo'], announcements: [], catalogue: [], labels: [] }, ...s.businesses] }))
        return id
      },
      updateBusiness: (id, patch) => update((s) => ({ ...s, businesses: s.businesses.map((b) => (b.id === id ? { ...b, ...patch } : b)) })),
      addBusinessAnnouncement: (id, title, body) => update((s) => ({ ...s, businesses: s.businesses.map((b) => (b.id === id ? { ...b, announcements: [{ id: uid(), title, body, createdAt: nowIso() }, ...b.announcements] } : b)) })),
      addBusinessTeamMember: (id, userId) => update((s) => ({ ...s, businesses: s.businesses.map((b) => (b.id === id ? { ...b, teamMemberIds: [...new Set([...b.teamMemberIds, userId])] } : b)) })),

      markAllNotificationsRead: () => update((s) => ({ ...s, notifications: s.notifications.map((n) => ({ ...n, read: true })) })),
      markNotificationRead: (id) => update((s) => ({ ...s, notifications: s.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)) })),
      setNotifPref: (key, value) => update((s) => ({ ...s, settings: { ...s.settings, notifications: { ...s.settings.notifications, [key]: value } } })),

      addCall: (peerId, kind, direction, durationSec, missed) => update((s) => ({ ...s, calls: [{ id: uid(), peerId, kind, direction, durationSec, missed, createdAt: nowIso() }, ...s.calls] })),

      setTheme: (t) => {
        // Write both sides of the mirrored theme (see the sync effects
        // above); the context write persists it and toggles the dark class.
        useUiStore.getState().setTheme(t)
        update((s) => ({ ...s, settings: { ...s.settings, theme: t } }))
      },
      setAccent: (a) => update((s) => ({ ...s, settings: { ...s.settings, accent: a } })),
      setSidebarCollapsed: (v) => update((s) => ({ ...s, settings: { ...s.settings, sidebarCollapsed: v } })),
      setTwoFactor: (v) => update((s) => ({ ...s, settings: { ...s.settings, twoFactor: v } })),
      revokeSession: (id) => update((s) => ({ ...s, sessions: s.sessions.filter((x) => x.id !== id) })),
      deleteAccount: () => {
        const m = needMe(); if (!m) return
        update((s) => ({ ...s, users: s.users.filter((u) => u.id !== m.id), currentUserId: null }))
      },

      suspendUser: (userId) => update((s) => ({ ...s, users: s.users.map((u) => (u.id === userId ? { ...u, status: 'suspended' as const } : u)) })),
      activateUser: (userId) => update((s) => ({ ...s, users: s.users.map((u) => (u.id === userId ? { ...u, status: 'active' as const } : u)) })),
      verifyUser: (userId) => update((s) => ({ ...s, users: s.users.map((u) => (u.id === userId ? { ...u, verified: true } : u)) })),
      setUserRole: (userId, role) => update((s) => ({ ...s, users: s.users.map((u) => (u.id === userId ? { ...u, role } : u)) })),
      resolveReport: (reportId, outcome) => update((s) => ({ ...s, reports: s.reports.map((r) => (r.id === reportId ? { ...r, status: outcome } : r)) })),
      removePost: (postId) => update((s) => ({ ...s, posts: s.posts.filter((p) => p.id !== postId), reports: s.reports.map((r) => (r.targetId === postId && r.targetType === 'post' ? { ...r, status: 'resolved' as const } : r)) })),
      decideVerification: (requestId, approved) => {
        const req = stateRef.current.verificationRequests.find((r) => r.id === requestId)
        update((s) => ({
          ...s,
          verificationRequests: s.verificationRequests.map((r) => (r.id === requestId ? { ...r, status: approved ? 'approved' as const : 'rejected' as const } : r)),
          businesses: req?.kind === 'business' ? s.businesses.map((b) => (b.ownerId === req.userId && b.verificationStatus === 'pending' ? { ...b, verificationStatus: approved ? 'verified' as const : 'rejected' as const, verified: approved } : b)) : s.businesses,
          users: req?.kind === 'user' ? s.users.map((u) => (u.id === req.userId ? { ...u, verified: approved ? true : u.verified } : u)) : s.users,
        }))
      },
      publishAnnouncement: (title, body) => {
        const m = needMe()
        const an = { id: uid(), title, body, createdAt: nowIso(), authorId: m?.id ?? 'u-admin' }
        update((s) => ({
          ...s,
          announcements: [an, ...s.announcements],
          notifications: [...s.users.filter((u) => u.id !== an.authorId).map((u) => ({ id: uid(), userId: u.id, kind: 'announcement' as const, title, body, read: false, createdAt: nowIso() })), ...s.notifications],
        }))
      },
      generateApiKey: (name) => {
        const secret = `msk_live_${uid()}${uid()}`
        const prefix = secret.slice(0, 16)
        update((s) => ({ ...s, apiKeys: [{ id: uid(), name, prefix, hash: `sha256:${secret.length}-char-key`, createdAt: nowIso(), revoked: false }, ...s.apiKeys] }))
        return secret
      },
      revokeApiKey: (id) => update((s) => ({ ...s, apiKeys: s.apiKeys.map((k) => (k.id === id ? { ...k, revoked: true } : k)) })),
      setFeatureFlag: (key, value) => update((s) => ({ ...s, featureFlags: { ...s.featureFlags, [key]: value } })),
      setAiSettings: (patch) => update((s) => ({ ...s, ai: { ...s.ai, ...patch } })),
      sendBroadcast: (title, body) => {
        update((s) => ({ ...s, notifications: [...s.users.map((u) => ({ id: uid(), userId: u.id, kind: 'announcement' as const, title, body, read: false, createdAt: nowIso() })), ...s.notifications] }))
      },
      // ---- articles ----
      createArticle: (title, body, opts) => {
        const m = needMe()
        const id = uid()
        const base = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'article'
        const article: Article = { id, authorId: m?.id ?? 'u-demo', title: title.trim(), slug: `${base}-${id.slice(0, 4)}`, excerpt: opts?.excerpt ?? body.slice(0, 140), body, coverUrl: opts?.coverUrl, tags: opts?.tags ?? [], status: opts?.status ?? 'draft', scheduledAt: opts?.scheduledAt, views: 0, likes: [], createdAt: nowIso() }
        update((s) => ({ ...s, articles: [article, ...s.articles] }))
        pushToast({ title: 'Article saved', body: article.status === 'published' ? 'Your article is live.' : 'Saved as a draft.', kind: 'success' })
        return id
      },
      updateArticle: (id, patch) => update((s) => ({ ...s, articles: s.articles.map((a) => (a.id === id ? { ...a, ...patch } : a)) })),
      publishArticle: (id) => {
        update((s) => ({ ...s, articles: s.articles.map((a) => (a.id === id ? { ...a, status: 'published' as const, scheduledAt: undefined } : a)) }))
        pushToast({ title: 'Article published', kind: 'success' })
      },
      deleteArticle: (id) => {
        update((s) => ({ ...s, articles: s.articles.filter((a) => a.id !== id), collections: s.collections.map((c) => ({ ...c, articleIds: c.articleIds.filter((x) => x !== id) })) }))
        pushToast({ title: 'Article deleted', kind: 'info' })
      },
      likeArticle: (id) => {
        const m = needMe(); if (!m) return
        update((s) => ({ ...s, articles: s.articles.map((a) => (a.id === id ? { ...a, likes: a.likes.includes(m.id) ? a.likes.filter((x) => x !== m.id) : [...a.likes, m.id] } : a)) }))
      },

      // ---- events ----
      createEvent: (title, startAt, endAt, opts) => {
        const m = needMe()
        const id = uid()
        const ev: MuskEvent = { id, title: title.trim(), description: opts?.description ?? '', coverUrl: opts?.coverUrl, hostId: m?.id ?? 'u-demo', communityId: opts?.communityId, startAt, endAt, timezone: opts?.timezone ?? stateRef.current.timezone ?? 'Africa/Lagos', location: opts?.location ?? '', online: opts?.online ?? false, rsvpIds: [m?.id ?? 'u-demo'], createdAt: nowIso() }
        update((s) => ({ ...s, events: [ev, ...s.events] }))
        pushToast({ title: 'Event created', body: title, kind: 'success' })
        return id
      },
      rsvpEvent: (id) => {
        const m = needMe(); if (!m) return
        update((s) => ({ ...s, events: s.events.map((e) => (e.id === id && !e.rsvpIds.includes(m.id) ? { ...e, rsvpIds: [...e.rsvpIds, m.id] } : e)) }))
        pushToast({ title: 'You are going', kind: 'success' })
      },
      cancelRsvpEvent: (id) => {
        const m = needMe(); if (!m) return
        update((s) => ({ ...s, events: s.events.map((e) => (e.id === id ? { ...e, rsvpIds: e.rsvpIds.filter((x) => x !== m.id) } : e)) }))
        pushToast({ title: 'RSVP cancelled', kind: 'info' })
      },
      deleteEvent: (id) => {
        update((s) => ({ ...s, events: s.events.filter((e) => e.id !== id) }))
        pushToast({ title: 'Event deleted', kind: 'info' })
      },

      // ---- broadcast channels ----
      createBroadcastChannel: (name, description, type) => {
        const m = needMe()
        const id = uid()
        const ch: BroadcastChannel = { id, name: name.trim(), description, ownerId: m?.id ?? 'u-demo', subscribers: [m?.id ?? 'u-demo'], type, posts: [], createdAt: nowIso() }
        update((s) => ({ ...s, broadcastChannels: [ch, ...s.broadcastChannels] }))
        pushToast({ title: 'Broadcast channel created', body: name, kind: 'success' })
        return id
      },
      subscribeBroadcast: (id) => {
        const m = needMe(); if (!m) return
        const ch = stateRef.current.broadcastChannels.find((c) => c.id === id)
        if (!ch || ch.subscribers.includes(m.id)) return
        update((s) => ({ ...s, broadcastChannels: s.broadcastChannels.map((c) => (c.id === id ? { ...c, subscribers: [...c.subscribers, m.id] } : c)) }))
        pushToast({ title: `Subscribed to ${ch.name}`, kind: 'success' })
      },
      postBroadcast: (id, text) => {
        const m = needMe(); if (!m || !text.trim()) return
        update((s) => ({ ...s, broadcastChannels: s.broadcastChannels.map((c) => (c.id === id ? { ...c, posts: [...c.posts, { id: uid(), authorId: m.id, text: text.trim(), createdAt: nowIso() }] } : c)) }))
      },
      deleteBroadcast: (id) => {
        update((s) => ({ ...s, broadcastChannels: s.broadcastChannels.filter((c) => c.id !== id) }))
        pushToast({ title: 'Broadcast channel deleted', kind: 'info' })
      },

      // ---- lists & bookmark collections ----
      createList: (name, description, isPublic) => {
        const m = needMe()
        const id = uid()
        const list: AccountList = { id, ownerId: m?.id ?? 'u-demo', name: name.trim(), description, memberIds: [], public: isPublic, createdAt: nowIso() }
        update((s) => ({ ...s, lists: [list, ...s.lists] }))
        pushToast({ title: 'List created', body: name, kind: 'success' })
        return id
      },
      addUserToList: (listId, userId) => update((s) => ({ ...s, lists: s.lists.map((l) => (l.id === listId && !l.memberIds.includes(userId) ? { ...l, memberIds: [...l.memberIds, userId] } : l)) })),
      removeUserFromList: (listId, userId) => update((s) => ({ ...s, lists: s.lists.map((l) => (l.id === listId ? { ...l, memberIds: l.memberIds.filter((x) => x !== userId) } : l)) })),
      deleteList: (id) => {
        update((s) => ({ ...s, lists: s.lists.filter((l) => l.id !== id) }))
        pushToast({ title: 'List deleted', kind: 'info' })
      },
      createCollection: (name) => {
        const m = needMe()
        const id = uid()
        const col: BookmarkCollection = { id, ownerId: m?.id ?? 'u-demo', name: name.trim(), postIds: [], articleIds: [], createdAt: nowIso() }
        update((s) => ({ ...s, collections: [col, ...s.collections] }))
        pushToast({ title: 'Collection created', body: name, kind: 'success' })
        return id
      },
      savePostToCollection: (collectionId, postId) => {
        update((s) => ({ ...s, collections: s.collections.map((c) => (c.id === collectionId && !c.postIds.includes(postId) ? { ...c, postIds: [...c.postIds, postId] } : c)) }))
        pushToast({ title: 'Post saved to collection', kind: 'success' })
      },
      saveArticleToCollection: (collectionId, articleId) => {
        update((s) => ({ ...s, collections: s.collections.map((c) => (c.id === collectionId && !c.articleIds.includes(articleId) ? { ...c, articleIds: [...c.articleIds, articleId] } : c)) }))
        pushToast({ title: 'Article saved to collection', kind: 'success' })
      },
      deleteCollection: (id) => {
        update((s) => ({ ...s, collections: s.collections.filter((c) => c.id !== id) }))
        pushToast({ title: 'Collection deleted', kind: 'info' })
      },

      // ---- developer ----
      registerDevApp: (name, description, redirectUris, scopes) => {
        const m = needMe()
        const id = uid()
        const clientId = `msk_app_${uid()}${uid()}`
        const app: DevApp = { id, ownerId: m?.id ?? 'u-demo', name: name.trim(), description, redirectUris, scopes, clientId, status: 'active', createdAt: nowIso() }
        update((s) => ({ ...s, devApps: [app, ...s.devApps] }))
        pushToast({ title: 'App registered', body: name, kind: 'success' })
        return { id, clientId }
      },
      suspendDevApp: (id) => {
        update((s) => ({ ...s, devApps: s.devApps.map((a) => (a.id === id ? { ...a, status: 'suspended' as const } : a)) }))
        pushToast({ title: 'App suspended', kind: 'info' })
      },
      createWebhook: (appId, url, events) => {
        const id = uid()
        const wh: Webhook = { id, appId, url, events, active: true, deliveries: [] }
        update((s) => ({ ...s, webhooks: [wh, ...s.webhooks] }))
        pushToast({ title: 'Webhook created', kind: 'success' })
        return id
      },
      toggleWebhook: (id) => update((s) => ({ ...s, webhooks: s.webhooks.map((w) => (w.id === id ? { ...w, active: !w.active } : w)) })),
      deleteWebhook: (id) => update((s) => ({ ...s, webhooks: s.webhooks.filter((w) => w.id !== id) })),
      installBot: (botId, communityId) => {
        update((s) => ({ ...s, bots: s.bots.map((b) => (b.id === botId && !b.installedCommunityIds.includes(communityId) ? { ...b, installedCommunityIds: [...b.installedCommunityIds, communityId] } : b)) }))
        pushToast({ title: 'Bot installed in community', kind: 'success' })
      },
      removeBot: (botId, communityId) => update((s) => ({ ...s, bots: s.bots.map((b) => (b.id === botId ? { ...b, installedCommunityIds: b.installedCommunityIds.filter((x) => x !== communityId) } : b)) })),

      // ---- media ----
      addMediaFile: (name, kind, sizeBytes) => {
        const m = needMe()
        const id = uid()
        const file: MediaFile = { id, ownerId: m?.id ?? 'u-demo', name, kind, sizeBytes, createdAt: nowIso() }
        update((s) => ({ ...s, media: [file, ...s.media] }))
        return id
      },
      deleteMediaFile: (id) => update((s) => ({ ...s, media: s.media.filter((f) => f.id !== id) })),

      // ---- support ----
      createTicket: (subject, category, body) => {
        const m = needMe()
        const id = uid()
        const ticket: SupportTicket = { id, userId: m?.id ?? 'u-demo', subject: subject.trim(), category, status: 'open', priority: 'normal', messages: [{ id: uid(), authorId: m?.id ?? 'u-demo', text: body, createdAt: nowIso() }], createdAt: nowIso() }
        update((s) => ({ ...s, tickets: [ticket, ...s.tickets] }))
        pushToast({ title: 'Support ticket created', body: subject, kind: 'success' })
        return id
      },
      replyTicket: (id, text) => {
        const m = needMe(); if (!m || !text.trim()) return
        update((s) => ({
          ...s,
          tickets: s.tickets.map((t) => {
            if (t.id !== id) return t
            const staffReply = m.id !== t.userId && t.status === 'open'
            return { ...t, status: staffReply ? 'in_progress' as const : t.status, messages: [...t.messages, { id: uid(), authorId: m.id, text: text.trim(), createdAt: nowIso() }] }
          }),
        }))
      },
      setTicketStatus: (id, status) => update((s) => ({ ...s, tickets: s.tickets.map((t) => (t.id === id ? { ...t, status } : t)) })),

      // ---- plans / billing ----
      selectPlan: (planId) => {
        const m = needMe(); if (!m) return
        const plan = stateRef.current.plans.find((p) => p.id === planId)
        if (!plan) return
        const isPaid = plan.priceMonthly > 0
        update((s) => ({
          ...s,
          myPlanId: planId,
          subscribers: s.subscribers.some((sub) => sub.userId === m.id)
            ? s.subscribers.map((sub) => (sub.userId === m.id ? { ...sub, planId, active: isPaid } : sub))
            : [...s.subscribers, { id: uid(), userId: m.id, planId, since: nowIso(), active: isPaid }],
          // Demo billing: a paid plan writes a paid invoice, so the plan
          // change shows up in Settings → Billing history and in Admin →
          // Billing. Free has no charge and no invoice.
          invoices: isPaid
            ? [{ id: uid(), userId: m.id, planId, amount: plan.priceMonthly, status: 'paid' as const, createdAt: nowIso() }, ...s.invoices]
            : s.invoices,
        }))
        pushToast({ title: `Switched to ${plan.name}`, body: isPaid ? `Demo billing — $${plan.priceMonthly}/month, no real payment taken.` : 'Free forever.', kind: 'success' })
      },
      cancelPlan: () => {
        const m = needMe(); if (!m) return
        if (stateRef.current.myPlanId === 'plan-free') return
        update((s) => ({
          ...s,
          myPlanId: 'plan-free',
          subscribers: s.subscribers.map((sub) => (sub.userId === m.id ? { ...sub, planId: 'plan-free', active: false } : sub)),
        }))
        pushToast({ title: 'Plan cancelled', body: 'You are back on the Free plan. Your messages, communities and data stay yours.', kind: 'success' })
      },
      addInvoice: (userId, planId, amount, status) => {
        const id = uid()
        const inv: Invoice = { id, userId, planId, amount, status, createdAt: nowIso() }
        update((s) => ({ ...s, invoices: [inv, ...s.invoices] }))
        return id
      },

      // ---- social extras ----
      pinPost: (id) => {
        update((s) => ({ ...s, pinnedPostIds: [...new Set([...s.pinnedPostIds, id])] }))
        pushToast({ title: 'Post pinned', kind: 'success' })
      },
      unpinPost: (id) => update((s) => ({ ...s, pinnedPostIds: s.pinnedPostIds.filter((x) => x !== id) })),
      saveDraft: (text) => {
        const id = uid()
        update((s) => ({ ...s, drafts: [{ id, text, createdAt: nowIso() }, ...s.drafts] }))
        return id
      },
      deleteDraft: (id) => update((s) => ({ ...s, drafts: s.drafts.filter((d) => d.id !== id) })),
      saveSearch: (q) => {
        const query = q.trim(); if (!query) return
        update((s) => ({ ...s, savedSearches: [query, ...s.savedSearches.filter((x) => x !== query)], recentSearches: [query, ...s.recentSearches.filter((x) => x !== query)].slice(0, 10) }))
      },
      removeSavedSearch: (q) => update((s) => ({ ...s, savedSearches: s.savedSearches.filter((x) => x !== q) })),
      setLanguage: (lang) => update((s) => ({ ...s, language: lang })),
      setTextSize: (size) => update((s) => ({ ...s, textSize: size })),
      setTimezone: (tz) => update((s) => ({ ...s, timezone: tz })),
      setQuietHours: (patch) => update((s) => ({ ...s, quietHours: { ...s.quietHours, ...patch } })),
      toggleMutedCategory: (cat) => update((s) => ({ ...s, mutedCategories: s.mutedCategories.includes(cat) ? s.mutedCategories.filter((x) => x !== cat) : [...s.mutedCategories, cat] })),
      sendFollowRequest: (userId) => {
        const m = needMe(); if (!m || m.id === userId) return
        const target = stateRef.current.users.find((u) => u.id === userId)
        if (!target) return
        if (m.following.includes(userId)) { pushToast({ title: 'Already following', kind: 'info' }); return }
        if (stateRef.current.followRequests.some((r) => r.fromId === m.id && r.toId === userId && r.status === 'pending')) { pushToast({ title: 'Follow request already sent', kind: 'info' }); return }
        if (target.privacy.profilePublic) {
          update((s) => ({
            ...s,
            users: s.users.map((u) => {
              if (u.id === m.id) return { ...u, following: [...new Set([...u.following, userId])] }
              if (u.id === userId) return { ...u, followers: [...new Set([...u.followers, m.id])] }
              return u
            }),
          }))
          pushToast({ title: `Following ${target.displayName}`, kind: 'success' })
          return
        }
        const req: FollowRequest = { id: uid(), fromId: m.id, toId: userId, status: 'pending' }
        update((s) => ({ ...s, followRequests: [req, ...s.followRequests] }))
        notify({ kind: 'follow', title: `${m.displayName} wants to follow you`, body: 'Approve or decline the follow request.', actorId: m.id }, userId)
        pushToast({ title: 'Follow request sent', body: `${target.displayName} has a private profile.`, kind: 'success' })
      },
      decideFollowRequest: (id, approved) => {
        const req = stateRef.current.followRequests.find((r) => r.id === id)
        if (!req) return
        update((s) => ({
          ...s,
          followRequests: s.followRequests.map((r) => (r.id === id ? { ...r, status: approved ? 'approved' as const : 'declined' as const } : r)),
          users: approved
            ? s.users.map((u) => {
                if (u.id === req.fromId) return { ...u, following: [...new Set([...u.following, req.toId])] }
                if (u.id === req.toId) return { ...u, followers: [...new Set([...u.followers, req.fromId])] }
                return u
              })
            : s.users,
        }))
        if (approved) notify({ kind: 'follow', title: 'Your follow request was approved', body: '', actorId: req.toId }, req.fromId)
        pushToast({ title: approved ? 'Follow request approved' : 'Follow request declined', kind: approved ? 'success' : 'info' })
      },
      removeFollower: (userId) => {
        const m = needMe(); if (!m) return
        update((s) => ({
          ...s,
          users: s.users.map((u) => {
            if (u.id === m.id) return { ...u, followers: u.followers.filter((x) => x !== userId) }
            if (u.id === userId) return { ...u, following: u.following.filter((x) => x !== m.id) }
            return u
          }),
        }))
        pushToast({ title: 'Follower removed', kind: 'info' })
      },
      exportMyData: () => {
        const m = needMe()
        const cur = stateRef.current
        const data = {
          exportedAt: nowIso(),
          user: m ?? null,
          posts: cur.posts.filter((p) => p.authorId === m?.id),
          messages: cur.messages.filter((x) => x.senderId === m?.id),
          articles: cur.articles.filter((a) => a.authorId === m?.id),
        }
        return JSON.stringify(data, null, 2)
      },
      submitContact: (name, email, subject, body) => {
        update((s) => ({ ...s, contactMessages: [{ id: uid(), name, email, subject, body, createdAt: nowIso() }, ...s.contactMessages] }))
        pushToast({ title: 'Message sent', body: 'Thanks — we will get back to you.', kind: 'success' })
      },

      // ---- admin extras ----
      setAdminRole: (userId, role) => {
        adminAction('set_role', `${userId} -> ${role}`)
        update((s) => ({ ...s, users: s.users.map((u) => (u.id === userId ? { ...u, role } : u)) }))
      },
      adminSetPlanPrice: (planId, price) => {
        adminAction('set_plan_price', `${planId} -> $${price}/mo`)
        update((s) => ({ ...s, plans: s.plans.map((p) => (p.id === planId ? { ...p, priceMonthly: price } : p)) }))
        pushToast({ title: 'Plan price updated', kind: 'success' })
      },

      resetDemoData: () => {
        localStorage.removeItem(STORAGE_KEY)
        setState(buildSeed())
      },
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, me, uiToasts, pushToast, dismissToast, notify, adminAction, aiKey, update])

  return <StoreCtx.Provider value={api}>{children}</StoreCtx.Provider>
}
