/**
 * MUSK API client — typed HTTP client + demo-mode data layer.
 *
 * Base URL: read from `import.meta.env.VITE_API_URL`. When it is unset the
 * client falls back to `''`, i.e. same-origin requests (`/api/...` against
 * whatever host serves the app — the Cloudflare Pages deployment in
 * production, the Vite dev server locally). There is NO hardcoded
 * localhost URL anywhere in this file.
 *
 * Two layers live here:
 * 1. `api` — the real HTTP client. Every method is typed against the
 *    shared contracts in `../../worker/src/contracts.ts` (the single
 *    source of truth both the frontend and the Worker import). It sends
 *    a Bearer token when one is stored (see `setSessionToken`).
 * 2. `demoFetch*` — async wrappers over the local demo data (the context
 *    store state / seed). The TanStack Query hooks in `./queries.ts` use
 *    these as their queryFn source until the live Worker endpoints return
 *    real data, so reads already go through a real async boundary with
 *    loading and error states instead of reading the store synchronously.
 *
 * The demo wrappers take the state snapshot as an argument (they never
 * import the store) so they stay pure and testable.
 */

import type {
  AddCallRequest,
  AddFileRequest,
  AddTaskRequest,
  AdminOverviewResponse,
  AdminUserListParams,
  AiAssistRequest,
  AiAssistResponse,
  AiChatRequest,
  AiChatResponse,
  AiSettingsResponse,
  ApiRoute,
  AuditLogResponse,
  BusinessAnnouncementRequest,
  ChangePasswordRequest,
  CreateArticleRequest,
  CreateBusinessRequest,
  CreateChannelRequest,
  CreateCollectionRequest,
  CreateCommentRequest,
  CreateCommunityRequest,
  CreateDmRequest,
  CreateEventRequest,
  CreateGroupRequest,
  CreateListRequest,
  CreateMomentRequest,
  CreateNotificationRequest,
  CreatePostRequest,
  CreateProjectRequest,
  CreateRoomRequest,
  CreateTeamRequest,
  CreateTicketRequest,
  DecideFollowRequestRequest,
  DecideVerificationRequest,
  EditMessageRequest,
  FeedParams,
  FollowActionResponse,
  FollowRequestBody,
  FollowRequestsResponse,
  ForwardMessageRequest,
  GenerateApiKeyRequest,
  GenerateApiKeyResponse,
  HealthResponse,
  InvoiceResponse,
  LoginRequest,
  LoginResponse,
  MediaUploadRequest,
  MoveTaskRequest,
  NotificationListParams,
  NotificationListResponse,
  NotificationPrefsRequest,
  PaginatedResponse,
  PlanResponse,
  PostResponse,
  PublishAnnouncementRequest,
  QuietHoursRequest,
  ReactMessageRequest,
  ReactPostRequest,
  RegisterDevAppRequest,
  RegisterDevAppResponse,
  RegisterRequest,
  RegisterResponse,
  ReportPostRequest,
  RequestPasswordResetRequest,
  RequestPasswordResetResponse,
  ResetPasswordRequest,
  ResolveReportRequest,
  RevokeSessionRequest,
  RoomChatRequest,
  SaveDraftRequest,
  SaveToCollectionRequest,
  SearchParams,
  SearchResponse,
  SelectPlanRequest,
  SendBroadcastRequest,
  SendMessageRequest,
  SessionResponse,
  SetFeatureFlagRequest,
  SetTicketStatusRequest,
  SubmitContactRequest,
  UpdateArticleRequest,
  UpdateBusinessRequest,
  UpdateProfileRequest,
  UpdateProjectNotesRequest,
  UserListParams,
  UserResponse,
  VerificationRequestBody,
  VerifyEmailRequest,
  VerifyEmailResponse,
  VotePollRequest,
} from '../../worker/src/contracts'
import type {
  AccountList,
  ApiKey,
  AppState,
  Article,
  BookmarkCollection,
  Bot,
  BroadcastChannel,
  Business,
  Channel,
  Community,
  Conversation,
  DevApp,
  FeatureFlags,
  ID,
  LiveRoom,
  MediaFile,
  Message,
  Moment,
  MuskEvent,
  MuskNotification,
  Post,
  Project,
  Report,
  SharedFile,
  SupportTicket,
  Team,
  User,
  Webhook,
} from './types'
import { getTrendingHashtags } from './trending'

