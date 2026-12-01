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
Admin: `suspendUser(id)`, `activateUser(id)`, `verifyUser(id)`, `setUserRole(id, role)`, `resolveReport(id, 'resolved'|'dismissed')`,
`removePost(id)`, `decideVerification(requestId, approved)`, `publishAnnouncement(title, body)`,
`generateApiKey(name): string` (plaintext returned ONCE — show it, never persist), `revokeApiKey(id)`,
`setFeatureFlag(key, value)`, `setAiSettings(patch)`, `sendBroadcast(title, body)`, `resetDemoData()`.
AI key (memory only): `aiKey`, `setAiKey(k)`.

## Helpers
- `src/lib/utils.ts`: `cx`, `timeAgo`, `formatClock`, `formatDuration`, `initials`, `uid`, `nowIso`, `minutesAgo/hoursAgo/daysAgo`,
  `sha256Hex`, `passwordStrength`, `isValidEmail`, `fileToDataUrl(file)`.
- `src/lib/ai.ts`: `localSummary(text)`, `localTranslate(text,'es'|'fr'|'de')`, `localRewrite(text,'improve'|'shorten'|'expand')`,
  `localAssistantReply(input, context[])`, `callOpenRouter(apiKey, model, messages)` (throws on failure).
- `src/components/ui.tsx`: `Logo`, `Avatar({user,size,showOnline})`, `VerifiedBadge`, `Btn(variant: primary|secondary|ghost|danger|outline)`,
  `Card`, `Input`, `Textarea`, `Label`, `Badge(tone)`, `Toggle`, `Modal({open,onClose,title,wide})`, `Spinner`, `Skeleton`,
  `EmptyState({icon,title,body,action})`, `PageHeader({title,subtitle,action})`, `Stat({label,value,sub})`.
- Types in `src/lib/types.ts`. Colours: navy #0B1020, violet #7857FF, cyan #36D6E7. Dark default. Use `dark:` classes.
- Demo credentials (show ONLY on login screen, labelled demo): demo@musk.app / Demo1234! and admin@musk.app / Admin1234!
- NEVER mention infrastructure, backend, admin activity, or how the system works in USER-facing copy.
- Feature flags in `state.featureFlags`: liveRooms, moments, aiAssistant, business, workspace, calls, polls.
  If a flag is off, the page shows an EmptyState saying the feature is currently unavailable.
- Dates: seed uses `minutesAgo/hoursAgo/daysAgo`; moments expire 24h after creation (expiresAt in seed is in the past for old ones — filter `new Date(m.expiresAt) > now`).
- Keep every file self-contained; default-export the page component named in your brief.
