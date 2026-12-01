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
  privacy: { profilePublic: boolean; showOnline: boolean; allowMessages: 'everyone' | 'followers' | 'none' }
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
  createdAt: string
}

export interface Channel { id: ID; communityId: ID; name: string; description: string; type: 'text' | 'announcement' }
export interface CommunityMember { userId: ID; role: 'owner' | 'admin' | 'member' }
export interface Community {
  id: ID
  name: string
  description: string
  category: string
  color: string
  members: CommunityMember[]
  channels: Channel[]
  createdAt: string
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
export interface SubscriptionPlan { id: ID; name: string; priceMonthly: number; features: string[] }
export interface Subscriber { id: ID; userId: ID; planId: ID; since: string; active: boolean }

export interface FeatureFlags {
  liveRooms: boolean
  moments: boolean
  aiAssistant: boolean
  business: boolean
  workspace: boolean
  calls: boolean
  polls: boolean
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
  accent: 'violet' | 'cyan' | 'rose'
  notifications: NotificationPrefs
  twoFactor: boolean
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
}
