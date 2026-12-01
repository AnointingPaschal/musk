import type { AppState, User } from './types'
import { daysAgo, hoursAgo, minutesAgo } from './utils'

function user(partial: Partial<User> & Pick<User, 'id' | 'username' | 'displayName' | 'email'>): User {
  return {
    bio: '',
    avatarColor: '#7857FF',
    verified: false,
    online: false,
    role: 'user',
    status: 'active',
    followers: [],
    following: [],
    blocked: [],
    privacy: { profilePublic: true, showOnline: true, allowMessages: 'everyone' },
    createdAt: daysAgo(120),
    lastSeen: minutesAgo(5),
    ...partial,
  }
}

export function buildSeed(): AppState {
  const users: User[] = [
    user({ id: 'u-demo', username: 'alex', displayName: 'Alex Rivers', email: 'demo@musk.app', bio: 'Product designer · building things that connect people. Coffee first, then pixels.', avatarColor: '#7857FF', verified: true, online: true, followers: ['u-maya', 'u-ken', 'u-sara', 'u-leo'], following: ['u-maya', 'u-ken', 'u-sara', 'u-leo', 'u-nova'], lastSeen: minutesAgo(0) }),
    user({ id: 'u-admin', username: 'muskadmin', displayName: 'Musk Admin', email: 'admin@musk.app', bio: 'Platform administration.', avatarColor: '#0B1020', verified: true, online: true, role: 'admin', followers: [], following: [], lastSeen: minutesAgo(0) }),
    user({ id: 'u-maya', username: 'maya', displayName: 'Maya Chen', email: 'maya@musk.app', bio: 'Photographer & storyteller. Chasing light around the world.', avatarColor: '#36D6E7', verified: true, online: true, followers: ['u-demo', 'u-ken', 'u-sara'], following: ['u-demo', 'u-ken'], lastSeen: minutesAgo(0) }),
    user({ id: 'u-ken', username: 'ken', displayName: 'Ken Okafor', email: 'ken@musk.app', bio: 'Founder @ Northwind Studio. Talking design systems & startups.', avatarColor: '#F59E0B', verified: true, online: true, followers: ['u-demo', 'u-maya'], following: ['u-demo', 'u-maya', 'u-sara'], lastSeen: minutesAgo(2) }),
    user({ id: 'u-sara', username: 'sara', displayName: 'Sara Lindqvist', email: 'sara@musk.app', bio: 'Engineer. Music. Long runs.', avatarColor: '#EC4899', verified: false, online: false, followers: ['u-demo', 'u-maya'], following: ['u-demo', 'u-leo'], lastSeen: hoursAgo(2) }),
    user({ id: 'u-leo', username: 'leo', displayName: 'Leo Martins', email: 'leo@musk.app', bio: 'Indie musician · new single out now', avatarColor: '#22C55E', verified: true, online: true, followers: ['u-demo', 'u-sara'], following: ['u-demo'], lastSeen: minutesAgo(1) }),
    user({ id: 'u-nova', username: 'nova', displayName: 'Nova Labs', email: 'hello@novalabs.example', bio: 'We build delightful tools for teams.', avatarColor: '#8B5CF6', verified: true, online: false, followers: ['u-demo'], following: [], lastSeen: hoursAgo(5) }),
    user({ id: 'u-ana', username: 'ana', displayName: 'Ana Petrova', email: 'ana@musk.app', bio: 'AI researcher · language models & people.', avatarColor: '#0EA5E9', verified: false, online: true, followers: ['u-ken'], following: ['u-demo', 'u-maya'], lastSeen: minutesAgo(0) }),
  ]

  return {
    currentUserId: null,
    users,
    sessions: [
      { id: 's1', device: 'This browser · Chrome on macOS', location: 'Lagos, NG', ip: '197.210.••.••', current: true, startedAt: hoursAgo(3) },
      { id: 's2', device: 'iPhone 15 · Musk app', location: 'Lagos, NG', ip: '102.89.••.••', current: false, startedAt: daysAgo(1) },
    ],
    conversations: [
      { id: 'c-maya', type: 'dm', memberIds: ['u-demo', 'u-maya'], muted: false, archived: false, createdAt: daysAgo(90) },
      { id: 'c-ken', type: 'dm', memberIds: ['u-demo', 'u-ken'], muted: false, archived: false, createdAt: daysAgo(60) },
      { id: 'c-sara', type: 'dm', memberIds: ['u-demo', 'u-sara'], muted: false, archived: false, createdAt: daysAgo(30) },
      { id: 'c-design', type: 'group', name: 'Design Systems Guild', memberIds: ['u-demo', 'u-maya', 'u-ken', 'u-sara'], avatarColor: '#7857FF', muted: false, archived: false, createdAt: daysAgo(45) },
      { id: 'c-leo', type: 'dm', memberIds: ['u-demo', 'u-leo'], muted: false, archived: false, createdAt: daysAgo(12) },
    ],
    messages: [
      { id: 'm1', conversationId: 'c-maya', senderId: 'u-maya', text: 'Hey Alex! Did you see the new photos from Lisbon? The light there is unreal.', kind: 'text', reactions: [{ emoji: '❤️', userIds: ['u-demo'] }], edited: false, deleted: false, readBy: ['u-demo', 'u-maya'], createdAt: hoursAgo(5) },
      { id: 'm2', conversationId: 'c-maya', senderId: 'u-demo', text: 'Just looked — that golden hour shot is stunning. The one with the tram?', kind: 'text', reactions: [], edited: false, deleted: false, readBy: ['u-demo', 'u-maya'], createdAt: hoursAgo(5) },
      { id: 'm3', conversationId: 'c-maya', senderId: 'u-maya', text: 'Yes! That one. I am thinking of printing it large for the studio wall.', kind: 'text', reactions: [], edited: false, deleted: false, readBy: ['u-demo', 'u-maya'], createdAt: hoursAgo(4) },
      { id: 'm4', conversationId: 'c-maya', senderId: 'u-maya', text: 'Also — are we still on for the portfolio review on Thursday?', kind: 'text', reactions: [], edited: false, deleted: false, readBy: ['u-demo'], createdAt: minutesAgo(12) },
      { id: 'm5', conversationId: 'c-ken', senderId: 'u-ken', text: 'The new onboarding flow is live. Conversion is up 18% already.', kind: 'text', reactions: [{ emoji: '🔥', userIds: ['u-demo'] }], edited: false, deleted: false, readBy: ['u-demo', 'u-ken'], createdAt: hoursAgo(2) },
      { id: 'm6', conversationId: 'c-ken', senderId: 'u-demo', text: 'That is huge. What changed the most — the shorter form or the social proof?', kind: 'text', reactions: [], edited: false, deleted: false, readBy: ['u-demo', 'u-ken'], createdAt: hoursAgo(2) },
      { id: 'm7', conversationId: 'c-ken', senderId: 'u-ken', text: 'Shorter form, honestly. Three fields instead of nine. People finish what they start.', kind: 'text', reactions: [], edited: false, deleted: false, readBy: ['u-demo'], createdAt: minutesAgo(40) },
      { id: 'm8', conversationId: 'c-sara', senderId: 'u-sara', text: 'Morning run done — 8k along the river. You still owe me a rematch on the 10k.', kind: 'text', reactions: [], edited: false, deleted: false, readBy: ['u-demo', 'u-sara'], createdAt: hoursAgo(8) },
      { id: 'm9', conversationId: 'c-design', senderId: 'u-ken', text: 'Sharing the new token naming proposal in the workspace files — would love eyes on it before Friday.', kind: 'text', reactions: [], edited: false, deleted: false, readBy: ['u-demo', 'u-ken', 'u-maya'], createdAt: hoursAgo(3) },
      { id: 'm10', conversationId: 'c-design', senderId: 'u-maya', text: 'Reviewed it this morning — the semantic layer is so much cleaner now. Ship it.', kind: 'text', reactions: [{ emoji: '👍', userIds: ['u-ken', 'u-demo'] }], edited: false, deleted: false, readBy: ['u-demo', 'u-ken', 'u-maya', 'u-sara'], createdAt: hoursAgo(2) },
      { id: 'm11', conversationId: 'c-design', senderId: 'u-sara', text: 'Agreed. I left two comments on the contrast ratios in dark mode.', kind: 'text', reactions: [], edited: false, deleted: false, readBy: ['u-demo', 'u-ken', 'u-maya'], createdAt: hoursAgo(1) },
      { id: 'm12', conversationId: 'c-leo', senderId: 'u-leo', text: 'New single drops Friday. Want a first listen before anyone else?', kind: 'text', reactions: [], edited: false, deleted: false, readBy: ['u-demo'], createdAt: minutesAgo(25) },
    ],
    posts: [
      { id: 'p1', authorId: 'u-maya', text: 'Golden hour in Lisbon never misses. Shot this on the 28 tram — no filter, just the city doing its thing. 🌇', likes: ['u-demo', 'u-ken', 'u-sara'], reactions: [{ emoji: '❤️', userIds: ['u-demo', 'u-ken'] }, { emoji: '🔥', userIds: ['u-sara'] }], reposts: ['u-ken'], savedBy: ['u-demo'], comments: [{ id: 'pc1', postId: 'p1', authorId: 'u-demo', text: 'This is wallpaper-worthy. The colours are unreal.', createdAt: hoursAgo(4) }, { id: 'pc2', postId: 'p1', authorId: 'u-ken', text: 'Lisbon light is a cheat code.', createdAt: hoursAgo(3) }], reported: false, createdAt: hoursAgo(6) },
      { id: 'p2', authorId: 'u-ken', text: 'Hot take: the best design system is the one your team actually uses. Ship the boring tokens, document the weird edge cases, and iterate in public.', likes: ['u-demo', 'u-maya'], reactions: [{ emoji: '👍', userIds: ['u-demo'] }], reposts: [], savedBy: [], comments: [{ id: 'pc3', postId: 'p2', authorId: 'u-sara', text: '“Ship the boring tokens” — framing this for our team wall.', createdAt: hoursAgo(7) }], reported: false, createdAt: hoursAgo(9) },
      { id: 'p3', authorId: 'u-leo', text: 'Friday. New single. “Midnight Static”. Pre-save link in my profile — thank you for every listen so far. 🎧', likes: ['u-demo', 'u-sara', 'u-maya'], reactions: [{ emoji: '🎵', userIds: ['u-demo', 'u-sara'] }], reposts: ['u-demo'], savedBy: ['u-demo'], comments: [], poll: { question: 'Which cover should we use for the single?', options: [{ id: 'po1', label: 'Neon skyline', votes: ['u-demo', 'u-sara', 'u-maya'] }, { id: 'po2', label: 'Black & white portrait', votes: ['u-ken'] }], endsAt: daysAgo(-2) }, reported: false, createdAt: hoursAgo(12) },
      { id: 'p4', authorId: 'u-ana', text: 'Spent the weekend testing how well small language models summarise long group chats. Short version: surprisingly well, as long as you give them the thread, not just the last message.', likes: ['u-ken'], reactions: [], reposts: [], savedBy: [], comments: [], reported: false, createdAt: daysAgo(1) },
      { id: 'p5', authorId: 'u-nova', text: 'We just shipped Nova Boards 2.0 — shared files, live cursors and tasks in one calm place. Free for teams up to 10.', likes: ['u-demo'], reactions: [], reposts: [], savedBy: [], comments: [], reported: false, createdAt: daysAgo(2) },
      { id: 'p6', authorId: 'u-sara', text: 'SPAMMY LINK — get rich quick, click here now!!!', likes: [], reactions: [], reposts: [], savedBy: [], comments: [], reported: true, createdAt: hoursAgo(1) },
    ],
    communities: [
      {
        id: 'com-design', name: 'Design Systems Guild', description: 'A community for people building design systems, tokens and component libraries.', category: 'Design', color: '#7857FF',
        members: [{ userId: 'u-demo', role: 'owner' }, { userId: 'u-maya', role: 'admin' }, { userId: 'u-ken', role: 'member' }, { userId: 'u-sara', role: 'member' }],
        channels: [
          { id: 'ch-general', communityId: 'com-design', name: 'general', description: 'Open discussion', type: 'text' },
          { id: 'ch-showcase', communityId: 'com-design', name: 'showcase', description: 'Show what you shipped', type: 'text' },
          { id: 'ch-news', communityId: 'com-design', name: 'announcements', description: 'Official updates', type: 'announcement' },
        ],
        createdAt: daysAgo(200),
      },
      {
        id: 'com-photo', name: 'Light Chasers', description: 'Photography community — weekly prompts, honest critique, no gear snobbery.', category: 'Photography', color: '#36D6E7',
        members: [{ userId: 'u-maya', role: 'owner' }, { userId: 'u-demo', role: 'member' }, { userId: 'u-leo', role: 'member' }],
        channels: [
          { id: 'ch-prompt', communityId: 'com-photo', name: 'weekly-prompt', description: 'This week: golden hour', type: 'text' },
          { id: 'ch-critique', communityId: 'com-photo', name: 'critique', description: 'Kind, specific feedback', type: 'text' },
        ],
        createdAt: daysAgo(150),
      },
      {
        id: 'com-builders', name: 'Indie Builders', description: 'Founders and makers shipping small products, sharing numbers honestly.', category: 'Startups', color: '#F59E0B',
        members: [{ userId: 'u-ken', role: 'owner' }, { userId: 'u-demo', role: 'member' }, { userId: 'u-ana', role: 'member' }],
        channels: [
          { id: 'ch-ship', communityId: 'com-builders', name: 'ship-it', description: 'What did you ship this week?', type: 'text' },
          { id: 'ch-ask', communityId: 'com-builders', name: 'ask-builders', description: 'Questions & help', type: 'text' },
        ],
        createdAt: daysAgo(90),
      },
    ],
    liveRooms: [
      { id: 'lr1', title: 'Design critique — live portfolio reviews', hostId: 'u-maya', kind: 'audio', topic: 'Design', live: true, audienceIds: ['u-demo', 'u-ken', 'u-sara', 'u-ana'], speakers: ['u-maya', 'u-ken'], raisedHands: ['u-sara'], chat: [{ id: 'lc1', userId: 'u-ken', text: 'That hero section is so clean', createdAt: minutesAgo(6) }] },
      { id: 'lr2', title: 'Indie hacking Q&A — pricing your first product', hostId: 'u-ken', kind: 'video', topic: 'Startups', live: true, audienceIds: ['u-demo', 'u-ana'], speakers: ['u-ken'], raisedHands: [], chat: [] },
      { id: 'lr3', title: 'Morning photo walk — Lisbon edition', hostId: 'u-maya', kind: 'video', topic: 'Photography', scheduledAt: daysAgo(-1), live: false, audienceIds: [], speakers: ['u-maya'], raisedHands: [], chat: [] },
    ],
    moments: [
      { id: 'mo1', authorId: 'u-maya', kind: 'text', text: 'Sunrise shoot at 6am. Worth every minute. ☀️', audience: 'everyone', createdAt: hoursAgo(3), expiresAt: daysAgo(-1) },
      { id: 'mo2', authorId: 'u-leo', kind: 'text', text: 'Studio day. The new track is almost there…', audience: 'followers', createdAt: hoursAgo(7), expiresAt: daysAgo(-1) },
      { id: 'mo3', authorId: 'u-demo', kind: 'text', text: 'Shipping something new this week. Stay tuned.', audience: 'everyone', createdAt: hoursAgo(10), expiresAt: daysAgo(-1) },
    ],
    teams: [
      { id: 't1', name: 'Northwind Studio', description: 'Core product team', color: '#7857FF', memberIds: ['u-demo', 'u-maya', 'u-ken', 'u-sara'] },
      { id: 't2', name: 'Launch Crew', description: 'MUSK launch planning', color: '#36D6E7', memberIds: ['u-demo', 'u-ken', 'u-ana'] },
    ],
    projects: [
      {
        id: 'pr1', teamId: 't1', name: 'Website Redesign', description: 'Refresh the marketing site with the new brand system.',
        tasks: [
          { id: 'tk1', title: 'Audit current pages', status: 'done', assigneeId: 'u-sara' },
          { id: 'tk2', title: 'New hero exploration', status: 'doing', assigneeId: 'u-maya' },
          { id: 'tk3', title: 'Mobile nav prototype', status: 'doing', assigneeId: 'u-demo' },
          { id: 'tk4', title: 'Write launch copy', status: 'todo', assigneeId: 'u-ken' },
          { id: 'tk5', title: 'Accessibility pass', status: 'todo' },
        ],
        notes: 'Keep the navy + violet system. No stock photos — use real product shots.',
      },
      {
        id: 'pr2', teamId: 't2', name: 'Launch Week', description: 'Checklist for the public launch.',
        tasks: [
          { id: 'tk6', title: 'Announcement draft', status: 'done', assigneeId: 'u-ken' },
          { id: 'tk7', title: 'Invite early testers', status: 'doing', assigneeId: 'u-ana' },
          { id: 'tk8', title: 'Press kit', status: 'todo' },
        ],
        notes: 'Launch day is Friday. All hands on support.',
      },
    ],
    files: [
      { id: 'f1', teamId: 't1', name: 'Brand tokens v3.fig', size: '2.4 MB', type: 'Design', uploadedBy: 'u-maya', createdAt: daysAgo(1) },
      { id: 'f2', teamId: 't1', name: 'Launch copy.docx', size: '84 KB', type: 'Document', uploadedBy: 'u-ken', createdAt: hoursAgo(6) },
      { id: 'f3', teamId: 't2', name: 'Pricing sheet.xlsx', size: '41 KB', type: 'Spreadsheet', uploadedBy: 'u-demo', createdAt: hoursAgo(2) },
    ],
    businesses: [
      {
        id: 'b1', ownerId: 'u-ken', name: 'Northwind Studio', category: 'Design Agency', description: 'Brand & product design studio for ambitious teams.', verified: true, verificationStatus: 'verified',
        teamMemberIds: ['u-ken', 'u-demo'],
        announcements: [{ id: 'ba1', title: 'Now booking Q1 projects', body: 'We have two slots open for brand + product engagements starting in January.', createdAt: daysAgo(3) }],
      },
      {
        id: 'b2', ownerId: 'u-nova', name: 'Nova Labs', category: 'Software', description: 'Delightful tools for teams.', verified: false, verificationStatus: 'pending',
        teamMemberIds: ['u-nova'],
        announcements: [],
      },
    ],
    notifications: [
      { id: 'n1', userId: 'u-demo', kind: 'like', title: 'Maya Chen liked your comment', body: '“This is wallpaper-worthy…” on Lisbon golden hour', actorId: 'u-maya', read: false, createdAt: minutesAgo(30) },
      { id: 'n2', userId: 'u-demo', kind: 'follow', title: 'Leo Martins started following you', body: '', actorId: 'u-leo', read: false, createdAt: hoursAgo(1) },
      { id: 'n3', userId: 'u-demo', kind: 'message', title: 'New message from Maya Chen', body: 'Also — are we still on for the portfolio review on Thursday?', actorId: 'u-maya', read: false, createdAt: minutesAgo(12) },
      { id: 'n4', userId: 'u-demo', kind: 'live', title: 'Design critique is live now', body: 'Maya Chen is hosting a live audio room', actorId: 'u-maya', read: true, createdAt: hoursAgo(2) },
      { id: 'n5', userId: 'u-demo', kind: 'announcement', title: 'Welcome to MUSK', body: 'Everything connects here. Explore chats, communities and live rooms.', read: true, createdAt: daysAgo(1) },
    ],
    calls: [
      { id: 'call1', peerId: 'u-maya', kind: 'video', direction: 'in', durationSec: 1240, missed: false, createdAt: daysAgo(1) },
      { id: 'call2', peerId: 'u-ken', kind: 'audio', direction: 'out', durationSec: 480, missed: false, createdAt: hoursAgo(6) },
      { id: 'call3', peerId: 'u-sara', kind: 'audio', direction: 'in', durationSec: 0, missed: true, createdAt: hoursAgo(3) },
    ],
    reports: [
      { id: 'r1', reporterId: 'u-ken', targetType: 'post', targetId: 'p6', reason: 'Spam / misleading link', status: 'open', createdAt: hoursAgo(1) },
      { id: 'r2', reporterId: 'u-maya', targetType: 'user', targetId: 'u-sara', reason: 'Impersonation concern (reported in error — same name)', status: 'open', createdAt: hoursAgo(4) },
    ],
    auditLog: [
      { id: 'a1', adminId: 'u-admin', action: 'Announcement published', detail: '“Welcome to MUSK” sent to all users', createdAt: daysAgo(1) },
      { id: 'a2', adminId: 'u-admin', action: 'User verified', detail: 'Maya Chen (@maya) verified', createdAt: daysAgo(2) },
    ],
    apiKeys: [
      { id: 'k1', name: 'Production app', prefix: 'msk_live_9f2c', hash: 'sha256:stored-hash-placeholder', createdAt: daysAgo(30), lastUsedAt: hoursAgo(1), revoked: false },
    ],
    announcements: [
      { id: 'an1', title: 'Welcome to MUSK', body: 'Everything connects here. Explore chats, communities and live rooms.', createdAt: daysAgo(1), authorId: 'u-admin' },
    ],
    plans: [
      { id: 'plan-free', name: 'Free', priceMonthly: 0, features: ['Messaging & feed', 'Join communities', '1 workspace'] },
      { id: 'plan-plus', name: 'Plus', priceMonthly: 9, features: ['Everything in Free', 'AI assistant', 'Unlimited workspaces', 'Priority support'] },
      { id: 'plan-pro', name: 'Pro', priceMonthly: 19, features: ['Everything in Plus', 'Business tools', 'Live rooms hosting', 'Advanced analytics'] },
    ],
    subscribers: [
      { id: 'sub1', userId: 'u-maya', planId: 'plan-plus', since: daysAgo(40), active: true },
      { id: 'sub2', userId: 'u-ken', planId: 'plan-pro', since: daysAgo(25), active: true },
      { id: 'sub3', userId: 'u-leo', planId: 'plan-plus', since: daysAgo(10), active: true },
      { id: 'sub4', userId: 'u-sara', planId: 'plan-free', since: daysAgo(60), active: true },
    ],
    featureFlags: { liveRooms: true, moments: true, aiAssistant: true, business: true, workspace: true, calls: true, polls: true },
    ai: {
      defaultModel: 'anthropic/claude-3.5-sonnet',
      models: ['anthropic/claude-3.5-sonnet', 'openai/gpt-4o', 'google/gemini-1.5-pro', 'meta-llama/llama-3.1-70b-instruct'],
      enabled: true,
      temperature: 0.7,
    },
    settings: {
      theme: 'dark',
      accent: 'violet',
      notifications: { likes: true, follows: true, messages: true, mentions: true, announcements: true, live: true },
      twoFactor: false,
    },
    verificationRequests: [
      { id: 'vr1', userId: 'u-nova', kind: 'business', status: 'pending', createdAt: daysAgo(2) },
    ],
  }
}