export type { ApiRoute }

/* ------------------------------------------------------------------ */
/* Base URL + session token                                            */
/* ------------------------------------------------------------------ */

/**
 * API base URL. `VITE_API_URL` is set in the deployment environment
 * (e.g. the Cloudflare Pages project settings) to point at the Worker.
 * Unset → `''` → same-origin `/api/...` requests. Never localhost.
 */
const RAW_BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? ''
export const API_BASE_URL = RAW_BASE.replace(/\/+$/, '')

export function apiUrl(path: string): string {
  return `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`
}

const TOKEN_KEY = 'musk:session-token'

export function getSessionToken(): string | null {
  try {
    return sessionStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

export function setSessionToken(token: string | null): void {
  try {
    if (token) sessionStorage.setItem(TOKEN_KEY, token)
    else sessionStorage.removeItem(TOKEN_KEY)
  } catch {
    /* storage unavailable — requests just go out unauthenticated */
  }
}

/* ------------------------------------------------------------------ */
/* Transport                                                           */
/* ------------------------------------------------------------------ */

export class ApiError extends Error {
  status: number
  code?: string
  constructor(message: string, status: number, code?: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: unknown
  /** Query params — any object whose values stringify (undefined / null / '' are dropped). */
  params?: object
  /** Send the stored Bearer token. Defaults to true when a token exists. */
  auth?: boolean
}

function buildUrl(path: string, params?: RequestOptions['params']): string {
  const url = apiUrl(path)
  if (!params) return url
  const qs = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === '') continue
    qs.set(k, String(v))
  }
  const q = qs.toString()
  return q ? `${url}?${q}` : url
}

export async function request<T>(path: string, opts: RequestOptions = {}): Promise<T> {  const token = opts.auth === false ? null : getSessionToken()
  let res: Response
  try {
    res = await fetch(buildUrl(path, opts.params), {
      method: opts.method ?? 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    })
  } catch (err) {
    throw new ApiError(err instanceof Error ? `Network error: ${err.message}` : 'Network error', 0)
  }
  let payload: unknown = null
  try {
    payload = await res.json()
  } catch {
    payload = null
  }
  if (!res.ok) {
    const body = payload as { error?: string; code?: string } | null
    throw new ApiError(body?.error ?? `Request failed (${res.status})`, res.status, body?.code)
  }
  return payload as T
}

/* ------------------------------------------------------------------ */
/* API health probe — used to decide live vs offline (see uiStore).    */
/* GET /health with a 5s timeout; result cached for 60s; false on any  */
/* error (unreachable host, timeout, non-2xx, bad payload).            */
/* ------------------------------------------------------------------ */

let healthCache: { value: boolean; at: number } | null = null

export async function checkApiHealth(): Promise<boolean> {
  if (healthCache && Date.now() - healthCache.at < 60_000) return healthCache.value
  let ok = false
  try {
    const ctrl = new AbortController()
    const timer = window.setTimeout(() => ctrl.abort(), 5000)
    try {
      const res = await fetch(apiUrl('/health'), { signal: ctrl.signal })
      ok = res.ok
    } finally {
      window.clearTimeout(timer)
    }
  } catch {
    ok = false
  }
  healthCache = { value: ok, at: Date.now() }
  return ok
}

/** Test-only escape hatch: forget the cached health result. */
export function __resetHealthCacheForTests(): void {
  healthCache = null
}

/* ------------------------------------------------------------------ */
/* Typed endpoint client                                               */
/* ------------------------------------------------------------------ */

export const api = {
  health: () => request<HealthResponse>('/health', { auth: false }),

  auth: {
    login: (body: LoginRequest) => request<LoginResponse>('/api/auth/login', { method: 'POST', body, auth: false }),
    register: (body: RegisterRequest) => request<RegisterResponse>('/api/auth/register', { method: 'POST', body, auth: false }),
    requestPasswordReset: (body: RequestPasswordResetRequest) =>
      request<RequestPasswordResetResponse>('/api/auth/password-reset', { method: 'POST', body, auth: false }),
    resetPassword: (body: ResetPasswordRequest) => request<{ ok: boolean }>('/api/auth/password-reset/confirm', { method: 'POST', body, auth: false }),
    verifyEmail: (body: VerifyEmailRequest) => request<VerifyEmailResponse>('/api/auth/verify-email', { method: 'POST', body }),
    changePassword: (body: ChangePasswordRequest) => request<{ ok: boolean }>('/api/auth/change-password', { method: 'POST', body }),
    sessions: () => request<SessionResponse>('/api/auth/sessions'),
    revokeSession: (body: RevokeSessionRequest) => request<{ ok: boolean }>('/api/auth/sessions/revoke', { method: 'POST', body }),
    me: () => request<UserResponse>('/api/auth/me'),
  },

  users: {
    list: (params?: UserListParams) => request<PaginatedResponse<User>>('/api/users', { params }),
    get: (id: ID) => request<UserResponse>(`/api/users/${id}`),
    updateProfile: (body: UpdateProfileRequest) => request<UserResponse>('/api/users/me', { method: 'PATCH', body }),
    follow: (body: FollowRequestBody) => request<FollowActionResponse>('/api/users/follow', { method: 'POST', body }),
    unfollow: (userId: ID) => request<FollowActionResponse>(`/api/users/${userId}/follow`, { method: 'DELETE' }),
    followRequests: () => request<FollowRequestsResponse>('/api/users/follow-requests'),
    decideFollowRequest: (id: ID, body: DecideFollowRequestRequest) =>
      request<{ ok: boolean }>(`/api/users/follow-requests/${id}`, { method: 'POST', body }),
    removeFollower: (userId: ID) => request<{ ok: boolean }>(`/api/users/followers/${userId}`, { method: 'DELETE' }),
    block: (userId: ID) => request<{ ok: boolean }>(`/api/users/${userId}/block`, { method: 'POST' }),
    unblock: (userId: ID) => request<{ ok: boolean }>(`/api/users/${userId}/block`, { method: 'DELETE' }),
    requestVerification: (body: VerificationRequestBody) => request<{ ok: boolean }>('/api/users/verification', { method: 'POST', body }),
  },

  feed: {
    list: (params?: FeedParams) => request<PaginatedResponse<Post>>('/api/feed', { params, auth: false }),
  },

  posts: {
    list: (params?: FeedParams) => request<PaginatedResponse<Post>>('/api/posts', { params, auth: false }),
    get: (id: ID) => request<PostResponse>(`/api/posts/${id}`, { auth: false }),
    create: (body: CreatePostRequest) => request<PostResponse>('/api/posts', { method: 'POST', body }),
    like: (id: ID) => request<PostResponse>(`/api/posts/${id}/like`, { method: 'POST' }),
    react: (id: ID, body: ReactPostRequest) => request<PostResponse>(`/api/posts/${id}/react`, { method: 'POST', body }),
    comment: (id: ID, body: CreateCommentRequest) => request<PostResponse>(`/api/posts/${id}/comments`, { method: 'POST', body }),
    repost: (id: ID) => request<PostResponse>(`/api/posts/${id}/repost`, { method: 'POST' }),
    save: (id: ID) => request<PostResponse>(`/api/posts/${id}/save`, { method: 'POST' }),
    votePoll: (id: ID, body: VotePollRequest) => request<PostResponse>(`/api/posts/${id}/poll/vote`, { method: 'POST', body }),
    report: (id: ID, body: ReportPostRequest) => request<{ ok: boolean }>(`/api/posts/${id}/report`, { method: 'POST', body }),
    remove: (id: ID) => request<{ ok: boolean }>(`/api/posts/${id}`, { method: 'DELETE' }),
  },

  search: (params: SearchParams) => request<SearchResponse>('/api/search', { params }),

  messages: {
    conversations: () => request<PaginatedResponse<Conversation>>('/api/conversations'),
    list: (conversationId: ID, params?: { page?: number; limit?: number }) =>
      request<PaginatedResponse<Message>>(`/api/conversations/${conversationId}/messages`, { params }),
    send: (body: SendMessageRequest) => request<Message>('/api/messages', { method: 'POST', body }),
    edit: (id: ID, body: EditMessageRequest) => request<Message>(`/api/messages/${id}`, { method: 'PATCH', body }),
    remove: (id: ID) => request<{ ok: boolean }>(`/api/messages/${id}`, { method: 'DELETE' }),
    react: (id: ID, body: ReactMessageRequest) => request<Message>(`/api/messages/${id}/react`, { method: 'POST', body }),
    forward: (id: ID, body: ForwardMessageRequest) => request<Message>(`/api/messages/${id}/forward`, { method: 'POST', body }),
    createGroup: (body: CreateGroupRequest) => request<Conversation>('/api/conversations/group', { method: 'POST', body }),
    createDm: (body: CreateDmRequest) => request<Conversation>('/api/conversations/dm', { method: 'POST', body }),
    markRead: (id: ID) => request<{ ok: boolean }>(`/api/conversations/${id}/read`, { method: 'POST' }),
  },

  communities: {
    list: (params?: { q?: string; page?: number; limit?: number }) => request<PaginatedResponse<Community>>('/api/communities', { params, auth: false }),
    getById: (id: ID) => request<Community>(`/api/communities/${id}`, { auth: false }),
    create: (body: CreateCommunityRequest) => request<Community>('/api/communities', { method: 'POST', body }),
    join: (id: ID) => request<Community>(`/api/communities/${id}/join`, { method: 'POST' }),
    leave: (id: ID) => request<Community>(`/api/communities/${id}/leave`, { method: 'POST' }),
    createChannel: (communityId: ID, body: CreateChannelRequest) =>
      request<Channel>(`/api/communities/${communityId}/channels`, { method: 'POST', body }),
    removeMember: (communityId: ID, userId: ID) =>
      request<{ ok: boolean }>(`/api/communities/${communityId}/members/${userId}`, { method: 'DELETE' }),
  },

  channels: {
    list: (communityId: ID) => request<Channel[]>('/api/channels', { params: { communityId }, auth: false }),
  },

  live: {
    list: () => request<PaginatedResponse<LiveRoom>>('/api/live', { auth: false }),
    create: (body: CreateRoomRequest) => request<LiveRoom>('/api/live', { method: 'POST', body }),
    join: (id: ID) => request<LiveRoom>(`/api/live/${id}/join`, { method: 'POST' }),
    leave: (id: ID) => request<LiveRoom>(`/api/live/${id}/leave`, { method: 'POST' }),
    raiseHand: (id: ID) => request<LiveRoom>(`/api/live/${id}/raise-hand`, { method: 'POST' }),
    chat: (id: ID, body: RoomChatRequest) => request<LiveRoom>(`/api/live/${id}/chat`, { method: 'POST', body }),
  },

  moments: {
    list: () => request<Moment[]>('/api/moments', { auth: false }),
    create: (body: CreateMomentRequest) => request<Moment>('/api/moments', { method: 'POST', body }),
    remove: (id: ID) => request<{ ok: boolean }>(`/api/moments/${id}`, { method: 'DELETE' }),
  },

  articles: {
    list: (params?: { q?: string; page?: number; limit?: number }) => request<PaginatedResponse<Article>>('/api/articles', { params, auth: false }),
    get: (slug: string) => request<Article>(`/api/articles/${slug}`, { auth: false }),
    create: (body: CreateArticleRequest) => request<Article>('/api/articles', { method: 'POST', body }),
    update: (id: ID, body: UpdateArticleRequest) => request<Article>(`/api/articles/${id}`, { method: 'PATCH', body }),
    publish: (id: ID) => request<Article>(`/api/articles/${id}/publish`, { method: 'POST' }),
    remove: (id: ID) => request<{ ok: boolean }>(`/api/articles/${id}`, { method: 'DELETE' }),
    like: (id: ID) => request<Article>(`/api/articles/${id}/like`, { method: 'POST' }),
  },

  events: {
    list: (params?: { q?: string; page?: number; limit?: number }) => request<PaginatedResponse<MuskEvent>>('/api/events', { params, auth: false }),
    create: (body: CreateEventRequest) => request<MuskEvent>('/api/events', { method: 'POST', body }),
    rsvp: (id: ID) => request<MuskEvent>(`/api/events/${id}/rsvp`, { method: 'POST' }),
    cancelRsvp: (id: ID) => request<MuskEvent>(`/api/events/${id}/rsvp`, { method: 'DELETE' }),
    remove: (id: ID) => request<{ ok: boolean }>(`/api/events/${id}`, { method: 'DELETE' }),
  },

  workspaces: {
    teams: () => request<Team[]>('/api/workspace/teams'),
    createTeam: (body: CreateTeamRequest) => request<Team>('/api/workspace/teams', { method: 'POST', body }),
    createProject: (teamId: ID, body: CreateProjectRequest) => request<Project>(`/api/workspace/teams/${teamId}/projects`, { method: 'POST', body }),
    addTask: (projectId: ID, body: AddTaskRequest) => request<Project>(`/api/workspace/projects/${projectId}/tasks`, { method: 'POST', body }),
    moveTask: (projectId: ID, taskId: ID, body: MoveTaskRequest) =>
      request<Project>(`/api/workspace/projects/${projectId}/tasks/${taskId}`, { method: 'PATCH', body }),
    deleteTask: (projectId: ID, taskId: ID) => request<{ ok: boolean }>(`/api/workspace/projects/${projectId}/tasks/${taskId}`, { method: 'DELETE' }),
    addFile: (teamId: ID, body: AddFileRequest) => request<SharedFile>(`/api/workspace/teams/${teamId}/files`, { method: 'POST', body }),
    updateProjectNotes: (projectId: ID, body: UpdateProjectNotesRequest) =>
      request<Project>(`/api/workspace/projects/${projectId}/notes`, { method: 'PATCH', body }),
  },

  businesses: {
    list: (params?: { q?: string; page?: number; limit?: number }) => request<PaginatedResponse<Business>>('/api/businesses', { params, auth: false }),
    create: (body: CreateBusinessRequest) => request<Business>('/api/businesses', { method: 'POST', body }),
    update: (id: ID, body: UpdateBusinessRequest) => request<Business>(`/api/businesses/${id}`, { method: 'PATCH', body }),
    announce: (id: ID, body: BusinessAnnouncementRequest) => request<Business>(`/api/businesses/${id}/announcements`, { method: 'POST', body }),
    addTeamMember: (id: ID, userId: ID) => request<Business>(`/api/businesses/${id}/team/${userId}`, { method: 'POST' }),
  },

  ai: {
    chat: (body: AiChatRequest) => request<AiChatResponse>('/api/ai/chat', { method: 'POST', body }),
    assist: (body: AiAssistRequest) => request<AiAssistResponse>('/api/ai/assist', { method: 'POST', body }),
    settings: () => request<AiSettingsResponse>('/api/ai/settings'),
    updateSettings: (body: Partial<AiSettingsResponse>) => request<AiSettingsResponse>('/api/ai/settings', { method: 'PATCH', body }),
  },

  notifications: {
    list: (params?: NotificationListParams) => request<NotificationListResponse>('/api/notifications', { params }),
    create: (body: CreateNotificationRequest) => request<MuskNotification>('/api/notifications', { method: 'POST', body }),
    markRead: (id: ID) => request<MuskNotification>(`/api/notifications/${id}/read`, { method: 'POST' }),
    markAllRead: () => request<{ ok: boolean }>('/api/notifications/read-all', { method: 'POST' }),
    updatePrefs: (body: NotificationPrefsRequest) => request<{ ok: boolean }>('/api/notifications/prefs', { method: 'PATCH', body }),
    setQuietHours: (body: QuietHoursRequest) => request<{ ok: boolean }>('/api/notifications/quiet-hours', { method: 'POST', body }),
  },

  media: {
    list: () => request<MediaFile[]>('/api/media'),
    upload: (body: MediaUploadRequest) => request<MediaFile>('/api/media', { method: 'POST', body }),
    remove: (id: ID) => request<{ ok: boolean }>(`/api/media/${id}`, { method: 'DELETE' }),
  },

  developer: {
    apps: () => request<DevApp[]>('/api/developer/apps'),
    registerApp: (body: RegisterDevAppRequest) => request<RegisterDevAppResponse>('/api/developer/apps', { method: 'POST', body }),
    suspendApp: (id: ID) => request<DevApp>(`/api/developer/apps/${id}/suspend`, { method: 'POST' }),
    webhooks: (appId: ID) => request<Webhook[]>(`/api/developer/apps/${appId}/webhooks`),
    createWebhook: (body: { appId: ID; url: string; events: string[] }) => request<Webhook>('/api/developer/webhooks', { method: 'POST', body }),
    toggleWebhook: (id: ID) => request<Webhook>(`/api/developer/webhooks/${id}/toggle`, { method: 'POST' }),
    deleteWebhook: (id: ID) => request<{ ok: boolean }>(`/api/developer/webhooks/${id}`, { method: 'DELETE' }),
    bots: () => request<Bot[]>('/api/developer/bots'),
    installBot: (botId: ID, communityId: ID) => request<{ ok: boolean }>(`/api/developer/bots/${botId}/install`, { method: 'POST', body: { communityId } }),
    removeBot: (botId: ID, communityId: ID) => request<{ ok: boolean }>(`/api/developer/bots/${botId}/install/${communityId}`, { method: 'DELETE' }),
  },

  admin: {
    overview: () => request<AdminOverviewResponse>('/api/admin/overview'),
    users: (params?: AdminUserListParams) => request<PaginatedResponse<User>>('/api/admin/users', { params }),
    reports: (params?: { page?: number; limit?: number }) => request<PaginatedResponse<Report>>('/api/admin/reports', { params }),
    auditLog: (params?: { page?: number; limit?: number }) => request<AuditLogResponse>('/api/admin/audit-log', { params }),
    suspendUser: (userId: ID) => request<User>(`/api/admin/users/${userId}/suspend`, { method: 'POST' }),
    activateUser: (userId: ID) => request<User>(`/api/admin/users/${userId}/activate`, { method: 'POST' }),
    verifyUser: (userId: ID) => request<User>(`/api/admin/users/${userId}/verify`, { method: 'POST' }),
    setUserRole: (userId: ID, role: User['role']) => request<User>(`/api/admin/users/${userId}/role`, { method: 'POST', body: { role } }),
    resolveReport: (reportId: ID, outcome: 'resolved' | 'dismissed') =>
      request<Report>(`/api/admin/reports/${reportId}/resolve`, { method: 'POST', body: { outcome } }),
    removePost: (postId: ID) => request<{ ok: boolean }>(`/api/admin/posts/${postId}`, { method: 'DELETE' }),
    decideVerification: (requestId: ID, body: DecideVerificationRequest) =>
      request<{ ok: boolean }>(`/api/admin/verifications/${requestId}`, { method: 'POST', body }),
    publishAnnouncement: (body: PublishAnnouncementRequest) => request<{ ok: boolean }>('/api/admin/announcements', { method: 'POST', body }),
    sendBroadcast: (body: SendBroadcastRequest) => request<{ ok: boolean }>('/api/admin/broadcast', { method: 'POST', body }),
    generateApiKey: (body: GenerateApiKeyRequest) => request<GenerateApiKeyResponse>('/api/admin/api-keys', { method: 'POST', body }),
    revokeApiKey: (id: ID) => request<{ ok: boolean }>(`/api/admin/api-keys/${id}`, { method: 'DELETE' }),
    apiKeys: () => request<ApiKey[]>('/api/admin/api-keys'),
    featureFlags: () => request<FeatureFlags>('/api/admin/feature-flags'),
    setFeatureFlag: (key: keyof FeatureFlags, body: SetFeatureFlagRequest) =>
      request<FeatureFlags>(`/api/admin/feature-flags/${key}`, { method: 'PATCH', body }),
    setPlanPrice: (planId: string, price: number) => request<{ ok: boolean }>(`/api/admin/plans/${planId}/price`, { method: 'POST', body: { price } }),
  },

  billing: {
    plans: () => request<PlanResponse>('/api/billing/plans', { auth: false }),
    selectPlan: (body: SelectPlanRequest) => request<{ ok: boolean }>('/api/billing/plan', { method: 'POST', body }),
    invoices: () => request<InvoiceResponse[]>('/api/billing/invoices'),
  },

  lists: {
    list: () => request<AccountList[]>('/api/lists'),
    create: (body: CreateListRequest) => request<AccountList>('/api/lists', { method: 'POST', body }),
    addUser: (listId: ID, userId: ID) => request<AccountList>(`/api/lists/${listId}/members/${userId}`, { method: 'POST' }),
    removeUser: (listId: ID, userId: ID) => request<AccountList>(`/api/lists/${listId}/members/${userId}`, { method: 'DELETE' }),
    remove: (listId: ID) => request<{ ok: boolean }>(`/api/lists/${listId}`, { method: 'DELETE' }),
  },

  collections: {
    list: () => request<BookmarkCollection[]>('/api/collections'),
    create: (body: CreateCollectionRequest) => request<BookmarkCollection>('/api/collections', { method: 'POST', body }),
    save: (collectionId: ID, body: SaveToCollectionRequest) =>
      request<BookmarkCollection>(`/api/collections/${collectionId}/items`, { method: 'POST', body }),
    remove: (collectionId: ID) => request<{ ok: boolean }>(`/api/collections/${collectionId}`, { method: 'DELETE' }),
  },

  calls: {
    list: () => request<{ id: ID; peerId: ID; kind: 'audio' | 'video'; direction: 'in' | 'out'; durationSec: number; missed: boolean; createdAt: string }[]>('/api/calls'),
    add: (body: AddCallRequest) => request<{ ok: boolean }>('/api/calls', { method: 'POST', body }),
  },

  tickets: {
    list: () => request<SupportTicket[]>('/api/tickets'),
    create: (body: CreateTicketRequest) => request<SupportTicket>('/api/tickets', { method: 'POST', body }),
    reply: (id: ID, body: { text: string }) => request<SupportTicket>(`/api/tickets/${id}/replies`, { method: 'POST', body }),
    setStatus: (id: ID, body: SetTicketStatusRequest) => request<SupportTicket>(`/api/tickets/${id}/status`, { method: 'PATCH', body }),
  },

  drafts: {
    save: (body: SaveDraftRequest) => request<{ id: ID }>('/api/drafts', { method: 'POST', body }),
    remove: (id: ID) => request<{ ok: boolean }>(`/api/drafts/${id}`, { method: 'DELETE' }),
  },

  contact: (body: SubmitContactRequest) => request<{ ok: boolean }>('/api/contact', { method: 'POST', body, auth: false }),

  push: {
    /** Register this device's Web Push subscription. Auth required. */
    subscribe: (subscription: unknown) =>
      request<{ ok: boolean }>('/api/v1/push/subscriptions', { method: 'POST', body: { subscription } }),
    /** Remove a subscription server-side (by endpoint). Auth required. */
    unsubscribe: (endpoint: string) =>
      request<{ ok: boolean }>('/api/v1/push/subscriptions', { method: 'DELETE', body: { endpoint } }),
  },
}

/* ------------------------------------------------------------------ */
/* Demo-mode data layer — async wrappers over the local store state.   */
/* Used as the queryFn source by ./queries.ts until the live Worker    */
/* serves these reads. Each wrapper takes a state snapshot so it stays */
/* pure; the hooks pass the current snapshot and refetch when the      */
/* snapshot signature changes.                                         */
/* ------------------------------------------------------------------ */

/** Simulated network latency so loading states are real, not instant. */
const demoDelay = (ms = 250) => new Promise<void>((resolve) => setTimeout(resolve, ms))

export interface FeedQueryOptions {
  tab?: 'foryou' | 'following' | 'communities' | 'latest' | 'media' | 'popular'
  q?: string
  /** The signed-in user — needed for the `following` tab. */
  meId?: ID | null
  /** Post ids the local composer attached extra media/meta to. */
  mediaPostIds?: Set<ID>
}

export async function demoFetchFeed(state: AppState, opts: FeedQueryOptions = {}): Promise<Post[]> {
  await demoDelay()
  let list = [...state.posts].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))
  const me = opts.meId ? state.users.find((u) => u.id === opts.meId) : undefined
  if (opts.tab === 'following' && me) list = list.filter((p) => p.authorId === me.id || me.following.includes(p.authorId))
  if (opts.tab === 'communities') list = list.filter((p) => !!p.communityId)
  if (opts.tab === 'media') {
    list = list.filter((p) => !!p.imageUrl || (p.mediaUrls?.length ?? 0) > 0 || (opts.mediaPostIds?.has(p.id) ?? false))
  }
  if (opts.tab === 'popular') list = [...list].sort((a, b) => b.likes.length + b.reposts.length * 2 - (a.likes.length + a.reposts.length * 2))
  if (opts.q) {
    const needle = opts.q.toLowerCase()
    list = list.filter((p) => {
      const author = state.users.find((u) => u.id === p.authorId)
      return p.text.toLowerCase().includes(needle) || author?.displayName.toLowerCase().includes(needle) || author?.username.toLowerCase().includes(needle)
    })
  }
  return list
}

