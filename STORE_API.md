# MUSK — shared contract for page builders (READ FIRST)

Project: `~/workspace/musk`. Stack: Vite + React 18 + TS + Tailwind 3 + react-router-dom 6 + lucide-react.
Build: `npm run build` (tsc + vite). **Do not edit files outside your assigned list** except to fix a
type error you introduced. Do not add dependencies. No TODO placeholders. Every button must do something.

## Store (src/lib/store.tsx) — use `useStore()` from '../lib/store'
`state`: AppState (see src/lib/types.ts). `me`: current User | null.
`pushToast({title, body?, kind})`, `notify(...)`, `adminAction(action, detail)`.
Auth: `login(email, password): Promise<{ok, error?}>`, `register(displayName, username, email, password)`,
`logout()`, `requestPasswordReset(email): string|null` (returns demo code), `resetPassword(email, code, next)`,
`verifyEmail(email, code): boolean`, `changePassword(current, next)`.
Profile: `updateProfile(patch)`, `follow(id)`, `unfollow(id)`, `blockUser(id)`, `unblockUser(id)`, `requestVerification(kind)`.
Chat: `sendMessage(convId, text, opts?)` (opts: kind, attachmentUrl, attachmentName, voiceDurationSec, replyToId),
`editMessage(id, text)`, `deleteMessage(id)`, `reactMessage(id, emoji)`, `forwardMessage(msgId, convId)`,
`createGroup(name, memberIds): id`, `createDm(userId): id`, `toggleMute(id)`, `toggleArchive(id)`, `markConversationRead(id)`.
Feed: `createPost(text, {imageUrl?, communityId?, channelId?, poll?})`, `toggleLike(postId)`, `reactPost(postId, emoji)`,
`addComment(postId, text)`, `toggleRepost(postId)`, `toggleSave(postId)`, `votePoll(postId, optionId)`, `reportPost(postId, reason)`.
Communities: `createCommunity(name, description, category): id`, `joinCommunity(id)`, `leaveCommunity(id)`,
`createChannel(communityId, name, type)`, `removeMember(communityId, userId)`.
Live: `createRoom(title, kind, topic, scheduledAt?): id`, `joinRoom(id)`, `leaveRoom(id)`, `toggleRaiseHand(id)`, `sendRoomChat(id, text)`.
Moments: `createMoment(text, imageUrl|undefined, audience)`, `deleteMoment(id)`.
Workspace: `createTeam(name, description): id`, `createProject(teamId, name, description): id`,
`addTask(projectId, title, assigneeId?)`, `moveTask(projectId, taskId, status)`, `deleteTask(projectId, taskId)`,
`addFile(teamId, name, size, type)`, `updateProjectNotes(projectId, notes)`.
Business: `createBusiness(name, category, description): id`, `updateBusiness(id, patch)`, `addBusinessAnnouncement(id, title, body)`,
`addBusinessTeamMember(id, userId)`.
Notifications: `markAllNotificationsRead()`, `markNotificationRead(id)`, `setNotifPref(key, value)`.
Calls: `addCall(peerId, kind, direction, durationSec, missed)`.
Settings: `setTheme('dark'|'light')`, `setAccent(...)`, `setTwoFactor(v)`, `revokeSession(id)`, `deleteAccount()`.
Admin: `adminAction(action, detail)` (writes to `state.auditLog`), `suspendUser(id)`, `activateUser(id)`, `verifyUser(id)`,
`setUserRole(id, role)`, `setAdminRole(id, role)`, `resolveReport(id, 'resolved'|'dismissed')`,
`removePost(id)`, `decideVerification(requestId, approved)`, `publishAnnouncement(title, body)`,
`generateApiKey(name): string` (plaintext returned ONCE — show it, never persist), `revokeApiKey(id)`,
`setFeatureFlag(key, value)`, `setAiSettings(patch)`, `sendBroadcast(title, body)`, `adminSetPlanPrice(planId, price)`,
`addInvoice(userId, planId, amount, status): id`, `selectPlan(planId)`, `resetDemoData()`.
Articles: `createArticle(title, body, opts?)`, `updateArticle(id, patch)`, `publishArticle(id)`, `deleteArticle(id)`, `likeArticle(id)`.
Events: `createEvent(title, startAt, endAt, opts?)`, `rsvpEvent(id)`, `cancelRsvpEvent(id)`, `deleteEvent(id)`.
Broadcast: `createBroadcastChannel(name, description, type)`, `subscribeBroadcast(id)`, `postBroadcast(id, text)`, `deleteBroadcast(id)`.
Lists/collections: `createList(name, description, isPublic)`, `addUserToList` / `removeUserFromList` / `deleteList(id)`,
`createCollection(name)`, `savePostToCollection` / `saveArticleToCollection` / `deleteCollection(id)`.
Developer: `registerDevApp(name, description, redirectUris, scopes): {id, clientId}`, `suspendDevApp(id)`,
`createWebhook(appId, url, events): id`, `toggleWebhook(id)`, `deleteWebhook(id)`, `installBot(botId, communityId)`, `removeBot(botId, communityId)`.
Media: `addMediaFile(name, kind, sizeBytes): id`, `deleteMediaFile(id)`.
Support: `createTicket(subject, category, body): id`, `replyTicket(id, text)` (staff reply moves an open ticket to in_progress),
`setTicketStatus(id, status)`.
State also holds: `articles`, `events`, `broadcastChannels`, `lists`, `collections`, `devApps`, `webhooks`, `bots`, `media`,
`tickets`, `invoices`, `verificationRequests`, `featureFlags`, `ai`, `settings`.
GAPS (no store method/field — do not invent one; label the UI honestly): community suspend, user restrict short of
suspend, ticket priority change, invoice update (record refunds as a new `refunded` invoice via `addInvoice`), discount
codes, per-feature AI models / enforced AI quotas / fallback model, platform name/logo/tagline, maintenance mode,
registration on/off, email config, file limits, terms/privacy versions, custom-role login (store roles are only
`user | admin | moderator | support`), report targetType `business` (store type is `post | user | community`).
AI key (memory only): `aiKey`, `setAiKey(k)`.

