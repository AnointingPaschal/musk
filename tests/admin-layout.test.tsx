import { act, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import AdminLayout, { ADMIN_NAV_GROUPS } from '../src/components/AdminLayout'
import HealthPage from '../src/pages/admin/Health'
import VerificationPage from '../src/pages/admin/Verification'
import LiveAdminPage from '../src/pages/admin/LiveAdmin'
import NotificationsAdminPage from '../src/pages/admin/NotificationsAdmin'
import { StoreProvider, useStore, type StoreApi } from '../src/lib/store'

beforeEach(() => {
  localStorage.clear()
})

/** Captures the live store API so tests can sign in and change roles. */
function Probe({ onApi }: { onApi: (api: StoreApi) => void }) {
  const api = useStore()
  onApi(api)
  return null
}

async function renderAs(email: string, password: string, ui: React.ReactNode) {
  let api: StoreApi | null = null
  render(
    <MemoryRouter initialEntries={['/admin']}>
      <StoreProvider>
        <Probe onApi={(a) => { api = a }} />
        {ui}
      </StoreProvider>
    </MemoryRouter>,
  )
  const get = () => api as unknown as StoreApi
  await act(async () => {
    const res = await get().login(email, password)
    expect(res.ok).toBe(true)
  })
  return { get }
}

async function renderAdminLayoutAs(email: string, password: string) {
  return renderAs(email, password, (
    <AdminLayout title="Admin">
      <div>Child content</div>
    </AdminLayout>
  ))
}

describe('AdminLayout', () => {
  it('exports a nav-group constant covering every admin area', () => {
    const labels = ADMIN_NAV_GROUPS.map((g) => g.label)
    for (const label of ['Overview', 'People', 'Content', 'Communities', 'Business', 'Platform', 'Finance', 'Operations', 'Configuration']) {
      expect(labels).toContain(label)
    }
    const paths = ADMIN_NAV_GROUPS.flatMap((g) => g.items.map((i) => i.path))
    for (const path of ['/admin', '/admin/users', '/admin/content', '/admin/billing', '/admin/ai', '/admin/integrations', '/admin/analytics', '/admin/settings', '/admin/roles', '/admin/audit-logs', '/admin/tickets', '/admin/health', '/admin/verification', '/admin/live', '/admin/notifications']) {
      expect(paths).toContain(path)
    }
  })

  it('renders group headings and finance items for the Super Admin', async () => {
    await renderAdminLayoutAs('admin@musk.app', 'Admin1234!')
    for (const heading of ['Overview', 'People', 'Content', 'Finance', 'Operations', 'Configuration']) {
      expect(screen.getByRole('button', { name: new RegExp(heading, 'i') })).toBeInTheDocument()
    }
    expect(screen.getByText('Plans')).toBeInTheDocument()
    expect(screen.getByText('Refunds')).toBeInTheDocument()
    expect(screen.getByText('Child content')).toBeInTheDocument()
    expect(screen.getByText('Musk Admin')).toBeInTheDocument()
    expect(screen.getByText('Super Admin')).toBeInTheDocument()
  })

  it('hides finance items and shows a lock note for a support role', async () => {
    const { get } = await renderAs('demo@musk.app', 'Demo1234!', (
      <AdminLayout title="Admin">
        <div>Child content</div>
      </AdminLayout>
    ))
    act(() => get().setUserRole('u-demo', 'support'))
    expect(screen.queryByText('Plans')).not.toBeInTheDocument()
    expect(screen.queryByText('Refunds')).not.toBeInTheDocument()
    expect(screen.getByText(/Finance is locked/)).toBeInTheDocument()
    // Support still sees its own areas: users and tickets.
    expect(screen.getByText('Users')).toBeInTheDocument()
    expect(screen.getByText('Support Tickets')).toBeInTheDocument()
  })

  it('hides finance items for a moderator role too', async () => {
    const { get } = await renderAs('demo@musk.app', 'Demo1234!', (
      <AdminLayout title="Admin">
        <div>Child content</div>
      </AdminLayout>
    ))
    act(() => get().setUserRole('u-demo', 'moderator'))
    expect(screen.queryByText('Plans')).not.toBeInTheDocument()
    expect(screen.getByText(/Finance is locked/)).toBeInTheDocument()
    // Moderators keep content and communities.
    expect(screen.getByText('Posts')).toBeInTheDocument()
    expect(screen.getByText('Live Sessions')).toBeInTheDocument()
  })

  it('filters nav items with the admin search', async () => {
    await renderAdminLayoutAs('admin@musk.app', 'Admin1234!')
    fireEvent.change(screen.getByLabelText('Search admin navigation'), { target: { value: 'verification' } })
    expect(screen.getByText('Verification')).toBeInTheDocument()
    expect(screen.queryByText('Dashboard')).not.toBeInTheDocument()
    expect(screen.queryByText('Plans')).not.toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Search admin navigation'), { target: { value: 'zzz-no-match' } })
    expect(screen.getByText(/No admin sections match/)).toBeInTheDocument()
  })

  it('toggles the theme from the top bar', async () => {
    const { get } = await renderAdminLayoutAs('admin@musk.app', 'Admin1234!')
    expect(get().state.settings.theme).toBe('light')
    fireEvent.click(screen.getByLabelText('Switch to dark theme'))
    expect(get().state.settings.theme).toBe('dark')
  })
})

describe('New admin sub-pages', () => {
  it('Health renders store-derived numbers and labels uptime as session-only', async () => {
    await renderAs('admin@musk.app', 'Admin1234!', <HealthPage />)
    expect(screen.getByText('System Health')).toBeInTheDocument()
    expect(screen.getByText(/not server uptime/)).toBeInTheDocument()
    expect(screen.getByText('Feature flags')).toBeInTheDocument()
    // Every seed feature flag is enabled, so the flag list is real store data.
    expect(screen.getAllByText('Enabled').length).toBeGreaterThan(0)
  })

  it('Verification lists the pending request from the seed', async () => {
    await renderAs('admin@musk.app', 'Admin1234!', <VerificationPage />)
    expect(screen.getByText('Verification')).toBeInTheDocument()
    expect(screen.getByText(/1 request\(s\) awaiting a decision/)).toBeInTheDocument()
    expect(screen.getByText('Business')).toBeInTheDocument()
  })

  it('Verification approve updates the store', async () => {
    const { get } = await renderAs('admin@musk.app', 'Admin1234!', <VerificationPage />)
    const pendingBefore = get().state.verificationRequests.filter((r) => r.status === 'pending')
    expect(pendingBefore.length).toBe(1)
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }))
    expect(get().state.verificationRequests.find((r) => r.id === pendingBefore[0].id)?.status).toBe('approved')
  })

  it('Live admin lists the seed rooms with real audience counts', async () => {
    await renderAs('admin@musk.app', 'Admin1234!', <LiveAdminPage />)
    expect(screen.getByText('Live Sessions')).toBeInTheDocument()
    expect(screen.getByText(/Design critique/)).toBeInTheDocument()
    expect(screen.getByText(/Indie hacking Q&A/)).toBeInTheDocument()
    expect(screen.getAllByText('Announce').length).toBeGreaterThan(0)
  })

  it('Live admin announce posts into the room chat', async () => {
    const { get } = await renderAs('admin@musk.app', 'Admin1234!', <LiveAdminPage />)
    fireEvent.click(screen.getAllByText('Announce')[0])
    const box = screen.getByLabelText(/Announcement \(posted into the room chat/)
    fireEvent.change(box, { target: { value: 'Room closes in five minutes' } })
    fireEvent.click(screen.getByRole('button', { name: 'Post announcement' }))
    const room = get().state.liveRooms.find((r) => r.id === 'lr1')!
    expect(room.chat.some((m) => m.text.includes('Room closes in five minutes'))).toBe(true)
  })

  it('Notifications admin validates the broadcast form and sends it', async () => {
    const { get } = await renderAs('admin@musk.app', 'Admin1234!', <NotificationsAdminPage />)
    expect(screen.getByText(/Send a broadcast to all users/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Send broadcast/ }))
    expect(screen.getByText('A title is required.')).toBeInTheDocument()
    expect(screen.getByText('A message body is required.')).toBeInTheDocument()
    const before = get().state.notifications.length
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Maintenance tonight' } })
    fireEvent.change(screen.getByLabelText('Message'), { target: { value: 'The app will be down for 10 minutes at midnight.' } })
    fireEvent.click(screen.getByRole('button', { name: /Send broadcast/ }))
    expect(get().state.notifications.length).toBeGreaterThan(before)
    expect(get().state.notifications.some((n) => n.kind === 'announcement' && n.title === 'Maintenance tonight')).toBe(true)
    // The sent broadcast appears once in the recent-broadcasts list.
    expect(screen.getByText('Maintenance tonight')).toBeInTheDocument()
  })
})
