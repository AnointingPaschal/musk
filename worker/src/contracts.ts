/**
 * MUSK API contracts — the single shared source of truth for request and
 * response shapes between the frontend (`src/lib/api.ts`) and the Worker
 * (`worker/src/index.ts`).
 *
 * This file is intentionally type-only (plus one small route table): it
 * compiles under both the app tsconfig (`src`, DOM lib) and the worker
 * tsconfig (`worker`, ES2022 lib, no DOM), so it must not use any DOM or
 * Node types. Domain entities come from `src/lib/types.ts` via `import
 * type` — those imports are erased at compile time, so the Worker bundle
 * never pulls in frontend code.
 *
 * Versioning: `API_VERSION` is the contract version. The Worker reports
 * the same version at `GET /health`. Bump it whenever a request/response
 * shape changes in a backwards-incompatible way, and keep the old shape
 * working under the previous version until clients have moved.
 */

import type {
  AccountList,
  ApiKey,
  Article,
  AuditLogEntry,
  BookmarkCollection,
  Bot,
  BroadcastChannel,
  Business,
  Channel,
  Community,
  Conversation,
  DevApp,
  FeatureFlags,
  FollowRequest,
  ID,
  Invoice,
  LiveRoom,
  MediaFile,
  Message,
  Moment,
  MuskEvent,
  MuskNotification,
  Post,
  Project,
  Report,
  SessionInfo,
  SharedFile,
  SubscriptionPlan,
  SupportTicket,
  Team,
  User,
  Webhook,
} from '../../src/lib/types'

export const API_VERSION = '1.0.0'

/* ------------------------------------------------------------------ */
/* Envelope                                                            */
/* ------------------------------------------------------------------ */

export interface ApiResponse<T> {
  ok: true
  data: T
}

export interface ApiErrorBody {
  ok: false
  error: string
  code?: string
}

export interface PaginationParams {
  page?: number
  limit?: number
}

export interface PaginatedResponse<T> {
  ok: true
  data: T[]
  page: number
  limit: number
  total: number
}

/* ------------------------------------------------------------------ */
/* Auth                                                                */
/* ------------------------------------------------------------------ */

export interface SessionUser {
  id: ID
  username: string
  email: string
  role: User['role']
}

export interface LoginRequest {
  email: string
  password: string
}

export interface LoginResponse {
  user: SessionUser
  token: string
  expiresAt: string
}

export interface RegisterRequest {
  displayName: string
  username: string
  email: string
  password: string
}

export type RegisterResponse = LoginResponse & { verifyCode?: string }

export interface RequestPasswordResetRequest {
  email: string
}

export interface RequestPasswordResetResponse {
  sent: boolean
  /** Demo/dev only — never returned in production. */
  code?: string
}

export interface ResetPasswordRequest {
  email: string
  code: string
  password: string
}

export interface VerifyEmailRequest {
  email: string
  code: string
}

export interface VerifyEmailResponse {
  verified: boolean
}

export interface ChangePasswordRequest {
  currentPassword: string
  newPassword: string
}

export interface SessionResponse {
  sessions: SessionInfo[]
}

export interface RevokeSessionRequest {
  sessionId: ID
}

/* ------------------------------------------------------------------ */
/* Users                                                               */
/* ------------------------------------------------------------------ */

export interface UpdateProfileRequest {
  displayName?: string
  bio?: string
  avatarUrl?: string
  avatarColor?: string
  privacy?: Partial<User['privacy']>
}

export type UserResponse = User

export interface UserListParams extends PaginationParams {
  q?: string
  role?: User['role']
  status?: User['status']
}

export interface FollowRequestBody {
  userId: ID
}

export interface FollowActionResponse {
  following: boolean
}

export interface FollowRequestsResponse {
  incoming: FollowRequest[]
  outgoing: FollowRequest[]
}

export interface DecideFollowRequestRequest {
  approved: boolean
}

export interface VerificationRequestBody {
  kind: 'user' | 'business'
  businessId?: ID
}

export interface SetUserRoleRequest {
  role: User['role']
}

/* ------------------------------------------------------------------ */
/* Posts & comments                                                    */
/* ------------------------------------------------------------------ */

export interface FeedParams extends PaginationParams {
  tab?: 'foryou' | 'following' | 'communities' | 'latest' | 'media' | 'popular'
  q?: string
  authorId?: ID
  communityId?: ID
}

