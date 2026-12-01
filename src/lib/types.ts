export type ID = string

export interface User {
  id: ID
  username: string
  displayName: string
  email: string
  bio: string
  avatarColor: string
  avatarUrl?: string
  verified: boolean
  online: boolean
  role: 'user' | 'admin' | 'moderator' | 'support'
  status: 'active' | 'suspended'
  followers: ID[]
  following: ID[]
  blocked: ID[]
  privacy: { profilePublic: boolean; showOnline: boolean; allowMessages: 'everyone' | 'followers' | 'none'; allowMentions: 'everyone' | 'followers' | 'none'; showActivity: boolean; discoverable: boolean }
  onboardingComplete: boolean
  interests: string[]
  createdAt: string
  lastSeen: string
}

export interface SessionInfo {
  id: ID
  device: string
  location: string
  ip: string
  current: boolean
  startedAt: string
}

export interface Reaction { emoji: string; userIds: ID[] }

export interface Message {
  id: ID
  conversationId: ID
  senderId: ID
  text: string
  kind: 'text' | 'image' | 'file' | 'voice'
  attachmentUrl?: string
  attachmentName?: string
  voiceDurationSec?: number
  replyToId?: string
  reactions: Reaction[]
  edited: boolean
  deleted: boolean
  readBy: ID[]
  createdAt: string
}

export interface Conversation {
  id: ID
  type: 'dm' | 'group'
  name?: string
  memberIds: ID[]
  avatarColor?: string
  muted: boolean
  archived: boolean
  pinned?: boolean
  starred?: boolean
  inviteLink?: string
  inviteExpiresAt?: string
  joinApproval?: boolean
  createdAt: string
}

export interface PollOption { id: ID; label: string; votes: ID[] }
export interface Poll { question: string; options: PollOption[]; endsAt: string }

export interface PostComment { id: ID; postId: ID; authorId: ID; text: string; createdAt: string }

export interface Post {
  id: ID
  authorId: ID
  text: string
  imageUrl?: string
  communityId?: string
  channelId?: string
  likes: ID[]
  reactions: Reaction[]
  reposts: ID[]
  savedBy: ID[]
  comments: PostComment[]
  poll?: Poll
  reported: boolean
  audience?: 'everyone' | 'followers' | 'close'
  scheduledAt?: string
  views?: number
  quoteOfId?: string
  altText?: string
  mediaUrls?: string[]
  createdAt: string
}

export interface Channel { id: ID; communityId: ID; name: string; description: string; type: 'text' | 'announcement' | 'media' | 'voice' | 'video' | 'events' | 'resources' }
export interface CommunityMember { userId: ID; role: 'owner' | 'admin' | 'member' }
export interface Community {
  id: ID
  name: string
  description: string
  category: string
  color: string
  members: CommunityMember[]
  channels: Channel[]
  slug?: string
  logoUrl?: string
  coverUrl?: string
  isPrivate: boolean
  rules: string[]
  joinQuestions: string[]
  bannedIds: ID[]
  mutedIds: ID[]
  slowModeSec?: number
  createdAt: string
  /** Live-API communities report a count instead of a member roster. */
  memberCount?: number
}

export interface LiveRoom {
  id: ID
  title: string
  hostId: ID
  kind: 'audio' | 'video'
  topic: string
  scheduledAt?: string
  live: boolean
  audienceIds: ID[]
  speakers: ID[]
  raisedHands: ID[]
  chat: { id: ID; userId: ID; text: string; createdAt: string }[]
}

export interface Moment {
  id: ID
  authorId: ID
  kind: 'text' | 'image'
  text?: string
  imageUrl?: string
  audience: 'everyone' | 'followers' | 'close'
  createdAt: string
  expiresAt: string
}

export interface TaskItem { id: ID; title: string; status: 'todo' | 'doing' | 'done'; assigneeId?: ID; due?: string }
export interface Project { id: ID; teamId: ID; name: string; description: string; tasks: TaskItem[]; notes: string }
export interface Team { id: ID; name: string; description: string; color: string; memberIds: ID[] }
export interface SharedFile { id: ID; teamId: ID; name: string; size: string; type: string; uploadedBy: ID; createdAt: string }

export interface Business {
  id: ID
  ownerId: ID
  name: string
  category: string
  description: string
  verified: boolean
  verificationStatus: 'none' | 'pending' | 'verified' | 'rejected'
  teamMemberIds: ID[]
  announcements: { id: ID; title: string; body: string; createdAt: string }[]
  website?: string
  location?: string
  hours?: string
  catalogue: { id: ID; name: string; price: number; description: string }[]
  labels: string[]
}

export interface MuskNotification {
  id: ID
  userId: ID
  kind: 'like' | 'follow' | 'mention' | 'message' | 'announcement' | 'system' | 'live' | 'business'
  title: string
  body: string
  actorId?: ID
  read: boolean
  createdAt: string
}

export interface CallRecord {
  id: ID
  peerId: ID
  kind: 'audio' | 'video'
  direction: 'in' | 'out'
  durationSec: number
  missed: boolean
  createdAt: string
}

export interface Report {
  id: ID
  reporterId: ID
  targetType: 'post' | 'user' | 'community'
  targetId: ID
  reason: string
  status: 'open' | 'resolved' | 'dismissed'
  createdAt: string
}

export interface AuditLogEntry {
  id: ID
  adminId: ID
  action: string
  detail: string
  createdAt: string
}

