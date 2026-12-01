import { useState } from 'react'
import { Check, ShieldCheck } from 'lucide-react'
import { useStore } from '../../lib/store'
import { timeAgo } from '../../lib/utils'
import { Avatar, Badge, Btn, Card, EmptyState, PageHeader, Stat, VerifiedBadge } from '../../components/ui'

/* /admin/verification — verification requests from the store
   (state.verificationRequests, kind 'user' | 'business'). Approve/reject
   via decideVerification; every decision is also written to the audit log. */

export default function VerificationPage() {
  const { state, adminAction, pushToast, decideVerification } = useStore()
  const [filter, setFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('pending')

  const requests = state.verificationRequests
  const pending = requests.filter((r) => r.status === 'pending')
  const approved = requests.filter((r) => r.status === 'approved')
  const rejected = requests.filter((r) => r.status === 'rejected')
  const shown = filter === 'all' ? requests : requests.filter((r) => r.status === filter)

  const decide = (id: string, ok: boolean) => {
    adminAction(ok ? 'approve_verification' : 'reject_verification', id)
    decideVerification(id, ok)
    pushToast({ title: ok ? 'Verification approved' : 'Verification rejected', kind: 'success' })
  }

  return (
    <div>
      <PageHeader
        title="Verification"
        subtitle={`${pending.length} request(s) awaiting a decision · ${approved.length} approved · ${rejected.length} rejected (live store data)`}
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Pending" value={pending.length} sub="Awaiting a decision" />
        <Stat label="Approved" value={approved.length} sub="All time" />
        <Stat label="Rejected" value={rejected.length} sub="All time" />
        <Stat label="Total requests" value={requests.length} sub="User + business verification" />
      </div>

      <div className="mb-4 mt-5 flex flex-wrap gap-2">
        {(['pending', 'approved', 'rejected', 'all'] as const).map((f) => (
          <Btn key={f} variant={filter === f ? 'primary' : 'secondary'} onClick={() => setFilter(f)}>
            {f === 'all' ? `All (${requests.length})` : `${f[0].toUpperCase()}${f.slice(1)} (${f === 'pending' ? pending.length : f === 'approved' ? approved.length : rejected.length})`}
          </Btn>
        ))}
      </div>

      <div className="space-y-3">
        {shown.map((r) => {
          const user = state.users.find((u) => u.id === r.userId)
          const business = r.kind === 'business' ? state.businesses.find((b) => b.ownerId === r.userId) : undefined
          return (
            <Card key={r.id} className="flex flex-wrap items-center gap-3 p-4">
              <Avatar user={user} size={40} />
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-1.5 font-semibold">
                  {user?.displayName ?? 'Unknown user'} {user?.verified && <VerifiedBadge />}
                  <Badge tone={r.kind === 'business' ? 'lightblue' : 'slate'}>{r.kind === 'business' ? 'Business' : 'User'}</Badge>
                  <Badge tone={r.status === 'pending' ? 'amber' : r.status === 'approved' ? 'green' : 'rose'}>{r.status}</Badge>
                </p>
                <p className="mt-0.5 text-xs text-textgrey">
                  @{user?.username ?? 'unknown'} · {business ? `Business: ${business.name} (${business.category}) · ` : ''}requested {timeAgo(r.createdAt)}
                </p>
                {business && <p className="mt-1 text-sm text-textgrey">{business.description}</p>}
              </div>
              {r.status === 'pending' && (
                <>
                  <Btn onClick={() => decide(r.id, true)}><Check size={14} /> Approve</Btn>
                  <Btn variant="danger" onClick={() => decide(r.id, false)}>Reject</Btn>
                </>
              )}
              {r.status !== 'pending' && (
                <span className="text-xs text-textgrey">Decided — see the audit log for who decided it.</span>
              )}
            </Card>
          )
        })}
        {shown.length === 0 && (
          <EmptyState
            icon={<ShieldCheck size={26} />}
            title={filter === 'pending' ? 'No pending verifications' : `No ${filter} verifications`}
            body={filter === 'pending' ? 'New user and business verification requests will appear here.' : 'Try a different filter.'}
          />
        )}
      </div>
    </div>
  )
}
