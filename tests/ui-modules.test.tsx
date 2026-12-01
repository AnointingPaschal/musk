import { act, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import { StoreProvider, useStore, type StoreApi } from '../src/lib/store'
import { ModulesProvider } from '../src/lib/modules'
import GroupsPage from '../src/pages/Groups'
import WatchPage from '../src/pages/Watch'
import AudioPage from '../src/pages/Audio'
import CalendarPage from '../src/pages/Calendar'
import MarketplacePage from '../src/pages/Marketplace'
import JobsPage from '../src/pages/Jobs'
import LearningPage from '../src/pages/Learning'
import FilesPage from '../src/pages/Files'
import NotesPage from '../src/pages/Notes'
import TasksPage from '../src/pages/Tasks'
import TrendingPage from '../src/pages/Trending'
import PeoplePage from '../src/pages/People'

beforeEach(() => {
  localStorage.clear()
})

/** Renders a page inside the real store + modules slice + router, signed in
 * as the demo user (myPlanId is plan-pro in the seed). */
async function renderSignedIn(element: React.ReactElement, initialEntries: string[] = ['/']) {
  let api: StoreApi | null = null
  function Probe() {
    api = useStore()
    return null
  }
  render(
    <MemoryRouter initialEntries={initialEntries}>
      <StoreProvider>
        <ModulesProvider>
          <Probe />
          {element}
        </ModulesProvider>
      </StoreProvider>
    </MemoryRouter>,
  )
  const get = () => api as unknown as StoreApi
  await act(async () => {
    await get().login('demo@musk.app', 'Demo1234!')
  })
  return { get }
}

describe('new module pages render with seed data', () => {
  it('Groups lists the seed groups', async () => {
    await renderSignedIn(<GroupsPage />)
    expect(await screen.findByText('Lisbon Light Walkers')).toBeInTheDocument()
    expect(screen.getByText('Indie Builders Circle')).toBeInTheDocument()
  })

  it('Groups detail shows the discussion and members', async () => {
    await renderSignedIn(
      <Routes>
        <Route path="/groups/:id" element={<GroupsPage />} />
      </Routes>,
      ['/groups/mod-group-1'],
    )
    expect(await screen.findByText('Discussion')).toBeInTheDocument()
    // Maya Chen appears both as a discussion author and in the member list.
    expect(screen.getAllByText('Maya Chen').length).toBeGreaterThanOrEqual(1)
    expect(screen.getByText('Members (3)')).toBeInTheDocument()
  })

  it('Watch shows the seed video from the media library', async () => {
    await renderSignedIn(<WatchPage />)
    expect(await screen.findByText('onboarding-walkthrough.mp4')).toBeInTheDocument()
  })

  it('Audio lists the live audio room', async () => {
    await renderSignedIn(<AudioPage />)
    expect(await screen.findByText('Design critique — live portfolio reviews')).toBeInTheDocument()
  })

  it('Calendar renders the current month', async () => {
    await renderSignedIn(<CalendarPage />)
    expect(await screen.findByText('Calendar')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Today' })).toBeInTheDocument()
  })

  it('Marketplace lists the seed listings', async () => {
    await renderSignedIn(<MarketplacePage />)
    expect(await screen.findByText('Sony A7 III camera body')).toBeInTheDocument()
    expect(screen.getByText('Herman Miller Aeron chair')).toBeInTheDocument()
  })

  it('Jobs lists the seed jobs', async () => {
    await renderSignedIn(<JobsPage />)
    expect(await screen.findByText('Senior Product Designer')).toBeInTheDocument()
    expect(screen.getByText('Frontend Engineer (React)')).toBeInTheDocument()
  })

  it('Learning lists the seed courses with progress', async () => {
    await renderSignedIn(<LearningPage />)
    expect(await screen.findByText('Design Systems in Practice')).toBeInTheDocument()
    expect(screen.getByText('Photography: Chasing Light')).toBeInTheDocument()
  })

  it('Files lists module files and the media library', async () => {
    await renderSignedIn(<FilesPage />)
    // brand-tokens-v3.fig is in both the module files and the seed media library.
    expect((await screen.findAllByText('brand-tokens-v3.fig')).length).toBe(2)
    expect(screen.getByText('lisbon-golden-hour.jpg')).toBeInTheDocument()
  })

  it('Notes lists the seed notes', async () => {
    await renderSignedIn(<NotesPage />)
    expect(await screen.findByText('Lisbon field guide follow-up')).toBeInTheDocument()
    expect(screen.getByText('Demo night checklist')).toBeInTheDocument()
  })

  it('Tasks shows the seed board', async () => {
    await renderSignedIn(<TasksPage />)
    expect(await screen.findByText('Write launch copy')).toBeInTheDocument()
    expect(screen.getByText('New hero exploration')).toBeInTheDocument()
  })

  it('Trending shows hashtags from real posts', async () => {
    await renderSignedIn(<TrendingPage />)
    // getTrendingHashtags lowercases tags, matching Explore.
    expect(await screen.findByText('#photography')).toBeInTheDocument()
  })

  it('People suggests users the demo user does not follow yet', async () => {
    await renderSignedIn(<PeoplePage />)
    expect(await screen.findByText('Ana Petrova')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('tab', { name: /Everyone/ }))
    expect(screen.getByText('Maya Chen')).toBeInTheDocument()
  })
})

describe('module interactions', () => {
  it('creates a group and shows it in the list', async () => {
    await renderSignedIn(<GroupsPage />)
    expect(await screen.findByText('Lisbon Light Walkers')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /New group/ }))
    fireEvent.change(screen.getByLabelText('Group name'), { target: { value: 'Test Hikers Club' } })
    fireEvent.click(screen.getByRole('button', { name: 'Create group' }))
    expect(await screen.findByText('Test Hikers Club')).toBeInTheDocument()
  })

  it('creates a task and shows it on the board', async () => {
    await renderSignedIn(<TasksPage />)
    expect(await screen.findByText('Write launch copy')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /New task/ }))
    fireEvent.change(screen.getByLabelText('Task'), { target: { value: 'Ship the test build' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add task' }))
    expect(await screen.findByText('Ship the test build')).toBeInTheDocument()
  })

  it('follows a suggested person from the People page', async () => {
    const { get } = await renderSignedIn(<PeoplePage />)
    expect(await screen.findByText('Ana Petrova')).toBeInTheDocument()
    expect(get().me?.following.includes('u-ana')).toBe(false)
    // Suggested list is sorted by followers; Ana Petrova is first.
    fireEvent.click(screen.getAllByRole('button', { name: 'Follow' })[0])
    expect(get().me?.following.includes('u-ana')).toBe(true)
    // The suggested list re-renders without Ana once she is followed.
    expect(screen.queryByText('Ana Petrova')).not.toBeInTheDocument()
  })

  it('applies for a job', async () => {
    await renderSignedIn(<JobsPage />)
    expect(await screen.findByText('Senior Product Designer')).toBeInTheDocument()
    const applyButtons = screen.getAllByRole('button', { name: 'Apply' })
    fireEvent.click(applyButtons[0])
    expect(await screen.findByText('Applied ✓')).toBeInTheDocument()
  })
})
