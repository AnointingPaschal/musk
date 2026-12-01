import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useStore } from './lib/store'
import Layout from './components/Layout'
import AuthPage from './pages/Auth'
import FeedPage from './pages/Feed'
import ChatPage from './pages/Chat'
import CallsPage from './pages/Calls'
import CommunitiesPage from './pages/Communities'
import LivePage from './pages/Live'
import MomentsPage from './pages/Moments'
import WorkspacePage from './pages/Workspace'
import AIPage from './pages/AI'
import BusinessPage from './pages/Business'
import NotificationsPage from './pages/Notifications'
import SettingsPage from './pages/Settings'
import ProfilePage from './pages/Profile'
import AdminPage from './pages/Admin'
import { EmptyState } from './components/ui'
import { ShieldAlert } from 'lucide-react'
import type { ReactNode } from 'react'

function RequireAuth({ children }: { children: ReactNode }) {
  const { me } = useStore()
  const loc = useLocation()
  if (!me) return <Navigate to="/auth" state={{ from: loc.pathname }} replace />
  return <>{children}</>
}

function RequireAdmin({ children }: { children: ReactNode }) {
  const { me } = useStore()
  if (!me) return <Navigate to="/auth" replace />
  if (me.role !== 'admin' && me.role !== 'moderator' && me.role !== 'support') {
    return <EmptyState icon={<ShieldAlert size={26} />} title="Admin access only" body="Your account does not have permission to open the admin portal." />
  }
  return <>{children}</>
}

export default function App() {
  return (
    <Routes>
      <Route path="/auth" element={<AuthPage />} />
      <Route element={<RequireAuth><Layout /></RequireAuth>}>
        <Route index element={<FeedPage />} />
        <Route path="chat" element={<ChatPage />} />
        <Route path="calls" element={<CallsPage />} />
        <Route path="communities" element={<CommunitiesPage />} />
        <Route path="communities/:id" element={<CommunitiesPage />} />
        <Route path="live" element={<LivePage />} />
        <Route path="moments" element={<MomentsPage />} />
        <Route path="workspace" element={<WorkspacePage />} />
        <Route path="ai" element={<AIPage />} />
        <Route path="business" element={<BusinessPage />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="profile/:username" element={<ProfilePage />} />
      </Route>
      <Route path="/admin/*" element={<RequireAdmin><AdminPage /></RequireAdmin>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