export interface ApiKey { id: ID; name: string; prefix: string; hash: string; createdAt: string; lastUsedAt?: string; revoked: boolean }
export interface Announcement { id: ID; title: string; body: string; createdAt: string; authorId: ID }
export interface SubscriptionPlan { id: ID; name: string; priceMonthly: number; features: string[]; entitlements: string[] }
export interface Subscriber { id: ID; userId: ID; planId: ID; since: string; active: boolean }

export interface Article {
  id: ID
  authorId: ID
  title: string
  slug: string
  excerpt: string
  body: string
  coverUrl?: string
  tags: string[]
  status: 'draft' | 'published' | 'scheduled'
  scheduledAt?: string
  views: number
  likes: ID[]
  createdAt: string
}

export interface MuskEvent {
  id: ID
  title: string
  description: string
  coverUrl?: string
  hostId: ID
  communityId?: string
  startAt: string
  endAt: string
  timezone: string
  location: string
  online: boolean
  rsvpIds: ID[]
  createdAt: string
}

export interface BroadcastPost { id: ID; authorId: ID; text: string; imageUrl?: string; createdAt: string }

export interface BroadcastChannel {
  id: ID
  name: string
  description: string
  ownerId: ID
  subscribers: ID[]
  type: 'public' | 'private'
  posts: BroadcastPost[]
  createdAt: string
}

export interface AccountList {
  id: ID
  ownerId: ID
  name: string
  description: string
  memberIds: ID[]
  public: boolean
  createdAt: string
}

export interface BookmarkCollection {
  id: ID
  ownerId: ID
  name: string
  postIds: ID[]
  articleIds: ID[]
  createdAt: string
}

export interface DevApp {
  id: ID
  ownerId: ID
  name: string
  description: string
  redirectUris: string[]
  scopes: string[]
  clientId: string
  status: 'active' | 'suspended'
  createdAt: string
}

export interface Webhook {
  id: ID
  appId?: string
  url: string
  events: string[]
  active: boolean
  deliveries: { id: ID; event: string; status: 'delivered' | 'failed'; createdAt: string }[]
}

export interface Bot {
  id: ID
  name: string
  description: string
  avatarColor: string
  commands: string[]
  installedCommunityIds: ID[]
  active: boolean
  createdAt: string
}

export interface MediaFile {
  id: ID
  ownerId: ID
  name: string
  kind: 'image' | 'video' | 'audio' | 'document' | 'voice'
  sizeBytes: number
  createdAt: string
}

export interface SupportTicket {
  id: ID
  userId: ID
  subject: string
  category: string
  status: 'open' | 'in_progress' | 'resolved'
  priority: 'low' | 'normal' | 'high'
  messages: { id: ID; authorId: ID; text: string; createdAt: string }[]
  createdAt: string
}

export interface Invoice {
  id: ID
  userId: ID
  planId: string
  amount: number
  status: 'paid' | 'failed' | 'refunded'
  createdAt: string
}

export interface FollowRequest { id: ID; fromId: ID; toId: ID; status: 'pending' | 'approved' | 'declined' }

export interface DraftPost { id: ID; text: string; createdAt: string }

export interface FeatureFlags {
  liveRooms: boolean
  moments: boolean
  aiAssistant: boolean
  business: boolean
  workspace: boolean
  calls: boolean
  polls: boolean
  articles: boolean
  events: boolean
  channels: boolean
  developer: boolean
  bots: boolean
  media: boolean
  lists: boolean
  bookmarks: boolean
}

export interface AiSettings {
  defaultModel: string
  models: string[]
  enabled: boolean
  temperature: number
}

export interface NotificationPrefs { likes: boolean; follows: boolean; messages: boolean; mentions: boolean; announcements: boolean; live: boolean }

export interface SettingsState {
  theme: 'dark' | 'light'
  accent: 'navy' | 'royal' | 'slate'
  notifications: NotificationPrefs
  twoFactor: boolean
  sidebarCollapsed: boolean
}

export interface AppState {
  currentUserId: ID | null
  users: User[]
  sessions: SessionInfo[]
  conversations: Conversation[]
  messages: Message[]
  posts: Post[]
  communities: Community[]
  liveRooms: LiveRoom[]
  moments: Moment[]
  teams: Team[]
  projects: Project[]
  files: SharedFile[]
  businesses: Business[]
  notifications: MuskNotification[]
  calls: CallRecord[]
  reports: Report[]
  auditLog: AuditLogEntry[]
  apiKeys: ApiKey[]
  announcements: Announcement[]
  plans: SubscriptionPlan[]
  subscribers: Subscriber[]
  featureFlags: FeatureFlags
  ai: AiSettings
  settings: SettingsState
  verificationRequests: { id: ID; userId: ID; kind: 'user' | 'business'; status: 'pending' | 'approved' | 'rejected'; createdAt: string }[]
  articles: Article[]
  events: MuskEvent[]
  broadcastChannels: BroadcastChannel[]
  lists: AccountList[]
  collections: BookmarkCollection[]
  devApps: DevApp[]
  webhooks: Webhook[]
  bots: Bot[]
  media: MediaFile[]
  tickets: SupportTicket[]
  invoices: Invoice[]
  followRequests: FollowRequest[]
  drafts: DraftPost[]
  pinnedPostIds: ID[]
  savedSearches: string[]
  recentSearches: string[]
  myPlanId: string
  aiCreditsUsed: number
  contactMessages: { id: ID; name: string; email: string; subject: string; body: string; createdAt: string }[]
  textSize: 'normal' | 'large'
  language: 'en' | 'es' | 'fr'
  timezone: string
  quietHours: { enabled: boolean; start: string; end: string }
  mutedCategories: string[]
}