export interface SearchQueryFilters {
  date?: 'any' | 'today' | 'week' | 'month'
  sort?: 'relevance' | 'popular' | 'recent'
  media?: 'any' | 'image' | 'none'
  authorId?: string
  communityId?: string
}

export async function demoSearch(state: AppState, query: string, filters: SearchQueryFilters = {}): Promise<SearchResponse> {
  await demoDelay()
  const q = query.trim().toLowerCase()
  if (!q) return { people: [], posts: [], communities: [], articles: [], events: [], businesses: [], hashtags: [] }
  const has = (s: string | undefined) => (s ?? '').toLowerCase().includes(q)
  const inDateRange = (iso: string) => {
    if (!filters.date || filters.date === 'any') return true
    const age = Date.now() - new Date(iso).getTime()
    if (filters.date === 'today') return age < 86400000
    if (filters.date === 'week') return age < 7 * 86400000
    return age < 30 * 86400000
  }
  const people: User[] = state.users.filter((u) => has(u.displayName) || has(u.username) || has(u.bio) || has(u.email))
  let posts: Post[] = state.posts.filter(
    (p) =>
      has(p.text) ||
      p.comments.some((c) => has(c.text)) ||
      (p.text.match(/#([\p{L}\p{N}_-]+)/gu) ?? []).some((t) => t.toLowerCase().includes(q)),
  )
  if (filters.authorId) posts = posts.filter((p) => p.authorId === filters.authorId)
  if (filters.communityId) posts = posts.filter((p) => p.communityId === filters.communityId)
  if (filters.media === 'image') posts = posts.filter((p) => p.imageUrl || (p.mediaUrls?.length ?? 0) > 0)
  if (filters.media === 'none') posts = posts.filter((p) => !p.imageUrl && (p.mediaUrls?.length ?? 0) === 0)
  posts = posts.filter((p) => inDateRange(p.createdAt))
  if (filters.sort === 'popular') posts = [...posts].sort((a, b) => b.likes.length + b.comments.length - (a.likes.length + a.comments.length))
  else if (filters.sort === 'recent') posts = [...posts].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const communities: Community[] = state.communities.filter(
    (c) => has(c.name) || has(c.description) || has(c.category) || c.channels.some((ch) => has(ch.name) || has(ch.description)),
  )
  const articles: Article[] = state.articles.filter(
    (a) => a.status === 'published' && (has(a.title) || has(a.excerpt) || has(a.body) || a.tags.some((t) => has(t))),
  )
  const events: MuskEvent[] = state.events.filter((e) => has(e.title) || has(e.description) || has(e.location))
  const businesses: Business[] = state.businesses.filter((b) => has(b.name) || has(b.description) || has(b.category))
  // Hashtags come from the ONE shared derivation (src/lib/trending.ts) so
  // Search, Explore, the Layout rail and Feed all agree on what counts as
  // a trending tag — here filtered to tags matching the query.
  const needle = q.replace(/^#/, '')
  const hashtags = getTrendingHashtags(state.posts, 100)
    .map((t) => t.tag.slice(1))
    .filter((t) => t.includes(needle))
  return { people, posts, communities, articles, events, businesses, hashtags }
}

export async function demoFetchNotifications(state: AppState, userId: ID | null): Promise<MuskNotification[]> {
  await demoDelay()
  if (!userId) return []
  return state.notifications
    .filter((n) => n.userId === userId)
    .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))
}

export async function demoFetchCommunities(state: AppState, q?: string): Promise<Community[]> {
  await demoDelay()
  const needle = (q ?? '').trim().toLowerCase()
  const list = [...state.communities].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  if (!needle) return list
  return list.filter(
    (c) => c.name.toLowerCase().includes(needle) || c.description.toLowerCase().includes(needle) || c.category.toLowerCase().includes(needle),
  )
}

export async function demoFetchArticles(state: AppState, q?: string): Promise<Article[]> {
  await demoDelay()
  const needle = (q ?? '').trim().toLowerCase()
  const list = [...state.articles].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  if (!needle) return list
  return list.filter(
    (a) =>
      a.title.toLowerCase().includes(needle) ||
      a.excerpt.toLowerCase().includes(needle) ||
      a.body.toLowerCase().includes(needle) ||
      a.tags.some((t) => t.toLowerCase().includes(needle)),
  )
}

export async function demoFetchEvents(state: AppState, q?: string): Promise<MuskEvent[]> {
  await demoDelay()
  const needle = (q ?? '').trim().toLowerCase()
  const list = [...state.events].sort((a, b) => a.startAt.localeCompare(b.startAt))
  if (!needle) return list
  return list.filter(
    (e) => e.title.toLowerCase().includes(needle) || e.description.toLowerCase().includes(needle) || (e.location ?? '').toLowerCase().includes(needle),
  )
}
