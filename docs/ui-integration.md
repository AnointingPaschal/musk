# MUSK — UI/UX + Navigation Integration

Built 2026-12-01 from the "COMPLETE UI/UX, SIDEBAR, NAVIGATION AND PLATFORM
IMPLEMENTATION" prompt. This doc lists everything the UI coordinator created,
and the exact patches still needed in files that were off-limits during this
round because another coordinator was editing them concurrently (backend-real
work: live Worker API, WebRTC, push, CI). Apply the patches in §3 after that
work lands, then re-run `npm run build && npm test`.

Design: white/navy `#142B4A` / royal `#2864DC`, Inter, light default, thin
`#E3E8EF` borders, Lucide icons only. No gradients, no glass, no fake data.

## 1. Files created

### Shell components — `src/components/`
| File | Purpose |
|---|---|
| `LeftSidebar.tsx` | X-style sidebar (264px expanded, 76px icons-only collapsed/tablet). Logo + collapse toggle (persisted via `setSidebarCollapsed`). Top-level: Home, AI Assistant, Bookmarks, Lists, Settings. Grouped collapsible sections persisted in localStorage `musk-sidebar-groups`: DISCOVER (Explore, Trending, People, Communities, Groups, Watch), COMMUNICATE (Messages, MUSK Live, Audio, Notifications), CREATE (Create Post, Write Article, Upload Video, Create Event, Create Community), PRODUCTIVITY (Workspace, Tasks, Calendar, Notes, Files, Learning), BUSINESS (Business Dashboard, Marketplace, Jobs, Developer Centre). Unread badges for Notifications/Messages (same counting logic as `Layout.tsx`). Large navy Post button → `/home?compose=1`. Profile card with verification badge + account menu (View profile, Edit profile → `/settings`, Account settings, Switch account, Manage subscription → `/settings/billing`, Help centre, Log out). Exports `NAV_GROUPS`, `TOP_NAV_ITEMS`, `NavItemLink`, `useCloseOnOutside`, `POPOVER_ITEM`. |
| `RightSidebar.tsx` | Contextual right rail (300px). `variant` prop: `home` \| `profile` \| `messages` \| `community` \| `workspace` \| `business`, plus `profileUsername` / `conversationId` / `communityId` / `businessId`. Home: search → `/search?q=`, Trending (shared `getTrendingHashtags`), Who to follow, Communities to join, Live now, Upcoming events (RSVP), MUSK news from `state.announcements`, footer links + © 2026 MUSK. Other variants: mutual followers/related accounts, conversation details (members, shared-media count, mute/archive), recommended communities, recent tasks + teams, business analytics + shortcuts. All counts derived from the store. |
| `MobileNavigation.tsx` | Mobile top header (menu, logo, search, bell with badge, avatar) + bottom nav (Home, Explore, centred Compose, Messages, Profile) + slide-out drawer reusing `NAV_GROUPS` from `LeftSidebar.tsx` (never copied). Escape/backdrop close, body-scroll lock. |
| `CommandPalette.tsx` | Ctrl+K/Cmd+K palette (self-contained keydown listener). Fuzzy search over pages, people, posts, communities + 7 actions (Create post, Open messages, Create community, Open settings, Open workspace, Create event, Start AI conversation). Arrow keys + Enter + Escape, `role=listbox`/`option`, focus management. Exports `openCommandPalette()`, `CommandPaletteButton`, `useCommandPalette`. |
| `GlobalCreateMenu.tsx` | Universal create menu: 14 options (post, article, video, poll, community, group, event, workspace, task, business listing, job listing, live session, audio room, survey). Filtered by feature flags + authorization (business listing needs a business profile or Business plan; job listing needs Pro/Business — plan read from `state.myPlanId`). Hidden options omitted, footer notes when options are hidden. Exports `useCreateMenuOptions`. |
| `NotificationBadge.tsx` | Count pill or dot; renders nothing at zero. |
| `Dropdown.tsx` | Generic accessible dropdown (outside-click + Escape, arrow/Home/End navigation, focus returns to trigger). |
| `ConfirmDialog.tsx` | Modal-based confirm dialog with danger variant. |

