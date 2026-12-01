import { Link, Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom'
import { useStore } from './lib/store'
import Layout from './components/Layout'
import AuthPage from './pages/Auth'
import LandingPage from './pages/Landing'
import PublicPage from './pages/Public'
import FeedPage from './pages/Feed'
import ExplorePage from './pages/Explore'
import SearchPage from './pages/Search'
import ChatPage from './pages/Chat'
import CallsPage from './pages/Calls'
import CommunitiesPage from './pages/Communities'
import ChannelsPage from './pages/Channels'
import LivePage from './pages/Live'
import MomentsPage from './pages/Moments'
import ArticlesPage from './pages/Articles'
import EventsPage from './pages/Events'
import BookmarksPage from './pages/Bookmarks'
import ListsPage from './pages/Lists'
import MediaPage from './pages/Media'
import WorkspacePage from './pages/Workspace'
import AIPage from './pages/AI'
import BusinessPage from './pages/Business'
import PublicBusinessPage from './pages/PublicBusiness'
import DeveloperPage from './pages/Developer'
import PublicDeveloperPage from './pages/PublicDeveloper'
import OnboardingPage from './pages/Onboarding'
import PremiumPage from './pages/Premium'
import NotificationsPage from './pages/Notifications'
import SettingsPage from './pages/Settings'
import ProfilePage from './pages/Profile'
import AdminPage from './pages/Admin'
import GroupsPage from './pages/Groups'
import WatchPage from './pages/Watch'
import AudioPage from './pages/Audio'
import CalendarPage from './pages/Calendar'
import MarketplacePage from './pages/Marketplace'
import JobsPage from './pages/Jobs'
import LearningPage from './pages/Learning'
import FilesPage from './pages/Files'
import NotesPage from './pages/Notes'
import TasksPage from './pages/Tasks'
import TrendingPage from './pages/Trending'
import PeoplePage from './pages/People'
import { ModulesProvider } from './lib/modules'
import { EmptyState } from './components/ui'
import { ShieldAlert, Compass } from 'lucide-react'
import type { ReactNode } from 'react'

function RequireAuth({ children }: { children: ReactNode }) {
  const { me } = useStore()
  const loc = useLocation()
  if (!me) return <Navigate to="/login" state={{ from: loc.pathname }} replace />
  return <>{children}</>
}

function RequireAdmin({ children }: { children: ReactNode }) {
  const { me } = useStore()
  if (!me) return <Navigate to="/login" replace />
  if (me.role !== 'admin' && me.role !== 'moderator' && me.role !== 'support') {
    return (
      <div className="mx-auto flex min-h-screen max-w-2xl items-center px-4">
        <EmptyState icon={<ShieldAlert size={26} />} title="Admin access only" body="Your account does not have permission to open the admin portal." action={<Link to="/home" className="text-sm font-semibold text-royal">Back to Home</Link>} />
      </div>
    )
  }
  return <>{children}</>
}

function HomeRoute() {
  const { me } = useStore()
  if (!me) return <LandingPage />
  return <Navigate to="/home" replace />
}

// /business and /developers branch on auth, like HomeRoute: the public
// showcase for visitors, the dashboard inside the app shell once signed in.
// The nested index route only renders when the branch renders <Layout />.
function BusinessRoute() {
  const { me } = useStore()
  if (!me) return <PublicBusinessPage />
  return <RequireAuth><Layout /></RequireAuth>
}

function DeveloperRoute() {
  const { me } = useStore()
  if (!me) return <PublicDeveloperPage />
  return <RequireAuth><Layout /></RequireAuth>
}

function JoinRedirect() {
  const { id } = useParams()
  return <Navigate to={id ? `/messages/${id}` : '/messages'} replace />
}

function NotFound() {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-2xl items-center px-4">
      <EmptyState icon={<Compass size={26} />} title="Page not found" body="This page does not exist or has moved." action={<Link to="/home" className="text-sm font-semibold text-royal">Back to Home</Link>} />
    </div>
  )
}

