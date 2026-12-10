import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api, messageFromError } from '../lib/api'
import { ErrorState, formatDate, PageHeader, Spinner } from '../components/ui'
import { formatCompoffDuration } from '../lib/compoff-duration'

type Posting = { id: string; year: number; date: string; category: string; change: number; runningBalance: number; note: string | null; leaveType: string; accrualMonth: string | null }
type SheetEvent = { row: number; date: string; event: string; evidence: string | null; paidChange: number; sickChange: number; paidBalance: number; sickBalance: number }
type Dashboard = { matchWarning?: string | null; carryForward: number; sickRemaining: number; sickConverted: number; opening: number; annualQuota: number; accrued: number; taken: number; net: number; existingCompoff: number; extraHours: number; newHolidays: number; bankedHours: number; compoffNet: number; elBalance: number; overallAccrued: number; overallFullYear: number }
type TrailRow = {
  dashboard?: Dashboard | null
  employee: { id: string; name: string; email: string; employeeNumber: string }
  portal: { priorRecordedBalance: number; currentYearNet: number; monthlyAccrual: number; compoffCredits: number; legacyOpening: number; manualAdjustments: number; otherGrants: number; leaveDeductions: number; leaveRefunds: number; balanceThroughYear: number; laterYearNet: number; liveBalance: number; postings: Posting[] }
  workbook: { email: string; carryForward: number; allocated: number; deductions: number; closing: number; upperBound: boolean; auditNote: string; calculationDifference: number; ledger: SheetEvent[]; unresolvedRecords: number; futureApprovedEvents: number; additionalPortalApprovedDays: number; partialOverlapRequests: number; referenceAfterPortalOnlyApprovalsAndCompoff: number; bridgeNote: string } | null
  workbookMatch: string; difference: number | null; adjustedReferenceDifference: number | null
  requests: Array<{ id: string; startDate: string; endDate: string; days: number; status: string; elapsed: number | null; upcoming: number | null; splitVerified: boolean; workbookRow: number | null }>
  approvedBookedDays: number; approvedElapsedDays: number; approvedUpcomingDays: number; pendingDays: number; unverifiedSplitRequests: number
  combinedEvidenceUsage: { elapsed: number; upcoming: number; unverified: number } | null
  compoff: { remainingSeconds: number; convertedLeaveDays: number; records: Array<{ id: string; workDate: string; workedSeconds: number; creditedLeaveDays: number; status: string; adminAdded: boolean }> }
}
type Trail = { year: number; asOf: string; readOnly: boolean; dashboardReference?: { filename: string; sha256: string; year: number; asOfMonth: number } | null; reference: { filename: string; cutoff: string; sha256: string; limitations: string[] } | null; rows: TrailRow[] }
const days = (value: number | null | undefined) => value == null ? '—' : `${value.toLocaleString(undefined, { maximumFractionDigits: 2 })}`
const change = (value: number) => value > 0 ? `+${days(value)}` : days(value)
const categoryLabels: Record<string, string> = { monthly_accrual: 'Monthly accrual', comp_off_conversion: 'Comp-off / extra-hours conversion', leave_deduction: 'Approved leave deduction', leave_refund: 'Leave cancellation refund', legacy_opening: 'Legacy policy/opening adjustment', manual_adjustment: 'Manual adjustment (unclassified)', other_grant: 'Other grant' }