Not created (already exist in `src/components/ui.tsx`): `Avatar`, `Modal`, `Badge`,
`Btn`, `Card`, `Skeleton`, `EmptyState`, `PageHeader`, `Toasts`. `UserAvatar.tsx`
was skipped — `Avatar` suffices.

### Module data — `src/lib/`
| File | Purpose |
|---|---|
| `modules.tsx` | `ModulesProvider` + `useModules()` slice for data the main store lacks, persisted under localStorage `musk-modules-v1`: groups (with per-group discussions), marketplace listings, jobs, learning courses, files, notes, personal tasks. 4–5 seed items per collection derived from existing seed users. Full CRUD per collection. Audio rooms are NOT duplicated — the main store's `liveRooms` cover them. |

### Module pages — `src/pages/`
| File | Routes | Notes |
|---|---|---|
| `Groups.tsx` | `/groups`, `/groups/:id` | Discovery grid, create modal, detail with members + discussions, join/leave. |
| `Watch.tsx` | `/watch` | Video posts + `state.media` videos + live video rooms. Native `<video>` only where a real stream URL exists; media files without one are honest file cards ("no preview stream stored"). Seed posts carry no media, so a posts-only page would have been empty. |
| `Audio.tsx` | `/audio` | Audio live rooms via main store (`createRoom(kind='audio')`, join/leave, raise hand, room chat). |
| `Calendar.tsx` | `/calendar` | Month grid from `state.events` + module task due dates; create event, RSVP/cancel, delete own. |
| `Marketplace.tsx` | `/marketplace` | Listings grid, search + category filter, create listing, detail, mark sold / delete own, message seller (`createDm` → `/messages/:id`). |
| `Jobs.tsx` | `/jobs` | Search + type filter, apply/save. Posting requires Pro/Business — Free users get an honest upgrade note linking to `/premium`. |
| `Learning.tsx` | `/learning` | Course cards with progress bars, enroll/unenroll, lesson checklist updating progress. |
| `Files.tsx` | `/files` | Files from modules slice + store media; upload reads real `File` metadata (name/size/kind), stores metadata only, with an explicit "contents are never uploaded" note. No fake progress. |
| `Notes.tsx` | `/notes` | Create/edit with real 600 ms debounced autosave + Saved/Saving indicator; delete with inline confirm Modal. |
| `Tasks.tsx` | `/tasks` | Todo/doing/done board, add modal, status move buttons, due date, delete. |
| `Trending.tsx` | `/trending` | Hashtags from shared `getTrendingHashtags(state.posts)` + top posts per tag; tag click → `/search?q=tag`. |
| `People.tsx` | `/people` | User directory with search, follow/unfollow, suggested + all tabs. |

Every page: list + validated create Modal + detail + working actions with
`pushToast` confirmation + search/filter where sensible + `EmptyState` when
empty. No dead buttons, no fake loading delays.

### Admin — `src/components/` + `src/pages/admin/`
| File | Purpose |
|---|---|
| `AdminLayout.tsx` | Enterprise admin shell (~260px sidebar, 9 collapsible groups persisted in `musk-admin-groups`, icons-only collapse in `musk-admin-collapsed`, nav search filter, theme toggle, back-to-app link, bottom admin profile card with settings + logout, mobile drawer). Role-aware: admin sees all; moderator keeps People/Content/Communities/Business/Operations subsets; support keeps People (read) + tickets; Finance hidden for moderator/support with a "Finance is locked — Super Admin only" note. Exports `ADMIN_NAV_GROUPS` (9 groups, 45 items). Accepts `children` + optional `title`. |
| `admin/Health.tsx` | `/admin/health` — store-derived counts only (users/posts/messages, media bytes, local-store size estimate, live rooms, open reports/tickets, feature-flag status). Uptime is a ticking counter labelled "this browser session only — not server uptime". Copy states there is no server health endpoint. |
| `admin/Verification.tsx` | `/admin/verification` — `state.verificationRequests` (user + business, pending/approved/rejected tabs), approve/reject via `decideVerification` + audit entry + toast. |
| `admin/LiveAdmin.tsx` | `/admin/live` — `state.liveRooms` with host/audience/speakers/raised-hand/chat counts, search, room detail (latest chat), Announce (real `sendRoomChat` write), End room (honestly labelled a local admin-session flag — the store has no end-room method; it hides the room here + audit entry, does not remove it from the app). |
| `admin/NotificationsAdmin.tsx` | `/admin/notifications` — `sendBroadcast` form with validation (title required ≤120 chars, body required) + recent-broadcasts list de-duplicated from announcement notifications. Copy states there is no email/push delivery in this build. |