export type FeedResponse = PaginatedResponse<Post>

export interface CreatePostRequest {
  text: string
  imageUrl?: string
  communityId?: ID
  channelId?: ID
  poll?: Post['poll']
  audience?: Post['audience']
  scheduledAt?: string
}

export type PostResponse = Post

export interface CreateCommentRequest {
  text: string
}

export interface ReactPostRequest {
  emoji: string
}

export interface VotePollRequest {
  optionId: ID
}

export interface ReportPostRequest {
  reason: string
}

/* ------------------------------------------------------------------ */
/* Search                                                              */
/* ------------------------------------------------------------------ */

export interface SearchParams extends PaginationParams {
  q: string
  date?: 'any' | 'today' | 'week' | 'month'
  sort?: 'relevance' | 'popular' | 'recent'
  media?: 'any' | 'image' | 'none'
  authorId?: ID
  communityId?: ID
}

export interface SearchResponse {
  people: User[]
  posts: Post[]
  communities: Community[]
  articles: Article[]
  events: MuskEvent[]
  businesses: Business[]
  hashtags: string[]
}

/* ------------------------------------------------------------------ */
/* Messages                                                            */
/* ------------------------------------------------------------------ */

export interface SendMessageRequest {
  conversationId: ID
  text: string
  kind?: Message['kind']
  attachmentUrl?: string
  attachmentName?: string
  voiceDurationSec?: number
  replyToId?: ID
}

export type MessageResponse = Message

export type ConversationListResponse = PaginatedResponse<Conversation>

export interface CreateGroupRequest {
  name: string
  memberIds: ID[]
}

export interface CreateDmRequest {
  userId: ID
}

export interface EditMessageRequest {
  text: string
}

export interface ReactMessageRequest {
  emoji: string
}

export interface ForwardMessageRequest {
  conversationId: ID
}

/* ------------------------------------------------------------------ */
/* Communities & channels                                              */
/* ------------------------------------------------------------------ */

export interface CreateCommunityRequest {
  name: string
  description: string
  category: string
}

export type CommunityResponse = Community

export interface CreateChannelRequest {
  name: string
  type: 'text' | 'announcement'
}

export interface RemoveMemberRequest {
  userId: ID
}

/* ------------------------------------------------------------------ */
/* Live                                                                */
/* ------------------------------------------------------------------ */

export interface CreateRoomRequest {
  title: string
  kind: 'audio' | 'video'
  topic: string
  scheduledAt?: string
}

export type LiveRoomResponse = LiveRoom

export interface RoomChatRequest {
  text: string
}

/* ------------------------------------------------------------------ */
/* Moments                                                             */
/* ------------------------------------------------------------------ */

export interface CreateMomentRequest {
  text?: string
  imageUrl?: string
  audience: Moment['audience']
}

/* ------------------------------------------------------------------ */
/* Articles                                                            */
/* ------------------------------------------------------------------ */

export interface CreateArticleRequest {
  title: string
  body: string
  excerpt?: string
  tags?: string[]
  coverUrl?: string
  status?: Article['status']
  scheduledAt?: string
}

export interface UpdateArticleRequest {
  title?: string
  body?: string
  excerpt?: string
  tags?: string[]
  coverUrl?: string
  status?: Article['status']
  scheduledAt?: string
}

/* ------------------------------------------------------------------ */
/* Events                                                              */
/* ------------------------------------------------------------------ */

export interface CreateEventRequest {
  title: string
  startAt: string
  endAt: string
  description?: string
  coverUrl?: string
  communityId?: ID
  timezone?: string
  location?: string
  online?: boolean
}

/* ------------------------------------------------------------------ */
/* Workspaces                                                          */
/* ------------------------------------------------------------------ */

export interface CreateTeamRequest {
  name: string
  description: string
}

export type TeamResponse = Team

export interface CreateProjectRequest {
  name: string
  description: string
}

export type ProjectResponse = Project

export interface AddTaskRequest {
  title: string
  assigneeId?: ID
}

export interface MoveTaskRequest {
  status: 'todo' | 'doing' | 'done'
}

export interface AddFileRequest {
  name: string
  size: string
  type: string
}

export interface UpdateProjectNotesRequest {
  notes: string
}

/* ------------------------------------------------------------------ */
/* Businesses                                                          */
/* ------------------------------------------------------------------ */

export interface CreateBusinessRequest {
  name: string
  category: string
  description: string
}

