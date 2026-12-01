import { useEffect, useMemo, useState } from 'react'
import { Activity } from 'lucide-react'
import { useStore } from '../../lib/store'
import type { FeatureFlags } from '../../lib/types'
import { timeAgo } from '../../lib/utils'
import { Badge, Card, EmptyState, PageHeader, Stat } from '../../components/ui'
import { FLAG_LABELS } from '../Admin'

/* /admin/health — system health computed from real store data only.
   There is no server health endpoint in this demo build, so every number is
   labelled as store-derived or session-local. Nothing here is a server metric. */

function fmtBytes(n: number) {
  if (n >= 1e9) return `${(n / 1e9).toFixed(2)} GB`
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)} MB`
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)} KB`
  return `${n} B`
}

function fmtUptime(totalSec: number) {
  const h = Math.floor(totalSec / 3600)
  const m = Math.floor((totalSec % 3600) / 60)
  const s = totalSec % 60
  if (h > 0) return `${h}h ${m}m`
  if (m > 0) return `${m}m ${s}s`
  return `${s}s`
}

export default function HealthPage() {
  const { state } = useStore()
  const [startedAt] = useState(() => Date.now())
  const [uptimeSec, setUptimeSec] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setUptimeSec(Math.floor((Date.now() - startedAt) / 1000)), 1000)
    return () => clearInterval(t)
  }, [startedAt])

  const mediaBytes = useMemo(() => state.media.reduce((s, m) => s + m.sizeBytes, 0), [state.media])
  // Estimate of the in-browser demo store size (serialised JSON length).
  // It is an estimate of local storage use, not a server disk figure.
  const storeBytes = useMemo(() => {
    try {
      return new Blob([JSON.stringify(state)]).size
    } catch {
      return 0
    }
  }, [state])

  const liveRooms = state.liveRooms.filter((r) => r.live)
  const openReports = state.reports.filter((r) => r.status === 'open')
  const openTickets = state.tickets.filter((t) => t.status !== 'resolved')
  const pendingVerifications = state.verificationRequests.filter((r) => r.status === 'pending')
  const enabledFlags = (Object.keys(state.featureFlags) as (keyof FeatureFlags)[]).filter((k) => state.featureFlags[k])
  const latestAudit = state.auditLog[0]

  return (
    <div>
      <PageHeader
        title="System Health"
        subtitle="Live numbers from the demo store — this build has no server health endpoint, so uptime below is this browser session only."
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Session uptime" value={fmtUptime(uptimeSec)} sub="This browser session only — not server uptime" />
        <Stat label="Users" value={state.users.length} sub={`${state.users.filter((u) => u.status === 'active').length} active · ${state.users.filter((u) => u.status === 'suspended').length} suspended`} />
        <Stat label="Posts" value={state.posts.length} sub={`${state.posts.filter((p) => p.reported).length} reported`} />
        <Stat label="Messages" value={state.messages.length} sub={`${state.conversations.length} conversations`} />
        <Stat label="Media storage" value={fmtBytes(mediaBytes)} sub={`${state.media.length} files in the store`} />
        <Stat label="Local store size (estimate)" value={fmtBytes(storeBytes)} sub="Serialised demo store in this browser — estimate, not server disk" />
        <Stat label="Live rooms" value={liveRooms.length} sub={`${state.liveRooms.length} rooms total`} />
        <Stat label="Open reports" value={openReports.length} sub={`${pendingVerifications.length} verifications pending · ${openTickets.length} tickets open`} />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card className="p-4">
          <h2 className="mb-3 text-base font-bold">Feature flags</h2>
          <p className="mb-3 text-xs text-textgrey">{enabledFlags.length} of {Object.keys(state.featureFlags).length} features enabled in the store. Flags are toggled from Platform settings.</p>
          <div className="space-y-2">
            {(Object.keys(state.featureFlags) as (keyof FeatureFlags)[]).map((key) => (
              <p key={key} className="flex items-center justify-between border-b border-border py-2 text-sm last:border-0 dark:border-navy-700">
                <span>{FLAG_LABELS[key]}</span>
                <Badge tone={state.featureFlags[key] ? 'green' : 'slate'}>{state.featureFlags[key] ? 'Enabled' : 'Disabled'}</Badge>
              </p>
            ))}
          </div>
        </Card>

        <Card className="p-4">
          <h2 className="mb-3 text-base font-bold">Queues needing attention</h2>
          <div className="space-y-2 text-sm">
            <p className="flex justify-between border-b border-border py-2 dark:border-navy-700"><span>Open reports</span><strong>{openReports.length}</strong></p>
            <p className="flex justify-between border-b border-border py-2 dark:border-navy-700"><span>Pending verifications</span><strong>{pendingVerifications.length}</strong></p>
            <p className="flex justify-between border-b border-border py-2 dark:border-navy-700"><span>Open tickets</span><strong>{openTickets.length}</strong></p>
            <p className="flex justify-between border-b border-border py-2 dark:border-navy-700"><span>Failed invoices</span><strong>{state.invoices.filter((i) => i.status === 'failed').length}</strong></p>
            <p className="flex justify-between py-2"><span>Live rooms right now</span><strong>{liveRooms.length}</strong></p>
          </div>
          <h2 className="mb-2 mt-5 text-base font-bold">Latest admin activity</h2>
          {latestAudit ? (
            <p className="text-sm"><span className="font-semibold">{latestAudit.action}</span> — {latestAudit.detail} <span className="text-xs text-textgrey">· {timeAgo(latestAudit.createdAt)}</span></p>
          ) : (
            <p className="text-sm text-textgrey">No audit entries yet.</p>
          )}
          <p className="mt-4 text-xs text-textgrey">
            Server CPU, memory, request latency and error rates are not measured in this build — the store holds no
            server telemetry. Add a Worker health endpoint before presenting those numbers.
          </p>
        </Card>
      </div>

      {state.users.length === 0 && (
        <EmptyState icon={<Activity size={26} />} title="No data in the store" body="The demo store is empty, so there is nothing to measure yet." />
      )}
    </div>
  )
}
