import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { LeaveTrailSection } from '../pages/LeaveTrailSection'
const mocks = vi.hoisted(() => ({ get: vi.fn() }))
vi.mock('../lib/api', () => ({ api: { get: mocks.get }, messageFromError: () => 'Failed' }))
beforeEach(() => {
  mocks.get.mockReset().mockResolvedValue({ data: {
    year: 2026, asOf: '2026-12-10', readOnly: true, reference: { filename: 'audit.xlsx', cutoff: '2026-12-31', sha256: 'checksum', limitations: ['Reference only'] },
    rows: [{ employee: { id: 'e', name: 'Test Employee', email: 'new@example.com' }, workbookMatch: 'name_and_joining_date_email_differs', difference: 3, adjustedReferenceDifference: 3,
      portal: { priorRecordedBalance: 0, monthlyAccrual: 1.5, compoffCredits: 0, legacyOpening: 18, manualAdjustments: -10.5, otherGrants: 0, leaveDeductions: 0, leaveRefunds: 0, balanceThroughYear: 9, liveBalance: 9, laterYearNet: 0, postings: [] },
      workbook: { email: 'old@example.com', carryForward: -2, allocated: 18, deductions: 10, closing: 6, upperBound: true, auditNote: 'Upper-bound estimate', ledger: [], unresolvedRecords: 2, futureApprovedEvents: 1, additionalPortalApprovedDays: 0, referenceAfterPortalOnlyApprovalsAndCompoff: 6, bridgeNote: 'Illustrative only' },
      approvedBookedDays: 10, approvedElapsedDays: 4, approvedUpcomingDays: 6, pendingDays: 0, unverifiedSplitRequests: 0,
      requests: [], compoff: { records: [], remainingSeconds: 1800, convertedLeaveDays: 0 } }],
  } })
})
describe('read-only leave evidence', () => {
  it('filters the summary table before showing the selected employee detail', async () => {
    const response = await mocks.get()
    response.data.rows.push({ ...response.data.rows[0], employee: { id: 'other', name: 'Other Employee', email: 'other@example.com' } })
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(<QueryClientProvider client={client}><LeaveTrailSection /></QueryClientProvider>)
    await screen.findByRole('button', { name: 'Other Employee' })
    await userEvent.selectOptions(screen.getByLabelText('Trail employee'), 'e')
    expect(screen.queryByRole('button', { name: 'Other Employee' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Test Employee' })).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: 'Current balance' })).toBeInTheDocument()
    expect(screen.queryByRole('columnheader', { name: 'Overall accrued' })).not.toBeInTheDocument()
    expect(screen.queryByRole('columnheader', { name: 'Full-year projection' })).not.toBeInTheDocument()
    expect(screen.queryByRole('columnheader', { name: 'Portal live' })).not.toBeInTheDocument()
    expect(screen.queryByRole('columnheader', { name: 'Workbook overlap' })).not.toBeInTheDocument()
    expect(screen.queryByText(/Remaining difference/)).not.toBeInTheDocument()
    expect(screen.queryByText('These are separate sources, not an import.')).not.toBeInTheDocument()
  })
  it('distinguishes workbook carry-forward from actual portal accrual and balance', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(<QueryClientProvider client={client}><LeaveTrailSection /></QueryClientProvider>)
    await userEvent.click(await screen.findByRole('button', { name: 'Test Employee' }))
    expect(screen.getByText('Carry-forward from last year · reference')).toBeInTheDocument()
    expect(screen.getByText('Current-year monthly accrual · portal')).toBeInTheDocument()
    expect(screen.getByText('Leave added via comp-off / extra hours · portal')).toBeInTheDocument()
    expect(screen.getByText(/Neither has been changed/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /save|apply|import|adjust/i })).not.toBeInTheDocument()
    expect(mocks.get.mock.calls.every(([url]) => url === '/leave/trail')).toBe(true)
  })
})