export interface UpdateBusinessRequest {
  name?: string
  category?: string
  description?: string
}

export interface BusinessAnnouncementRequest {
  title: string
  body: string
}

export interface AddBusinessTeamMemberRequest {
  userId: ID
}

/* ------------------------------------------------------------------ */
/* AI                                                                  */
/* ------------------------------------------------------------------ */

export interface AiChatMessage {
  role: 'user' | 'assistant' | 'system'
  content: string
}

export interface AiChatRequest {
  messages: AiChatMessage[]
  model?: string
  temperature?: number
}

export interface AiChatResponse {
  reply: string
  model: string
}

export interface AiAssistRequest {
  task: 'summary' | 'rewrite' | 'translate'
  text: string
  style?: 'improve' | 'shorten' | 'expand'
  targetLang?: 'es' | 'fr' | 'de'
}

export interface AiAssistResponse {
  result: string
}

export interface AiSettingsResponse {
  defaultModel: string
  models: string[]
  enabled: boolean
  temperature: number
}

/* ------------------------------------------------------------------ */
/* Notifications                                                       */
/* ------------------------------------------------------------------ */

export interface NotificationListParams extends PaginationParams {
  unreadOnly?: boolean
  kind?: MuskNotification['kind']
}

export type NotificationListResponse = PaginatedResponse<MuskNotification>

export interface CreateNotificationRequest {
  userId?: ID
  kind: MuskNotification['kind']
  title: string
  body: string
  actorId?: ID
}

export interface NotificationPrefsRequest {
  likes?: boolean
  follows?: boolean
  messages?: boolean
  mentions?: boolean
  announcements?: boolean
  live?: boolean
}

export interface QuietHoursRequest {
  enabled: boolean
  start: string
  end: string
}

/* ------------------------------------------------------------------ */
/* Media                                                               */
/* ------------------------------------------------------------------ */

export interface MediaUploadRequest {
  name: string
  kind: MediaFile['kind']
  sizeBytes: number
  /** R2 key / public URL once the upload is stored. */
  url?: string
}

export type MediaFileResponse = MediaFile

/* ------------------------------------------------------------------ */
/* Developer                                                           */
/* ------------------------------------------------------------------ */

export interface RegisterDevAppRequest {
  name: string
  description: string
  redirectUris: string[]
  scopes: string[]
}

export interface RegisterDevAppResponse {
  app: DevApp
  /** Shown once — never stored or returned again. */
  clientSecret?: string
}

export interface CreateWebhookRequest {
  appId: ID
  url: string
  events: string[]
}

export type WebhookResponse = Webhook

export interface InstallBotRequest {
  communityId: ID
}

/* ------------------------------------------------------------------ */
/* Admin                                                               */
/* ------------------------------------------------------------------ */

export interface AdminOverviewResponse {
  users: number
  posts: number
  reportsOpen: number
  revenueMonthly: number
  activeSubscribers: number
}

export interface AdminUserListParams extends PaginationParams {
  q?: string
  role?: User['role']
  status?: User['status']
}

export interface ResolveReportRequest {
  outcome: 'resolved' | 'dismissed'
}

export interface DecideVerificationRequest {
  approved: boolean
}

export interface PublishAnnouncementRequest {
  title: string
  body: string
}

export interface GenerateApiKeyRequest {
  name: string
}

export interface GenerateApiKeyResponse {
  id: ID
  name: string
  prefix: string
  /** Plaintext key, returned ONCE — show it, never persist it. */
  secret: string
  createdAt: string
}

export interface SetFeatureFlagRequest {
  value: boolean
}

export interface FeatureFlagsResponse {
  flags: FeatureFlags
}

export interface SendBroadcastRequest {
  title: string
  body: string
}

export interface AdminSetPlanPriceRequest {
  price: number
}

export type AuditLogResponse = PaginatedResponse<AuditLogEntry>

/* ------------------------------------------------------------------ */
/* Billing                                                             */
/* ------------------------------------------------------------------ */

export interface PlanResponse {
  plans: SubscriptionPlan[]
}

export interface SelectPlanRequest {
  planId: string
}

export interface CreateInvoiceRequest {
  userId: ID
  planId: string
  amount: number
  status: Invoice['status']
}

export type InvoiceResponse = Invoice

/* ------------------------------------------------------------------ */
/* Misc (lists, collections, calls, support, drafts)                   */
/* ------------------------------------------------------------------ */