`admin/TicketsAdmin.tsx` was deliberately NOT created — `/admin/tickets` already
exists in `Admin.tsx` (`TicketsSection`).

### Tests
- `tests/ui-modules.test.tsx` — 17 tests: each new module page renders with
  seed data + 4 interaction tests (create group, create task, follow person,
  apply for job).
- `tests/admin-layout.test.tsx` — 12 tests: `ADMIN_NAV_GROUPS` coverage,
  role visibility (admin/support/moderator), search filtering, theme toggle,
  each admin sub-page renders + working actions.

## 2. Routes wired (done in `src/App.tsx`)

`App.tsx` now wraps `<Routes>` in `<ModulesProvider>` (from `./lib/modules`)
and adds, inside the signed-in `<Layout>` route group: `/groups`,
`/groups/:id`, `/watch`, `/audio`, `/calendar`, `/marketplace`, `/jobs`,
`/learning`, `/files`, `/notes`, `/tasks`, `/trending`, `/people`.
Verified: every `to:` target in `LeftSidebar.tsx` / `GlobalCreateMenu.tsx` /
`MobileNavigation.tsx` now resolves to a real route (checked by grep after
the edit). `/articles` and `/developer` already existed.

## 3. Patch instructions (files that were off-limits — apply after the backend round lands)

### 3a. `src/components/Layout.tsx` — swap in the new shell
Current `Layout.tsx` still renders its own inline sidebar, right rail, top
bar and mobile nav. Replace, keeping the existing demo banner, `<Outlet />`,
`<Toasts>` and the `openComposer` (`/home?compose=1`) behaviour:
1. Import at top:
   `import LeftSidebar from './LeftSidebar'`,
   `import RightSidebar from './RightSidebar'`,
   `import MobileNavigation from './MobileNavigation'`,
   `import CommandPalette from './CommandPalette'`.
2. Replace the entire `<aside …>…</aside>` left-sidebar block (from the
   `{/* Left sidebar` comment through its closing `</aside>`) with
   `<LeftSidebar />`.
3. Replace the right-sidebar `<aside … aria-label="Discover">…</aside>` block
   with `<RightSidebar variant="home" />` (pass `variant="profile"` +
   `profileUsername`, `variant="messages"` + `conversationId`, etc. only if a
   future refactor routes those props — the default home variant is correct
   for now; the contextual variants are ready to use).
4. Replace the mobile top-bar buttons / floating compose button / mobile
   bottom `<nav … aria-label="Mobile">` block with `<MobileNavigation />`
   (keep the existing header search form on desktop — `MobileNavigation`
   only renders its header on `md:hidden` screens).
5. Render `<CommandPalette />` once, next to `<Toasts />` at the bottom of
   the component (it registers its own Ctrl+K listener; nothing else needed).
6. The old `NAV`, `MOBILE_NAV`, `MORE_ITEMS`, `badgeFor`, `trending`,
   `whoToFollow`, `liveRooms` locals in `Layout.tsx` become unused — delete
   them and their now-unused imports (`NavLink`, `getTrendingHashtags`,
   `Avatar`, `VerifiedBadge`, most lucide icons) so `tsc` stays clean.
7. Keep the `md:pl-[76px] lg:pl-[250px] lg:pr-[300px]` content wrapper classes
   — they match the new sidebar widths (264px expanded ≈ 250px padding is
   close; bump `lg:pl-[250px]` to `lg:pl-[264px]` when the sidebar is
   expanded if the 14px gap is noticeable).

### 3b. `src/pages/Admin.tsx` — use `AdminLayout` + new admin routes
1. Import at top:
   `import AdminLayout from '../components/AdminLayout'`,
   `import HealthPage from './admin/Health'`,
   `import VerificationPage from './admin/Verification'`,
   `import LiveAdminPage from './admin/LiveAdmin'`,
   `import NotificationsAdminPage from './admin/NotificationsAdmin'`.
