import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Search, Users } from 'lucide-react'
import { useStore } from '../lib/store'
import { Avatar, Btn, Card, EmptyState, Input, PageHeader, VerifiedBadge } from '../components/ui'

export default function PeoplePage() {
  const { state, me, follow, unfollow, pushToast } = useStore()
  const [query, setQuery] = useState('')
  const [tab, setTab] = useState<'suggested' | 'all'>('suggested')

  const others = useMemo(() => state.users.filter((u) => u.id !== me?.id), [state.users, me])
  const suggested = useMemo(
    () => others.filter((u) => !(me?.following.includes(u.id))).sort((a, b) => b.followers.length - a.followers.length),
    [others, me],
  )
  const shown = useMemo(() => {
    const base = tab === 'suggested' ? suggested : [...others].sort((a, b) => b.followers.length - a.followers.length)
    const q = query.trim().toLowerCase()
    return q ? base.filter((u) => u.displayName.toLowerCase().includes(q) || u.username.toLowerCase().includes(q) || u.bio.toLowerCase().includes(q)) : base
  }, [tab, suggested, others, query])

  const toggleFollow = (userId: string, following: boolean) => {
    if (following) { unfollow(userId); pushToast({ title: 'Unfollowed', kind: 'info' }) }
    else { follow(userId); pushToast({ title: 'Following', kind: 'success' }) }
  }

  return (
    <div>
      <PageHeader title="People" subtitle="Discover people on MUSK and follow the ones you want to hear from." />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="flex rounded-full border border-border bg-white p-1 dark:border-navy-700 dark:bg-navy-900" role="tablist" aria-label="People">
          {([
            { key: 'suggested', label: `Suggested (${suggested.length})` },
            { key: 'all', label: `Everyone (${others.length})` },
          ] as const).map((t) => (
            <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)} className={`rounded-full px-3 py-1.5 text-sm font-semibold ${tab === t.key ? 'bg-navy-900 text-white dark:bg-royal' : 'text-slate-600 dark:text-slate-300'}`}>
              {t.label}
            </button>
          ))}
        </div>
        <div className="relative min-w-[220px] flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <Input aria-label="Search people" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by name, username or bio…" className="pl-9" />
        </div>
      </div>

      {shown.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Users size={28} />}
            title={tab === 'suggested' ? 'You follow everyone' : 'No people found'}
            body={query ? `Nothing matches "${query}".` : 'There is nobody new to suggest right now.'}
          />
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {shown.map((u) => {
            const following = me?.following.includes(u.id) ?? false
            return (
              <Card key={u.id} className="flex items-center gap-3 p-4">
                <Link to={`/profile/${u.username}`}><Avatar user={u} size={48} showOnline /></Link>
                <div className="min-w-0 flex-1">
                  <Link to={`/profile/${u.username}`} className="flex items-center gap-1 truncate text-sm font-semibold hover:text-royal">
                    {u.displayName} {u.verified && <VerifiedBadge />}
                  </Link>
                  <p className="truncate text-xs text-textgrey dark:text-slate-400">@{u.username} · {u.followers.length} followers · {u.following.length} following</p>
                  <p className="truncate text-xs text-textgrey dark:text-slate-400">{u.bio}</p>
                </div>
                <Btn variant={following ? 'secondary' : 'primary'} className="shrink-0 px-3 py-1.5 text-xs" disabled={!me} onClick={() => toggleFollow(u.id, following)}>
                  {following ? 'Following' : 'Follow'}
                </Btn>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