export interface CreateListRequest {
  name: string
  description: string
  isPublic: boolean
}

export type AccountListResponse = AccountList

export interface CreateCollectionRequest {
  name: string
}

export type BookmarkCollectionResponse = BookmarkCollection

export interface SaveToCollectionRequest {
  postId?: ID
  articleId?: ID
}

export interface AddCallRequest {
  peerId: ID
  kind: 'audio' | 'video'
  direction: 'in' | 'out'
  durationSec: number
  missed: boolean
}

export interface CreateTicketRequest {
  subject: string
  category: string
  body: string
}

export type SupportTicketResponse = SupportTicket

export interface ReplyTicketRequest {
  text: string
}

export interface SetTicketStatusRequest {
  status: SupportTicket['status']
}

export interface SaveDraftRequest {
  text: string
}

export interface SubmitContactRequest {
  name: string
  email: string
  subject: string
  body: string
}

export interface HealthResponse {
  ok: boolean
  status: 'ok'
  version: string
  time: string
}

/* ------------------------------------------------------------------ */
/* Route table — mirrors `worker/src/index.ts` (DOCS) and the Worker's */
/* fetch handler. Keep this list in sync when a route is added there.  */
/* ------------------------------------------------------------------ */

export type AuthKind = 'public' | 'bearer' | 'admin'

export interface ApiRoute {
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  path: string
  auth: AuthKind
}

export const API_ROUTES: ApiRoute[] = [
  { method: 'GET', path: '/health', auth: 'public' },
  { method: 'GET', path: '/api/health', auth: 'public' },
  { method: 'GET', path: '/api/docs', auth: 'public' },
  { method: 'GET', path: '/api/feed', auth: 'public' },
  { method: 'GET', path: '/api/conversations', auth: 'bearer' },
  { method: 'POST', path: '/api/messages', auth: 'bearer' },
  { method: 'GET', path: '/api/posts', auth: 'public' },
  { method: 'POST', path: '/api/posts', auth: 'bearer' },
  { method: 'GET', path: '/api/communities', auth: 'public' },
  { method: 'POST', path: '/api/communities', auth: 'bearer' },
  { method: 'GET', path: '/api/live', auth: 'public' },
  { method: 'GET', path: '/api/notifications', auth: 'bearer' },
  { method: 'GET', path: '/api/articles', auth: 'public' },
  { method: 'POST', path: '/api/articles', auth: 'bearer' },
  { method: 'GET', path: '/api/events', auth: 'public' },
  { method: 'POST', path: '/api/events', auth: 'bearer' },
  { method: 'GET', path: '/api/channels', auth: 'public' },
  { method: 'POST', path: '/api/channels', auth: 'bearer' },
  { method: 'GET', path: '/api/developer/apps', auth: 'bearer' },
  { method: 'POST', path: '/api/developer/apps', auth: 'bearer' },
  { method: 'POST', path: '/api/developer/apps/:id/suspend', auth: 'bearer' },
  { method: 'GET', path: '/api/tickets', auth: 'bearer' },
  { method: 'POST', path: '/api/tickets', auth: 'bearer' },
  { method: 'POST', path: '/api/tickets/:id/replies', auth: 'bearer' },
  { method: 'GET', path: '/api/media', auth: 'bearer' },
  { method: 'POST', path: '/api/media', auth: 'bearer' },
  { method: 'GET', path: '/api/admin/overview', auth: 'admin' },
  { method: 'GET', path: '/api/admin/users', auth: 'admin' },
  { method: 'GET', path: '/api/admin/reports', auth: 'admin' },
  { method: 'POST', path: '/api/admin/announcements', auth: 'admin' },
  { method: 'GET', path: '/api/admin/audit-log', auth: 'admin' },
]

/* Re-export the domain entities the contracts are built on, so callers
 * only need to import from this one file. */
export type {
  AccountList,
  ApiKey,
  Article,
  AuditLogEntry,
  BookmarkCollection,
  Bot,
  BroadcastChannel,
  Business,
  Channel,
  Community,
  Conversation,
  DevApp,
  FollowRequest,
  Invoice,
  LiveRoom,
  MediaFile,
  Message,
  Moment,
  MuskEvent,
  MuskNotification,
  Post,
  Project,
  Report,
  SessionInfo,
  SharedFile,
  SubscriptionPlan,
  SupportTicket,
  Team,
  User,
  Webhook,
}
