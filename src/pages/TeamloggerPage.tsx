import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Download, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import { api, downloadFile, messageFromError } from '../lib/api'
import { ErrorState, formatDate, PageHeader, Spinner } from '../components/ui'
import './teamlogger.css'
import { useAuth } from '../lib/auth'

type Activity = { workedSeconds: number | null; activeSeconds: number | null; inactiveSeconds: number | null; inactiveMinutes: number | null; activeSecondsPercent: number | null; activeMinutesPercent: number | null; timeWorkedSeconds: number | null; timerSeconds: number | null; meetingSeconds: number | null; offComputerSeconds: number | null; idleSeconds: number | null; totalIncludingIdleSeconds: number | null; activeMinutesIncludingIdlePercent: number | null }
type Day = Activity & { date: string; reported: boolean; synced: boolean; provisional: boolean; dayType: string; holiday: string | null; onComputerSeconds: number | null; meetingSeconds: number | null; offComputerSeconds: number | null; claimedCompoffSeconds: number; potentialCompoffSeconds: number }
type EmployeeRow = Activity & { employee: { id: string; name: string; email: string; department: string | null }; mapping: string; reportedDays: number; missingDays: number; provisionalDays: number; wfhWorkedSeconds: number; potentialCompoffSeconds: number; daily: Day[] }
type Report = { from: string; to: string; rows: EmployeeRow[]; latestSync: { status: string; finishedAt: string | null; errorCode: string | null } | null; mappings: Array<{ guid: string; name: string; email: string; employeeId: string | null; status: string }>; summary: Activity & { mappedEmployees: number; employeeCount: number } }