export function LeaveTrailSection() {
  const currentYear = Number(new Intl.DateTimeFormat('en', { timeZone: 'Asia/Kolkata', year: 'numeric' }).format(new Date()))
  const [year, setYear] = useState(currentYear)
  const [employeeId, setEmployeeId] = useState('')
  const query = useQuery({ queryKey: ['leave', 'trail', year], queryFn: () => api.get<Trail>('/leave/trail', { params: { year } }).then(r => r.data) })
  const data = query.data
  const selected = data?.rows.find(r => r.employee.id === employeeId)
  const rows = data?.rows.filter(r => !employeeId || r.employee.id === employeeId) ?? []
  const differences = data?.rows.filter(r => r.difference != null && r.difference !== 0).length ?? 0
  return <>
    <PageHeader eyebrow="Read-only calculations" title="Leave reconciliation" description="Leave dashboard figures alongside the actual portal ledger. Existing balances and requests remain unchanged." />
    <div className="card mb-5 grid gap-4 p-4 sm:grid-cols-2"><label><span className="label">Calendar year</span><input aria-label="Trail year" type="number" className="field" min="2000" max="2200" value={year} onChange={e => { const y = Number(e.target.value); if (y >= 2000 && y <= 2200) setYear(y) }} /></label><label><span className="label">Employee detail</span><select aria-label="Trail employee" className="field" value={employeeId} onChange={e => setEmployeeId(e.target.value)}><option value="">All employees · comparison</option>{data?.rows.map(r => <option key={r.employee.id} value={r.employee.id}>{r.employee.name}</option>)}</select></label></div>
    {query.isLoading ? <Spinner label="Reconciling recorded leave…" /> : query.isError ? <ErrorState message={messageFromError(query.error)} retry={() => query.refetch()} /> : data && <>
      {data.dashboardReference && <p className="mb-4 text-sm text-black/55">Source: {data.dashboardReference.filename} · As-of month: {data.dashboardReference.asOfMonth}/{data.dashboardReference.year}. Accrued figures are through November; full-year figures are projections, not additional credits.</p>}
      <p className="mb-4 text-xs text-black/50">Portal as of {formatDate(data.asOf)} IST{data.reference ? ` · ${data.reference.filename} · ${differences} balance differences flagged` : ''}</p>
      <div className="card mb-5 overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="border-b border-black/8 text-xs uppercase text-black/45">{['Employee', 'Opening incl. sick conversion', 'Accrued', 'EL taken', 'Comp-off net', 'Overall accrued', 'Full-year projection', 'Portal live'].map(h => <th className="p-3" key={h}>{h}</th>)}</tr></thead><tbody>{rows.map(r => <tr key={r.employee.id} className="border-b border-black/6 last:border-0"><td className="p-3"><button className="font-semibold text-forest underline underline-offset-4" onClick={() => setEmployeeId(r.employee.id)}>{r.employee.name}</button></td>{[r.dashboard?.opening, r.dashboard?.accrued, r.dashboard?.taken, r.dashboard?.compoffNet, r.dashboard?.overallAccrued, r.dashboard?.overallFullYear, r.portal.liveBalance].map((v, i) => <td className="p-3" key={i}>{days(v)}</td>)}</tr>)}</tbody></table></div>
      {selected && <TrailDetail row={selected} year={year} asOf={data.asOf} />}
      {data.reference && <details className="card mt-5 p-5"><summary className="cursor-pointer font-semibold">Workbook source and limitations</summary><ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-black/60">{data.reference.limitations.map(item => <li key={item}>{item}</li>)}</ul><p className="mt-4 break-all text-xs text-black/40">Original workbook SHA-256: {data.reference.sha256}</p></details>}
    </>}
  </>
}

function TrailDetail({ row: r, year, asOf }: { row: TrailRow; year: number; asOf: string }) {
  const p = r.portal, w = r.workbook
  return <section className="space-y-5">
    {r.dashboard && <DashboardDetail dashboard={r.dashboard} portalBalance={p.liveBalance} />}
    <h2 className="font-display text-2xl">{r.employee.name} · leave breakdown</h2>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{[
      ['Carry-forward from last year · reference', days(r.dashboard?.carryForward ?? w?.carryForward)],
      ['Current-year monthly accrual · portal', days(p.monthlyAccrual)],
      ['Leave added via comp-off / extra hours · portal', days(p.compoffCredits)],
      ['Current live balance · portal', days(p.liveBalance)],
    ].map(([label, value]) => <article className="card p-5" key={label}><p className="text-xs font-semibold text-black/50">{label}</p><p className="mt-3 font-display text-3xl">{value} <span className="font-sans text-xs text-black/40">days</span></p></article>)}</div>
    <article className="card p-5"><h3 className="font-display text-xl">{year} portal balance calculation</h3><div className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
      {[
        ['Prior-year balance recorded in this ledger (not verified carry-forward)', p.priorRecordedBalance],
        ['Legacy policy/opening adjustments', p.legacyOpening], ['Monthly accrual credits', p.monthlyAccrual],
        ['Comp-off / extra-hours conversion credits', p.compoffCredits], ['Other grants', p.otherGrants],
        ['Manual adjustments (not automatically classified as carry-forward)', p.manualAdjustments], ['Approved leave debits (including future bookings)', p.leaveDeductions],
        ['Cancellation refunds', p.leaveRefunds],
      ].map(([label, value]) => <div className="flex items-start justify-between gap-4 border-b border-black/6 py-2" key={String(label)}><span className="text-black/60">{label}</span><strong>{change(Number(value))}</strong></div>)}
      <div className="flex justify-between gap-4 rounded-lg bg-mint p-3 font-semibold text-forest sm:col-span-2"><span>Balance through {year}: prior recorded balance + all {year} movements</span><span>{days(p.balanceThroughYear)} days</span></div>
      {!!p.laterYearNet && <p className="sm:col-span-2">Later-year posted movements: {change(p.laterYearNet)} days. Current live balance: {days(p.liveBalance)} days.</p>}
    </div><p className="mt-3 text-xs leading-5 text-black/45">The workbook carry-forward is not added to this formula. Earlier history may be embedded in unclassified manual adjustments. Unconverted comp-off: {formatCompoffDuration(r.compoff.remainingSeconds / 3600)}; these hours are not leave days yet.</p></article>
    {w && <article className="card p-5"><h3 className="font-display text-xl">Workbook calculation · historical reference</h3><p className="mt-3 text-sm leading-6">{days(w.carryForward)} carried forward + {days(w.allocated)} allocated − {days(w.deductions)} approved usage = <strong>{days(w.closing)} days</strong>.</p><p className="mt-2 text-sm text-black/55">{w.auditNote}</p>
      {r.workbookMatch !== 'email' && <p className="mt-2 text-sm text-amber-700">Matched for comparison by exact name and joining date. Workbook email: {w.email}; portal email: {r.employee.email}. Neither has been changed.</p>}
      <p className="mt-3 text-sm leading-6">Additional approved portal leave not matched in the workbook: <strong>{days(w.additionalPortalApprovedDays)} days</strong>. Illustrative reference after those bookings and documented comp-off credits: <strong>{days(w.referenceAfterPortalOnlyApprovalsAndCompoff)} days</strong>. Remaining difference: <strong>{days(r.adjustedReferenceDifference)} days</strong>.</p>
      {r.combinedEvidenceUsage && <p className="mt-3 rounded-lg bg-paper p-3 text-sm leading-6"><strong>Combined approved evidence (duplicates removed):</strong> {days(r.combinedEvidenceUsage.elapsed)} elapsed days through {formatDate(asOf)} and {days(r.combinedEvidenceUsage.upcoming)} upcoming approved days. This includes workbook history and additional portal approvals, not just requests entered in the new portal.{r.combinedEvidenceUsage.unverified > 0 ? ` ${r.combinedEvidenceUsage.unverified} overlapping/uncertain item(s) require review and are excluded from this total.` : ''}</p>}
      <p className="mt-2 text-xs leading-5 text-black/45">{w.bridgeNote} {w.unresolvedRecords} unresolved/cancelled workbook records are not treated as deductions; {w.futureApprovedEvents} workbook events contain dates after {formatDate(asOf)}.</p>
    </article>}
    <article className="card p-5"><h3 className="font-display text-xl">Portal-recorded approved usage and requests · {year}</h3><p className="mt-2 text-sm leading-6">{days(r.approvedBookedDays)} approved days booked · {days(r.approvedElapsedDays)} elapsed through {formatDate(asOf)} · {days(r.approvedUpcomingDays)} upcoming approved days · {days(r.pendingDays)} pending days (not deducted).</p>{!!r.unverifiedSplitRequests && <p className="mt-2 text-sm text-amber-700">{r.unverifiedSplitRequests} request(s) cannot be reliably split using today's holiday calendar; their stored day counts remain unchanged.</p>}
      <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[800px] text-left text-sm"><thead><tr className="border-b border-black/8 text-xs uppercase text-black/45">{['Dates', 'Days', 'Status', 'Elapsed', 'Upcoming', 'Workbook overlap'].map(h => <th className="p-3" key={h}>{h}</th>)}</tr></thead><tbody>{r.requests.map(item => <tr key={item.id} className="border-b border-black/6"><td className="p-3">{formatDate(item.startDate)} – {formatDate(item.endDate)}</td><td className="p-3">{days(item.days)}</td><td className="p-3">{item.status}</td><td className="p-3">{item.status === 'APPROVED' ? days(item.elapsed) : '—'}</td><td className="p-3">{item.status === 'APPROVED' ? days(item.upcoming) : '—'}</td><td className="p-3">{item.workbookRow ? `Same approval · sheet row ${item.workbookRow}` : 'Not matched'}</td></tr>)}</tbody></table>{!r.requests.length && <p className="py-4 text-sm text-black/45">No portal requests recorded for this year. Historical usage may exist only in the workbook.</p>}</div>
    </article>
    <article className="card p-5"><h3 className="font-display text-xl">Actual portal ledger trail · posting order</h3><p className="mt-2 text-xs leading-5 text-black/45">Running balances use the stored postings, not an invented historical opening. Legacy “balance set” notes may include policy allowances that were posted separately later.</p><div className="mt-4 overflow-x-auto"><table className="w-full min-w-[1000px] text-left text-sm"><thead><tr className="border-b border-black/8 text-xs uppercase text-black/45">{['Posted (IST)', 'Year', 'Source', 'Leave type', 'Change', 'Running balance', 'Recorded note'].map(h => <th className="p-3" key={h}>{h}</th>)}</tr></thead><tbody>{p.postings.map(item => <tr key={item.id} className="border-b border-black/6"><td className="p-3">{new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(item.date))}</td><td className="p-3">{item.year}</td><td className="p-3">{categoryLabels[item.category] || item.category}{item.accrualMonth && ` · ${item.accrualMonth}`}</td><td className="p-3">{item.leaveType}</td><td className="p-3 font-semibold">{change(item.change)}</td><td className="p-3">{days(item.runningBalance)}</td><td className="max-w-sm p-3 text-xs text-black/55">{item.note || '—'}</td></tr>)}</tbody></table></div></article>
    <article className="card p-5"><h3 className="font-display text-xl">Comp-off / extra-hours evidence · all years</h3><p className="mt-2 text-xs text-black/45">Only approved eight-hour conversions with linked ledger entries count as added leave. Pending hours and admin-entered hours below eight do not add leave days.</p><div className="mt-4 space-y-2">{r.compoff.records.map(item => <div key={item.id} className="flex flex-wrap justify-between gap-2 rounded-lg bg-paper p-3 text-sm"><span>{formatDate(item.workDate)} · {formatCompoffDuration(item.workedSeconds / 3600)} · {item.adminAdded ? 'Admin entry' : 'Employee request'}</span><span>{item.status} · {days(item.creditedLeaveDays)} leave day(s) converted</span></div>)}{!r.compoff.records.length && <p className="text-sm text-black/45">No comp-off entries recorded.</p>}</div></article>
    {w && <details className="card p-5"><summary className="cursor-pointer font-semibold">Workbook chronological trail · separate reference</summary><div className="mt-4 overflow-x-auto"><table className="w-full min-w-[900px] text-left text-sm"><thead><tr className="border-b border-black/8 text-xs uppercase text-black/45">{['Date', 'Event', 'Paid change', 'Sick change', 'Paid balance', 'Evidence'].map(h => <th className="p-3" key={h}>{h}</th>)}</tr></thead><tbody>{w.ledger.map(item => <tr key={item.row} className="border-b border-black/6"><td className="p-3">{formatDate(item.date)}</td><td className="p-3">{item.event}</td><td className="p-3">{change(item.paidChange)}</td><td className="p-3">{change(item.sickChange)}</td><td className="p-3">{days(item.paidBalance)}</td><td className="p-3 text-xs text-black/45">{item.evidence || 'Workbook entitlement rule'}</td></tr>)}</tbody></table></div></details>}
  </section>
}

function DashboardDetail({ dashboard: d, portalBalance }: { dashboard: Dashboard; portalBalance: number }) {
  return <article className="card p-5"><h3 className="font-display text-xl">Replacement dashboard calculation · November 2026</h3>
    {d.matchWarning && <p className="mt-3 text-sm text-amber-700">{d.matchWarning}</p>}
    <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">{[
      ['Pre-2026 earned leave carry-forward', d.carryForward], ['2025 sick days remaining', d.sickRemaining],
      ['Sick conversion (2:1, no rounding)', d.sickConverted], ['Total opening earned leave', d.opening],
      ['2026 annual quota', d.annualQuota], ['Earned leave accrued through November', d.accrued],
      ['2026 earned leave taken (CSV total)', d.taken], ['Earned leave balance (accrued)', d.elBalance],
      ['Existing comp-off days', d.existingCompoff], ['2026 creditable extra hours', d.extraHours],
      ['New extra holidays (8-hour rule)', d.newHolidays], ['Banked hours', d.bankedHours],
      ['Net comp-off holidays', d.compoffNet], ['Overall accrued balance', d.overallAccrued],
      ['Full-year projected overall balance', d.overallFullYear], ['Current portal balance', portalBalance],
    ].map(([label, value]) => <div key={label} className="flex justify-between gap-3 border-b border-black/6 py-2"><dt>{label}</dt><dd className="font-semibold">{days(Number(value))}</dd></div>)}</dl>
    <p className="mt-4 text-sm">{days(d.opening)} opening + {days(d.accrued)} accrued − {days(d.taken)} taken + {days(d.compoffNet)} comp-off = <strong>{days(d.overallAccrued)} days</strong>.</p>
    <p className="mt-2 text-xs text-black/50">The CSV has summary totals, not dated leave or extra-hours logs. Historical comp-off figures are shown here without creating portal conversions or attempting to deduplicate undated usage against later requests.</p>
  </article>
}