2. Wrap the `<Routes>` block's content in `<AdminLayout>` (replace the
   current outer `<div>`/sidebar markup in `AdminPage` with
   `<AdminLayout title="…">…existing Routes…</AdminLayout>`; delete the
   inline `NAV` array and sidebar JSX, keeping `Guard`, `FLAG_LABELS` and
   all section components).
3. In the `<Routes>` inside `AdminPage`, add:
   `<Route path="verification" element={<Guard roles={['admin','support']}><VerificationPage /></Guard>} />`
   `<Route path="live" element={<Guard roles={['admin','moderator']}><LiveAdminPage /></Guard>} />`
   and swap the two aliases:
   `<Route path="health" element={<Guard roles={['admin']}><HealthPage /></Guard>} />`
   (replacing the current `AnalyticsSection` alias)
   `<Route path="notifications" element={<Guard roles={['admin']}><NotificationsAdminPage /></Guard>} />`
   (replacing the current `SettingsSection` alias).
4. Optional: replace the inline `NAV` with `ADMIN_NAV_GROUPS` imported from
   `AdminLayout` so the two never drift (same item paths; section keys in
   `Admin.tsx` are unchanged).

### 3c. `src/pages/Notifications.tsx` — add the Verified tab
The spec asks for tabs All / Verified / Mentions. The page currently has a
read filter (All/Unread) plus category tabs including Mentions, but no
Verified tab. Add to the category tab list:
`{ id: 'verified', label: 'Verified', match: (n) => { const sender = state.users.find(u => u.id === n.actorId); return !!sender?.verified } }`
— verify the actual actor field name on `MuskNotification` in
`src/lib/types.ts` before writing it (`actorId` is a guess; check first).
Place the tab next to Mentions; it filters the same list, no new data needed.

### 3d. `src/pages/Feed.tsx` — tabs already complete
No patch needed: tabs are For you / Following / Communities / Latest / Media
(+ Popular). Verified 2026-12-01.

### 3e. `src/pages/Profile.tsx` — tabs already complete
No patch needed: tabs are Posts / Replies / Media / Articles. Verified
2026-12-01.

### 3f. `src/main.tsx` — nothing needed
`CommandPalette` is self-contained (own keydown listener) and
`GlobalCreateMenu` is rendered by `LeftSidebar`/`MobileNavigation` once the
Layout patch lands, so `main.tsx` needs no change. (The backend round added
the QueryClient + service-worker registration there — do not disturb it.)

## 4. Known gaps / honest notes
- `/accessibility` has no route: the `RightSidebar` footer links it to `/help`
  instead (commented in code).
- Command-palette post results navigate to `/home` — there is no post-detail
  route; noted in a code comment in `CommandPalette.tsx`.
- `LeftSidebar` "Edit profile" goes to `/settings` (overview) — Settings has
  no `profile` section; verified in `Settings.tsx`.
- Feed composer has no `poll=1` URL param — `/home?compose=1&poll=1` (from
  `GlobalCreateMenu`) just opens the composer.
- `LiveAdmin` End-room is a local admin-session flag only (no store method).
- `Health` uptime is browser-session only; `NotificationsAdmin` has no
  email/push delivery. Both say so in the UI.
- The backend round concurrently renamed `Badge` tones in `ui.tsx`
  (`violet`/`cyan` → `royal`/`lightblue`); all new files use the new names.
  Any remaining `tone="violet"` in older pages is that round's to fix.

## 5. Verification (run by the coordinator after integration)
- `npm run build` — **passes** (tsc + vite, 12.4s; only the pre-existing >500kB chunk warning).
- `npm test` — **166/166 passing, 13 test files** (includes the backend round's
  tests; the UI round added 29: 17 ui-modules + 12 admin-layout).
- `npx tsc -p worker/tsconfig.json --noEmit` — **exit 0**.
- Preview + curl — **200** on `/`, `/home`, `/admin`, `/help`, `/groups`,
  `/watch`, `/marketplace`, `/jobs`, `/learning`, `/calendar`, `/files`,
  `/trending`, `/people`, `/audio`, `/tasks`, `/notes` (16 routes checked).
- Route audit: all 13 new routes present in `src/App.tsx` (65 paths total);
  every nav target in `LeftSidebar` / `GlobalCreateMenu` / `MobileNavigation`
  resolves to a real route.
- No `TODO`/`FIXME` in any file created this round.