export function workDuration(seconds: number | null) {
  if (seconds == null) return '—'
  return `${Math.floor(seconds / 3600)}h ${Math.floor(seconds % 3600 / 60)}m`
}
const percent = (value: number | null) => value == null ? '—' : `${Math.round(value)}%`
export function teamloggerDuration(seconds: number | null) {
  if (seconds == null) return '—'
  const minutes = Math.round(seconds / 60)
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`
}
const timeCells = (value: Activity) => [
  ['Time Worked', teamloggerDuration(value.timeWorkedSeconds)],
  ['Timer', teamloggerDuration(value.timerSeconds)],
  ['Meeting Hours', teamloggerDuration(value.meetingSeconds)],
  ['Manual Entry', teamloggerDuration(value.offComputerSeconds)],
  ['% Active Minutes', percent(value.activeMinutesIncludingIdlePercent)],
  ['Idle Deduction', teamloggerDuration(value.idleSeconds)],
  ['Total Incl. Idle', teamloggerDuration(value.totalIncludingIdleSeconds)],
]
function dateOffset(date: string, days: number) {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10)
}
function istToday() {
  return new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10)
}

export function TeamloggerPage() {
  const { user } = useAuth()
  const admin = user?.role === 'ADMIN'
  const [to, setTo] = useState(() => dateOffset(istToday(), -1))
  const [from, setFrom] = useState(() => dateOffset(dateOffset(istToday(), -1), -6))
  const [employeeId, setEmployeeId] = useState('')
  const [selectedId, setSelectedId] = useState('')
  const client = useQueryClient()
  const valid = !!from && !!to && from <= to && to <= istToday() && Date.parse(to) - Date.parse(from) < 93 * 86_400_000
  const query = useQuery({ queryKey: ['teamlogger', user?.id, from, to], enabled: valid,
    queryFn: () => api.get<Report>('/teamlogger/report', { params: { from, to } }).then(r => r.data) })
  const sync = useMutation({
    mutationFn: (selected: boolean) => api.post('/teamlogger/sync', selected ? { from, to } : {}),
    onSuccess: (_, selected) => { toast.success(selected ? 'Selected TeamLogger dates imported' : 'TeamLogger refreshed for today and the previous two days'); client.invalidateQueries({ queryKey: ['teamlogger'] }) },
    onError: error => toast.error(messageFromError(error)),
  })
  const download = useMutation({
    mutationFn: () => downloadFile('/teamlogger/export', `teamlogger-${from}-${to}.csv`, { from, to, ...(employeeId ? { employeeId } : {}) }),
    onError: error => toast.error(messageFromError(error)),
  })
  const data = query.data
  const rows = data?.rows.filter(r => !employeeId || r.employee.id === employeeId) || []
  const selected = rows.find(r => r.employee.id === selectedId)
  const totals = employeeId ? rows[0] : data?.summary
  const unmatched = data?.mappings.filter(m => m.status !== 'matched') || []
  const stamp = data?.latestSync?.finishedAt ? new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(data.latestSync.finishedAt)) + ' IST' : 'Not synced yet'
  return <div className="work-activity">
    <PageHeader eyebrow="TeamLogger · separate work records" title="Work & activity" description="Tracked work and computer activity for office, WFH, and weekend/holiday work. Office punch attendance is unchanged."
      actions={<>{admin && <button className="btn-secondary" disabled={sync.isPending} onClick={() => sync.mutate(false)}><RefreshCw className={`size-4 ${sync.isPending ? 'animate-spin' : ''}`} />{sync.isPending ? 'Syncing…' : 'Sync latest 3 days'}</button>}<button className="btn-primary" disabled={!valid || download.isPending || !data} onClick={() => download.mutate()}><Download className="size-4" /> CSV</button></>} />
    {!admin && <p className="mb-4 text-sm text-black/55">Showing your work/activity and your direct reports only.</p>}
    <div className="card mb-5 grid gap-4 p-4 md:grid-cols-3">
      <label><span className="label">From (IST)</span><input aria-label="From (IST)" type="date" className="field" max={to} value={from} onChange={e => setFrom(e.target.value)} /></label>
      <label><span className="label">To (IST)</span><input aria-label="To (IST)" type="date" className="field" min={from} max={istToday()} value={to} onChange={e => setTo(e.target.value)} /></label>
      <label><span className="label">Employee</span><select aria-label="Employee" className="field" value={employeeId} onChange={e => { setEmployeeId(e.target.value); setSelectedId(e.target.value) }}><option value="">{admin ? 'All employees' : 'Me & my team'}</option>{data?.rows.map(r => <option key={r.employee.id} value={r.employee.id}>{r.employee.name}</option>)}</select></label>
    </div>
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><p className="text-xs text-black/50">View up to 93 days.{admin && ' Import historical data in windows of up to 7 days.'}</p>{admin && <button className="btn-secondary" disabled={!valid || sync.isPending || Date.parse(to) - Date.parse(from) >= 7 * 86_400_000} onClick={() => sync.mutate(true)}>Import selected dates</button>}</div>
    {!valid ? <p role="alert" className="text-red-700">Select valid dates through today, up to 93 days.</p> : query.isLoading ? <Spinner label="Loading work/activity…" /> : query.isError ? <ErrorState message={messageFromError(query.error)} retry={() => query.refetch()} /> : data && <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2 text-xs text-black/50"><p>Latest sync: {stamp} · {data.latestSync?.status || 'not started'}{data.latestSync?.errorCode ? ` · ${data.latestSync.errorCode}` : ''}</p><p>Hourly refresh · latest 3 IST days · {data.summary.mappedEmployees}/{data.summary.employeeCount} employees mapped</p></div>
      <div className="card mb-5"><table className="w-full text-left text-sm">
        <thead><tr className="border-b border-black/8 text-xs uppercase text-black/45">{['Employee', 'Time Worked', 'Timer', 'Meeting Hours', 'Manual Entry', '% Active Minutes', 'Idle Deduction', 'Total Incl. Idle', 'Data Days', 'WFH Worked', 'Comp-off Review'].map(h => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>{rows.map(r => <tr key={r.employee.id} className="border-b border-black/6 last:border-0"><td><button className="text-left font-semibold text-forest underline underline-offset-4" onClick={() => setSelectedId(r.employee.id)}>{r.employee.name}</button><p className="mt-1 text-xs text-black/45">{r.employee.department || r.employee.email}</p>{r.mapping !== 'matched' && <p className="mt-1 text-xs text-amber-700">{r.mapping}</p>}</td>{[
          ...timeCells(r),
          ['Data days', `${r.reportedDays} reported · ${r.missingDays} missing${r.provisionalDays ? ` · ${r.provisionalDays} provisional` : ''}`],
          ['WFH Worked', teamloggerDuration(r.wfhWorkedSeconds)], ['Comp-off review · not credited', workDuration(r.potentialCompoffSeconds)],
        ].map(([label, value]) => <td data-label={label} key={label}>{value}</td>)}</tr>)}</tbody>
        {totals && rows.length > 0 && <tfoot><tr className="border-t border-black/8 font-semibold"><th>Total</th>{timeCells(totals).map(([label, value]) => <td key={label} data-label={label}>{value}</td>)}<td colSpan={3} /></tr></tfoot>}
      </table>{!rows.length && <p className="p-6 text-center text-sm text-black/50">No employees in this view.</p>}</div>
      {selected && <section className="card mb-5 p-5"><div className="mb-4 flex items-start justify-between"><div><h2 className="font-display text-xl">{selected.employee.name} · daily work/activity</h2><p className="mt-1 text-xs text-black/45">Manual/off-computer and meeting time are shown separately when provided by TeamLogger. Today is provisional.</p></div><button className="btn-secondary" onClick={() => setSelectedId('')}>Close detail</button></div>
        <div><table className="w-full text-left text-sm"><thead><tr className="border-b border-black/8 text-xs uppercase text-black/45">{['IST date', 'Context', 'Data status', 'Time Worked', 'Timer', 'Meeting Hours', 'Manual Entry', '% Active Minutes', 'Idle Deduction', 'Total Incl. Idle', 'Comp-off already claimed', 'Potential comp-off'].map(h => <th key={h}>{h}</th>)}</tr></thead><tbody>{selected.daily.map(d => <tr key={d.date} className="border-b border-black/6 last:border-0">{[
          ['IST date', formatDate(d.date)], ['Context', `${d.dayType}${d.holiday ? ` · ${d.holiday}` : ''}`],
          ['Data status', !d.synced ? 'Not synced' : !d.reported ? 'No source report' : d.provisional ? 'Provisional' : 'Reported'],
          ...timeCells(d),
          ['Comp-off already claimed', workDuration(d.claimedCompoffSeconds)], ['Potential comp-off', workDuration(d.potentialCompoffSeconds)],
        ].map(([label, value]) => <td data-label={label} key={label}>{value}</td>)}</tr>)}</tbody></table></div>
        <p className="mt-4 text-xs leading-5 text-black/50">Comp-off review uses weekend/holiday tracked work minus existing pending/approved claims. This is evidence for review only, including any manual time; no leave or comp-off credits are created.</p>
      </section>}
      {admin && !!unmatched.length && <details className="card p-5"><summary className="cursor-pointer font-semibold">Unmapped / unavailable TeamLogger accounts ({unmatched.length})</summary><ul className="mt-3 space-y-2 text-sm text-black/60">{unmatched.map(m => <li key={m.guid}>{m.name} · {m.email || 'No email'} · {m.status}</li>)}</ul></details>}
    </>}
  </div>
}