export default function App() {
  return (
    <ModulesProvider>
    <Routes>
      {/* Public */}
      <Route path="/" element={<HomeRoute />} />
      <Route path="/about" element={<PublicPage page="about" />} />
      <Route path="/features" element={<PublicPage page="features" />} />
      <Route path="/pricing" element={<PublicPage page="pricing" />} />
      <Route path="/contact" element={<PublicPage page="contact" />} />
      <Route path="/privacy" element={<PublicPage page="privacy" />} />
      <Route path="/terms" element={<PublicPage page="terms" />} />
      <Route path="/status" element={<PublicPage page="status" />} />
      <Route path="/support" element={<PublicPage page="support" />} />
      <Route path="/help" element={<PublicPage page="support" />} />
      <Route path="/premium" element={<PremiumPage />} />
      {/* Auth — /auth kept as a redirect for old links */}
      <Route path="/auth" element={<Navigate to="/login" replace />} />
      <Route path="/login" element={<AuthPage />} />
      <Route path="/register" element={<AuthPage />} />
      <Route path="/forgot-password" element={<AuthPage />} />
      {/* Onboarding — after registration, inside auth but outside the app shell */}
      <Route path="/onboarding" element={<RequireAuth><OnboardingPage /></RequireAuth>} />
      {/* Branched public / dashboard routes */}
      <Route path="/business" element={<BusinessRoute />}>
        <Route index element={<BusinessPage />} />
      </Route>
      <Route path="/developers" element={<DeveloperRoute />}>
        <Route index element={<DeveloperPage />} />
      </Route>
      <Route path="/developer" element={<Navigate to="/developers" replace />} />

      {/* Signed-in app */}
      <Route element={<RequireAuth><Layout /></RequireAuth>}>
        <Route path="/home" element={<FeedPage />} />
        <Route path="/explore" element={<ExplorePage />} />
        <Route path="/search" element={<SearchPage />} />
        <Route path="/notifications" element={<NotificationsPage />} />
        <Route path="/messages" element={<ChatPage />} />
        <Route path="/messages/:id" element={<ChatPage />} />
        <Route path="/chat" element={<Navigate to="/messages" replace />} />
        <Route path="/chat/:id" element={<ChatPage />} />
        <Route path="/calls" element={<CallsPage />} />
        <Route path="/communities" element={<CommunitiesPage />} />
        <Route path="/communities/:id" element={<CommunitiesPage />} />
        <Route path="/channels/:id" element={<ChannelsPage />} />
        <Route path="/live" element={<LivePage />} />
        <Route path="/live/:id" element={<LivePage />} />
        <Route path="/moments" element={<MomentsPage />} />
        <Route path="/articles" element={<ArticlesPage />} />
        <Route path="/articles/:slug" element={<ArticlesPage />} />
        <Route path="/events" element={<EventsPage />} />
        <Route path="/events/:id" element={<EventsPage />} />
        <Route path="/bookmarks" element={<BookmarksPage />} />
        <Route path="/lists" element={<ListsPage />} />
        <Route path="/media" element={<MediaPage />} />
        <Route path="/workspace" element={<WorkspacePage />} />
        <Route path="/workspace/:id" element={<WorkspacePage />} />
        <Route path="/ai" element={<AIPage />} />
        <Route path="/groups" element={<GroupsPage />} />
        <Route path="/groups/:id" element={<GroupsPage />} />
        <Route path="/watch" element={<WatchPage />} />
        <Route path="/audio" element={<AudioPage />} />
        <Route path="/calendar" element={<CalendarPage />} />
        <Route path="/marketplace" element={<MarketplacePage />} />
        <Route path="/jobs" element={<JobsPage />} />
        <Route path="/learning" element={<LearningPage />} />
        <Route path="/files" element={<FilesPage />} />
        <Route path="/notes" element={<NotesPage />} />
        <Route path="/tasks" element={<TasksPage />} />
        <Route path="/trending" element={<TrendingPage />} />
        <Route path="/people" element={<PeoplePage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/profile/:username" element={<ProfilePage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/settings/:section" element={<SettingsPage />} />
        <Route path="/join/:id/:code" element={<JoinRedirect />} />
      </Route>

      {/* Admin */}
      <Route path="/admin/*" element={<RequireAdmin><AdminPage /></RequireAdmin>} />

      <Route path="*" element={<NotFound />} />
    </Routes>
    </ModulesProvider>
  )
}