## Helpers
- `src/lib/utils.ts`: `cx`, `timeAgo`, `formatClock`, `formatDuration`, `initials`, `uid`, `nowIso`, `minutesAgo/hoursAgo/daysAgo`,
  `sha256Hex`, `passwordStrength`, `isValidEmail`, `fileToDataUrl(file)`.
- `src/lib/ai.ts`: `localSummary(text)`, `localTranslate(text,'es'|'fr'|'de')`, `localRewrite(text,'improve'|'shorten'|'expand')`,
  `localAssistantReply(input, context[])`, `callOpenRouter(apiKey, model, messages)` (throws on failure).
- `src/components/ui.tsx`: `Logo`, `Avatar({user,size,showOnline})`, `VerifiedBadge`, `Btn(variant: primary|secondary|ghost|danger|outline)`,
  `Card`, `Input`, `Textarea`, `Label`, `Badge(tone: violet|cyan|green|amber|rose|slate)`, `Toggle`, `Modal({open,onClose,title,wide})`, `Spinner`, `Skeleton`,
  `EmptyState({icon,title,body,action})`, `PageHeader({title,subtitle,action})`, `Stat({label,value,sub})`.
- Types in `src/lib/types.ts`. Colours: navy #0B1020, violet #7857FF, cyan #36D6E7. Dark default. Use `dark:` classes.
- Demo credentials (show ONLY on login screen, labelled demo): demo@musk.app / Demo1234! and admin@musk.app / Admin1234!
- NEVER mention infrastructure, backend, admin activity, or how the system works in USER-facing copy.
- Feature flags in `state.featureFlags` (15): liveRooms, moments, aiAssistant, business, workspace, calls, polls,
  articles, events, channels, developer, bots, media, lists, bookmarks. Labels for all 15 live in
  `FLAG_LABELS` in `src/pages/Admin.tsx`. If a flag is off, the page shows an EmptyState saying the feature is
  currently unavailable. Admin flag toggles gate the user app (Layout checks them).
- Admin portal: `src/pages/Admin.tsx` — white/navy design, nested `<Routes>` under `/admin/*`, role-based visibility
  (admin = Super Admin sees all; moderator: Overview/Content/Communities/Audit; support: Overview/Users/Tickets).
  Developer Centre: `src/pages/Developer.tsx` — route `/developer`, gated by the `developer` flag; its
  `WORKER_ENDPOINTS` table must stay in sync with `worker/src/index.ts` (also served at `GET /api/docs`).
- Worker routes (validated, paginated, rate-limited 100 req/min/IP): see README route list and `GET /api/docs`.
  `POST /api/media` records metadata only — no real R2 upload in the Worker stub.
- Colours: white dominant, Navy #142B4A, Deep Navy #0B1729, Royal Blue #2864DC, Light Blue #EAF2FF, Soft Grey #F3F5F8,
  Border #E3E8EF, Text Grey #64748B, Success #16865B. Inter only. Light default; dark = deep navy. No violet/cyan/
  gradient/glass in Admin or Developer pages (shared `Badge` tone names `violet`/`cyan` are legacy aliases that map
  to navy/royal — do not add new uses).
- Dates: seed uses `minutesAgo/hoursAgo/daysAgo`; moments expire 24h after creation (expiresAt in seed is in the past for old ones — filter `new Date(m.expiresAt) > now`).
- Keep every file self-contained; default-export the page component named in your brief.
