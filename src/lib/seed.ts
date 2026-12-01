import type { AppState, User } from './types'
import { daysAgo, hoursAgo, minutesAgo } from './utils'

function user(partial: Partial<User> & Pick<User, 'id' | 'username' | 'displayName' | 'email'>): User {
  return {
    bio: '',
    avatarColor: '#142B4A',
    verified: false,
    online: false,
    role: 'user',
    status: 'active',
    followers: [],
    following: [],
    blocked: [],
    privacy: { profilePublic: true, showOnline: true, allowMessages: 'everyone', allowMentions: 'everyone', showActivity: true, discoverable: true },
    onboardingComplete: true,
    interests: [],
    createdAt: daysAgo(120),
    lastSeen: minutesAgo(5),
    ...partial,
  }
}

export function buildSeed(): AppState {
  const users: User[] = [
    user({ id: 'u-demo', username: 'alex', displayName: 'Alex Rivers', email: 'demo@musk.app', bio: 'Product designer · building things that connect people. Coffee first, then pixels.', avatarColor: '#142B4A', verified: true, online: true, followers: ['u-maya', 'u-ken', 'u-sara', 'u-leo'], following: ['u-maya', 'u-ken', 'u-sara', 'u-leo', 'u-nova'], lastSeen: minutesAgo(0) }),
    user({ id: 'u-admin', username: 'muskadmin', displayName: 'Musk Admin', email: 'admin@musk.app', bio: 'Platform administration.', avatarColor: '#0B1020', verified: true, online: true, role: 'admin', followers: [], following: [], lastSeen: minutesAgo(0) }),
    user({ id: 'u-maya', username: 'maya', displayName: 'Maya Chen', email: 'maya@musk.app', bio: 'Photographer & storyteller. Chasing light around the world.', avatarColor: '#2864DC', verified: true, online: true, followers: ['u-demo', 'u-ken', 'u-sara'], following: ['u-demo', 'u-ken'], lastSeen: minutesAgo(0) }),
    user({ id: 'u-ken', username: 'ken', displayName: 'Ken Okafor', email: 'ken@musk.app', bio: 'Founder @ Northwind Studio. Talking design systems & startups.', avatarColor: '#3B5B7A', verified: true, online: true, followers: ['u-demo', 'u-maya'], following: ['u-demo', 'u-maya', 'u-sara'], lastSeen: minutesAgo(2) }),
    user({ id: 'u-sara', username: 'sara', displayName: 'Sara Lindqvist', email: 'sara@musk.app', bio: 'Engineer. Music. Long runs.', avatarColor: '#64748B', privacy: { profilePublic: false, showOnline: true, allowMessages: 'followers', allowMentions: 'followers', showActivity: false, discoverable: false }, verified: false, online: false, followers: ['u-demo', 'u-maya'], following: ['u-demo', 'u-leo'], lastSeen: hoursAgo(2) }),
    user({ id: 'u-leo', username: 'leo', displayName: 'Leo Martins', email: 'leo@musk.app', bio: 'Indie musician · new single out now', avatarColor: '#1E3A5F', verified: true, online: true, followers: ['u-demo', 'u-sara'], following: ['u-demo'], lastSeen: minutesAgo(1) }),
    user({ id: 'u-nova', username: 'nova', displayName: 'Nova Labs', email: 'hello@novalabs.example', bio: 'We build delightful tools for teams.', avatarColor: '#2864DC', verified: true, online: false, followers: ['u-demo'], following: [], lastSeen: hoursAgo(5) }),
    user({ id: 'u-ana', username: 'ana', displayName: 'Ana Petrova', email: 'ana@musk.app', bio: 'AI researcher · language models & people.', avatarColor: '#475569', privacy: { profilePublic: false, showOnline: false, allowMessages: 'followers', allowMentions: 'followers', showActivity: true, discoverable: false }, verified: false, online: true, followers: ['u-ken'], following: ['u-demo', 'u-maya'], lastSeen: minutesAgo(0) }),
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
      { id: 'c-design', type: 'group', name: 'Design Systems Guild', memberIds: ['u-demo', 'u-maya', 'u-ken', 'u-sara'], avatarColor: '#142B4A', muted: false, archived: false, createdAt: daysAgo(45) },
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
      { id: 'p1', authorId: 'u-maya', text: 'A budget is a moral document. Where a government puts its money is where its priorities actually live — everything else is a press release. #Politics #Governance', likes: ['u-demo', 'u-ken', 'u-sara'], reactions: [{ emoji: '❤️', userIds: ['u-demo', 'u-ken'] }, { emoji: '🔥', userIds: ['u-sara'] }], reposts: ['u-ken'], savedBy: ['u-demo'], comments: [{ id: 'pc1', postId: 'p1', authorId: 'u-demo', text: 'Well argued. The priorities point is the whole debate.', createdAt: hoursAgo(4) }, { id: 'pc2', postId: 'p1', authorId: 'u-ken', text: 'Shared this with my team. The framing is exactly right.', createdAt: hoursAgo(3) }], reported: false, createdAt: hoursAgo(6) },
      { id: 'p2', authorId: 'u-ken', text: 'Three questions before any investment: what is the business, what is the price, and what could go wrong? If you cannot answer all three, wait. #Investing #Finance', likes: ['u-demo', 'u-maya'], reactions: [{ emoji: '👍', userIds: ['u-demo'] }], reposts: [], savedBy: [], comments: [{ id: 'pc3', postId: 'p2', authorId: 'u-sara', text: 'That third question is the one most people skip.', createdAt: hoursAgo(7) }], reported: false, createdAt: hoursAgo(9) },
      { id: 'p3', authorId: 'u-leo', text: 'Friday briefing: our policy note on the new rates decision is live. The short version — patience beats panic. #Economics #Policy', likes: ['u-demo', 'u-sara', 'u-maya'], reactions: [{ emoji: '🎵', userIds: ['u-demo', 'u-sara'] }], reposts: ['u-demo'], savedBy: ['u-demo'], comments: [], poll: { question: 'Which topic should we cover next?', options: [{ id: 'po1', label: 'African trade', votes: ['u-demo', 'u-sara', 'u-maya'] }, { id: 'po2', label: 'Startup funding', votes: ['u-ken'] }], endsAt: daysAgo(-2) }, reported: false, createdAt: hoursAgo(12) },
      { id: 'p4', authorId: 'u-ana', text: 'Spent the weekend testing how well small language models summarise long policy briefs. Short version: surprisingly well, as long as you give them the thread, not just the last message. #AI', likes: ['u-ken'], reactions: [], reposts: [], savedBy: [], comments: [], reported: false, createdAt: daysAgo(1) },
      { id: 'p5', authorId: 'u-nova', text: 'We just shipped Nova Boards 2.0 — shared files, live cursors and tasks in one calm place. Free for teams up to 10. #Product', likes: ['u-demo'], reactions: [], reposts: [], savedBy: [], comments: [], reported: false, createdAt: daysAgo(2) },
      { id: 'p6', authorId: 'u-sara', text: 'SPAMMY LINK — get rich quick, click here now!!!', likes: [], reactions: [], reposts: [], savedBy: [], comments: [], reported: true, createdAt: hoursAgo(1) },
    ],
    communities: [
      {
        id: 'com-design', name: 'Policy & Governance Forum', description: 'Policy analysis, governance debates and civic education.', category: 'Politics', color: '#142B4A',
        members: [{ userId: 'u-demo', role: 'owner' }, { userId: 'u-maya', role: 'admin' }, { userId: 'u-ken', role: 'member' }, { userId: 'u-sara', role: 'member' }],
        channels: [
          { id: 'ch-general', communityId: 'com-design', name: 'general', description: 'Open discussion', type: 'text' },
          { id: 'ch-showcase', communityId: 'com-design', name: 'showcase', description: 'Show what you shipped', type: 'text' },
          { id: 'ch-news', communityId: 'com-design', name: 'announcements', description: 'Official updates', type: 'announcement' },
        ],
        slug: 'design-systems-guild', isPrivate: false, rules: ['Be kind and specific in feedback.', 'No spam or misleading links.', 'Credit other people\u2019s work.'], joinQuestions: ['What do you hope to learn or share here?'], bannedIds: [], mutedIds: [],
        createdAt: daysAgo(200),
      },
      {
        id: 'com-photo', name: 'Markets & Money', description: 'Investing, markets and personal finance — analysis, not hype.', category: 'Finance', color: '#2864DC',
        members: [{ userId: 'u-maya', role: 'owner' }, { userId: 'u-demo', role: 'member' }, { userId: 'u-leo', role: 'member' }],
        channels: [
          { id: 'ch-prompt', communityId: 'com-photo', name: 'weekly-prompt', description: 'This week: golden hour', type: 'text' },
          { id: 'ch-critique', communityId: 'com-photo', name: 'critique', description: 'Kind, specific feedback', type: 'text' },
        ],
        slug: 'light-chasers', isPrivate: false, rules: ['Be kind and specific in feedback.', 'No spam or misleading links.', 'Credit other people\u2019s work.'], joinQuestions: ['What do you hope to learn or share here?'], bannedIds: [], mutedIds: [],
        createdAt: daysAgo(150),
      },
      {
        id: 'com-builders', name: 'Founders Circle', description: 'Founders building real businesses: fundraising, hiring, shipping.', category: 'Business', color: '#1E3A5F',
        members: [{ userId: 'u-ken', role: 'owner' }, { userId: 'u-demo', role: 'member' }, { userId: 'u-ana', role: 'member' }],
        channels: [
          { id: 'ch-ship', communityId: 'com-builders', name: 'ship-it', description: 'What did you ship this week?', type: 'text' },
          { id: 'ch-ask', communityId: 'com-builders', name: 'ask-builders', description: 'Questions & help', type: 'text' },
        ],
        slug: 'indie-builders', isPrivate: false, rules: ['Be kind and specific in feedback.', 'No spam or misleading links.', 'Credit other people\u2019s work.'], joinQuestions: ['What do you hope to learn or share here?'], bannedIds: [], mutedIds: [],
        createdAt: daysAgo(90),
      },
    ],
    liveRooms: [
      { id: 'lr1', title: 'Design critique — live portfolio reviews', hostId: 'u-maya', kind: 'audio', topic: 'Design', live: true, audienceIds: ['u-demo', 'u-ken', 'u-sara', 'u-ana'], speakers: ['u-maya', 'u-ken'], raisedHands: ['u-sara'], chat: [{ id: 'lc1', userId: 'u-ken', text: 'That hero section is so clean', createdAt: minutesAgo(6) }] },
      { id: 'lr2', title: 'Indie hacking Q&A — pricing your first product', hostId: 'u-ken', kind: 'video', topic: 'Startups', live: true, audienceIds: ['u-demo', 'u-ana'], speakers: ['u-ken'], raisedHands: [], chat: [] },
      { id: 'lr3', title: 'Morning photo walk — Lisbon edition', hostId: 'u-maya', kind: 'video', topic: 'Photography', scheduledAt: daysAgo(-1), live: false, audienceIds: [], speakers: ['u-maya'], raisedHands: [], chat: [] },
    ],
    moments: [
      { id: 'mo1', authorId: 'u-maya', kind: 'text', text: 'Morning review done before 7am. The quiet hours are where the real work happens.', audience: 'everyone', createdAt: hoursAgo(3), expiresAt: daysAgo(-1) },
      { id: 'mo2', authorId: 'u-leo', kind: 'text', text: 'Policy briefing day. The new rates note is almost ready…', audience: 'followers', createdAt: hoursAgo(7), expiresAt: daysAgo(-1) },
      { id: 'mo3', authorId: 'u-demo', kind: 'text', text: 'Launching something new this week. Stay tuned.', audience: 'everyone', createdAt: hoursAgo(10), expiresAt: daysAgo(-1) },
    ],
    teams: [
      { id: 't1', name: 'Northwind Studio', description: 'Core product team', color: '#142B4A', memberIds: ['u-demo', 'u-maya', 'u-ken', 'u-sara'] },
      { id: 't2', name: 'Launch Crew', description: 'MUSK launch planning', color: '#2864DC', memberIds: ['u-demo', 'u-ken', 'u-ana'] },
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
        notes: 'Keep the navy + royal system. No stock photos — use real product shots.',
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
        announcements: [{ id: 'ba1', title: 'Now booking Q1 projects', body: 'We have two slots open for brand + product engagements starting in January.', createdAt: daysAgo(3) }], website: 'https://northwind.example', location: 'Lagos, NG', hours: 'Mon–Fri, 9:00–17:00', catalogue: [{ id: 'cat1', name: 'Brand starter package', price: 1200, description: 'Logo, colour system and type scale for a new brand.' }, { id: 'cat2', name: 'Product design sprint', price: 3500, description: 'Two-week sprint: flows, UI and a clickable prototype.' }], labels: ['design', 'branding'],
      },
      {
        id: 'b2', ownerId: 'u-nova', name: 'Nova Labs', category: 'Software', description: 'Delightful tools for teams.', verified: false, verificationStatus: 'pending',
        teamMemberIds: ['u-nova'],
        announcements: [], website: 'https://novalabs.example', location: 'Remote', hours: 'Mon–Fri, 10:00–18:00', catalogue: [{ id: 'cat3', name: 'Nova Boards', price: 12, description: 'Shared boards, files and tasks for teams up to 10.' }], labels: ['software', 'teams'],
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
      { id: 'plan-free', name: 'Free', priceMonthly: 0, features: ['Messaging & feed', 'Join communities', '1 workspace'], entitlements: ['Standard-length posts', 'Community access'] },
      { id: 'plan-pro', name: 'Pro', priceMonthly: 9, features: ['Everything in Free', 'AI assistant', 'Unlimited workspaces', 'Priority support'], entitlements: ['Longer posts', 'AI credits (100 / month)', 'Verification request'] },
      { id: 'plan-business', name: 'Business', priceMonthly: 19, features: ['Everything in Pro', 'Business tools', 'Live rooms hosting', 'Advanced analytics'], entitlements: ['Longer posts', 'AI credits (500 / month)', 'Verification request', 'Business tools'] },
    ],
    subscribers: [
      { id: 'sub1', userId: 'u-maya', planId: 'plan-pro', since: daysAgo(40), active: true },
      { id: 'sub2', userId: 'u-ken', planId: 'plan-business', since: daysAgo(25), active: true },
      { id: 'sub3', userId: 'u-leo', planId: 'plan-pro', since: daysAgo(10), active: true },
      { id: 'sub4', userId: 'u-sara', planId: 'plan-free', since: daysAgo(60), active: true },
    ],
    featureFlags: { liveRooms: true, moments: true, aiAssistant: true, business: true, workspace: true, calls: true, polls: true, articles: true, events: true, channels: true, developer: true, bots: true, media: true, lists: true, bookmarks: true },
    ai: {
      defaultModel: 'anthropic/claude-3.5-sonnet',
      models: ['anthropic/claude-3.5-sonnet', 'openai/gpt-4o', 'google/gemini-1.5-pro', 'meta-llama/llama-3.1-70b-instruct'],
      enabled: true,
      temperature: 0.7,
    },
    settings: {
      theme: 'light',
      accent: 'navy',
      notifications: { likes: true, follows: true, messages: true, mentions: true, announcements: true, live: true },
      twoFactor: false,
      sidebarCollapsed: false,
    },
    verificationRequests: [
      { id: 'vr1', userId: 'u-nova', kind: 'business', status: 'pending', createdAt: daysAgo(2) },
    ],
    articles: [
      { id: 'art1', authorId: 'u-ken', title: 'Ship the boring tokens first', slug: 'ship-the-boring-tokens-first', excerpt: 'Design systems succeed when teams actually use them — start with the unglamorous foundations.', body: 'The best design system is the one your team actually uses. Ship the boring tokens, document the weird edge cases, and iterate in public. A system nobody adopts is just a Figma file with ambitions. Start small, name things clearly, and let usage — not perfection — decide what grows next.', tags: ['design systems', 'tokens', 'process'], status: 'published', views: 342, likes: ['u-demo', 'u-maya', 'u-sara'], createdAt: daysAgo(5) },
      { id: 'art2', authorId: 'u-maya', title: 'Chasing light: a Lisbon field guide', slug: 'chasing-light-lisbon-field-guide', excerpt: 'Golden hour on the 28 tram, and how to plan a shoot around a city that never sits still.', body: 'Lisbon rewards photographers who plan around the light, not the landmarks. The 28 tram catches the late sun as it climbs through Alfama, and the tiled facades bounce it back in warm, unexpected ways. Arrive an hour before sunset, walk the route once without the camera, then shoot the second pass with intent.', tags: ['photography', 'Lisbon', 'light'], status: 'published', views: 518, likes: ['u-demo', 'u-leo'], createdAt: daysAgo(3) },
      { id: 'art3', authorId: 'u-ana', title: 'Small models, long chats: what actually works', slug: 'small-models-long-chats', excerpt: 'Giving a small language model the whole thread beats giving it the last message — every time.', body: 'Small language models summarise long group chats surprisingly well, as long as you give them the thread, not just the last message. Context is the whole game: who said what, when, and what was already decided. Trim the noise, keep the decisions, and the summary writes itself.', tags: ['AI', 'language models', 'research'], status: 'published', views: 207, likes: ['u-ken'], createdAt: daysAgo(1) },
    ],
    events: [
      { id: 'ev1', title: 'Design critique — portfolio reviews', description: 'Bring one project and get kind, specific feedback from the Guild.', hostId: 'u-maya', communityId: 'com-design', startAt: daysAgo(-2), endAt: daysAgo(-2), timezone: 'Africa/Lagos', location: 'Online — MUSK live room', online: true, rsvpIds: ['u-demo', 'u-ken', 'u-sara'], createdAt: daysAgo(6) },
      { id: 'ev2', title: 'Founders Circle demo night', description: 'Five builders, five minutes each. Show what you shipped this week — numbers welcome.', hostId: 'u-ken', communityId: 'com-builders', startAt: daysAgo(-3), endAt: daysAgo(-3), timezone: 'Africa/Lagos', location: 'Online — MUSK live room', online: true, rsvpIds: ['u-demo', 'u-ana'], createdAt: daysAgo(4) },
      { id: 'ev3', title: 'Golden hour photo walk — Lagos', description: 'A slow evening walk along the waterfront, shooting the last light together.', hostId: 'u-maya', communityId: 'com-photo', startAt: daysAgo(-5), endAt: daysAgo(-5), timezone: 'Africa/Lagos', location: 'Lekki waterfront, Lagos', online: false, rsvpIds: ['u-demo', 'u-leo'], createdAt: daysAgo(7) },
    ],
    broadcastChannels: [
      { id: 'bc1', name: 'MUSK Updates', description: 'Official product news and launch notes from the MUSK team.', ownerId: 'u-admin', subscribers: ['u-demo', 'u-maya', 'u-ken', 'u-sara'], type: 'public', posts: [{ id: 'bp1', authorId: 'u-admin', text: 'Welcome to MUSK — everything connects here. Explore chats, communities and live rooms.', createdAt: daysAgo(1) }, { id: 'bp2', authorId: 'u-admin', text: 'New this week: articles, events and broadcast channels are live for everyone.', createdAt: hoursAgo(5) }], createdAt: daysAgo(10) },
      { id: 'bc2', name: 'Design Systems Guild — announcements', description: 'Announcements only, from the Guild moderators.', ownerId: 'u-demo', subscribers: ['u-demo', 'u-maya', 'u-ken'], type: 'public', posts: [{ id: 'bp3', authorId: 'u-demo', text: 'This week’s prompt: audit one flow in your product and share the messiest finding.', createdAt: daysAgo(2) }], createdAt: daysAgo(8) },
    ],
    lists: [
      { id: 'list1', ownerId: 'u-demo', name: 'Design people', description: 'Designers and design thinkers I learn from.', memberIds: ['u-maya', 'u-ken'], public: true, createdAt: daysAgo(20) },
      { id: 'list2', ownerId: 'u-demo', name: 'Close friends', description: 'People I want to hear from first.', memberIds: ['u-maya', 'u-sara', 'u-leo'], public: false, createdAt: daysAgo(15) },
    ],
    collections: [
      { id: 'col1', ownerId: 'u-demo', name: 'Read later', postIds: ['p1', 'p2'], articleIds: ['art1', 'art2'], createdAt: daysAgo(4) },
    ],
    devApps: [
      { id: 'app1', ownerId: 'u-demo', name: 'Nova Boards sync', description: 'Syncs Nova Boards tasks into a MUSK workspace.', redirectUris: ['https://novalabs.example/auth/callback'], scopes: ['read:posts', 'read:profile'], clientId: 'msk_app_9f2c41ab', status: 'active', createdAt: daysAgo(12) },
    ],
    webhooks: [
      { id: 'wh1', appId: 'app1', url: 'https://novalabs.example/webhooks/musk', events: ['post.created', 'message.created'], active: true, deliveries: [{ id: 'wd1', event: 'post.created', status: 'delivered', createdAt: hoursAgo(6) }, { id: 'wd2', event: 'message.created', status: 'delivered', createdAt: hoursAgo(3) }] },
    ],
    bots: [
      { id: 'bot-welcome', name: 'Welcome Bot', description: 'Automated bot — greets new members and points them to the community rules.', avatarColor: '#142B4A', commands: ['/welcome', '/rules', '/help'], installedCommunityIds: ['com-design', 'com-photo'], active: true, createdAt: daysAgo(30) },
      { id: 'bot-faq', name: 'FAQ Bot', description: 'Automated bot — answers common questions about MUSK, plans and verification.', avatarColor: '#2864DC', commands: ['/faq', '/plans', '/verify', '/help'], installedCommunityIds: ['com-design', 'com-builders'], active: true, createdAt: daysAgo(30) },
    ],
    media: [
      { id: 'med1', ownerId: 'u-maya', name: 'lisbon-golden-hour.jpg', kind: 'image', sizeBytes: 1843200, createdAt: daysAgo(3) },
      { id: 'med2', ownerId: 'u-leo', name: 'midnight-static-teaser.mp3', kind: 'audio', sizeBytes: 5242880, createdAt: daysAgo(2) },
      { id: 'med3', ownerId: 'u-demo', name: 'brand-tokens-v3.fig', kind: 'document', sizeBytes: 2516582, createdAt: daysAgo(1) },
      { id: 'med4', ownerId: 'u-ken', name: 'onboarding-walkthrough.mp4', kind: 'video', sizeBytes: 48234496, createdAt: daysAgo(1) },
      { id: 'med5', ownerId: 'u-sara', name: 'morning-run-voice-note.m4a', kind: 'voice', sizeBytes: 412000, createdAt: hoursAgo(8) },
      { id: 'med6', ownerId: 'u-ana', name: 'research-summary.pdf', kind: 'document', sizeBytes: 312000, createdAt: hoursAgo(4) },
    ],
    tickets: [
      { id: 'tk-sup1', userId: 'u-sara', subject: 'Cannot upload a profile photo', category: 'account', status: 'open', priority: 'normal', messages: [{ id: 'tkm1', authorId: 'u-sara', text: 'Every upload fails after a few seconds, even for small images.', createdAt: hoursAgo(6) }, { id: 'tkm2', authorId: 'u-admin', text: 'Thanks for reporting this — we are looking into the upload service now.', createdAt: hoursAgo(5) }], createdAt: hoursAgo(6) },
      { id: 'tk-sup2', userId: 'u-leo', subject: 'Billing question about my Plus plan', category: 'billing', status: 'resolved', priority: 'low', messages: [{ id: 'tkm3', authorId: 'u-leo', text: 'I was charged twice for Plus this month — could you check?', createdAt: daysAgo(3) }, { id: 'tkm4', authorId: 'u-admin', text: 'Confirmed — the duplicate charge has been refunded in full.', createdAt: daysAgo(2) }], createdAt: daysAgo(3) },
    ],
    invoices: [
      { id: 'inv1', userId: 'u-maya', planId: 'plan-pro', amount: 9, status: 'paid', createdAt: daysAgo(40) },
      { id: 'inv2', userId: 'u-ken', planId: 'plan-business', amount: 19, status: 'paid', createdAt: daysAgo(25) },
      { id: 'inv3', userId: 'u-leo', planId: 'plan-pro', amount: 9, status: 'refunded', createdAt: daysAgo(2) },
    ],
    followRequests: [
      { id: 'fr1', fromId: 'u-demo', toId: 'u-sara', status: 'pending' },
      { id: 'fr2', fromId: 'u-ken', toId: 'u-ana', status: 'pending' },
    ],
    drafts: [
      { id: 'd1', text: 'Draft: notes for the Lisbon field guide follow-up — best spots for blue hour, not just golden hour.', createdAt: hoursAgo(2) },
      { id: 'd2', text: 'Draft: design systems talk outline — tokens, naming, and the boring parts that actually matter.', createdAt: daysAgo(1) },
    ],
    pinnedPostIds: ['p1'],
    savedSearches: ['design systems', 'Lisbon photography'],
    recentSearches: ['policy', 'Maya Chen', 'Founders Circle'],
    myPlanId: 'plan-pro',
    aiCreditsUsed: 12,
    contactMessages: [
      { id: 'cm1', name: 'Adaeze O.', email: 'adaeze@example.com', subject: 'Partnership enquiry', body: 'Hello — we would love to talk about a community partnership with MUSK.', createdAt: daysAgo(2) },
    ],
    textSize: 'normal',
    language: 'en',
    timezone: 'Africa/Lagos',
    quietHours: { enabled: false, start: '22:00', end: '07:00' },
    mutedCategories: [],
  }
}
