import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { TeamloggerPage, teamloggerDuration, workDuration } from '../pages/TeamloggerPage'

const mocks = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), download: vi.fn(), role: 'ADMIN' }))
vi.mock('../lib/auth', () => ({ useAuth: () => ({ user: { id: 'user', role: mocks.role } }) }))
vi.mock('../lib/api', () => ({ api: { get: mocks.get, post: mocks.post }, downloadFile: mocks.download, messageFromError: () => 'Failed' }))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

beforeEach(() => {
  vi.clearAllMocks()
  mocks.role = 'ADMIN'
  mocks.get.mockResolvedValue({ data: {
    rows: [{ employee: { id: 'e', name: 'Test Employee', email: 'e@example.com', department: 'Engineering' }, mapping: 'matched',
      workedSeconds: 28800, activeSeconds: 14400, inactiveSeconds: 7200, inactiveMinutes: 30, activeSecondsPercent: 50, activeMinutesPercent: 80, reportedDays: 1, missingDays: 6, provisionalDays: 0, wfhWorkedSeconds: 28800, potentialCompoffSeconds: 0,
      timeWorkedSeconds: 26801, timerSeconds: 26801, idleSeconds: 1688, totalIncludingIdleSeconds: 28489, activeMinutesIncludingIdlePercent: 325 / 475 * 100, meetingSeconds: 0, offComputerSeconds: 0,
      daily: [{ date: '2026-12-09', workedSeconds: null, activeSeconds: null, inactiveMinutes: null, activeSecondsPercent: null, activeMinutesPercent: null, reported: false, synced: false, provisional: false, dayType: 'regular', meetingSeconds: null, offComputerSeconds: null, onComputerSeconds: null, claimedCompoffSeconds: 0, potentialCompoffSeconds: 0 }] }],
    latestSync: { status: 'success', finishedAt: '2026-12-10T07:00:00Z' },
    mappings: [], summary: { mappedEmployees: 1, employeeCount: 1 },
  } })
})
function show() {
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><TeamloggerPage /></QueryClientProvider>)
}
describe('TeamLogger work/activity reports', () => {
  it('shows idle deduction, not inactive samples, in the daily breakdown', async () => {
    const response = await mocks.get()
    Object.assign(response.data.rows[0].daily[0], { synced: true, reported: true, idleSeconds: 300, inactiveMinutes: 60, inactiveSeconds: 3600 })
    show()
    await userEvent.click(await screen.findByRole('button', { name: 'Test Employee' }))
    expect(screen.getByText('0h 5m')).toBeInTheDocument()
    expect(screen.queryByText('1h 0m')).not.toBeInTheDocument()
  })
  it('lets managers read their scoped report without sync or import controls', async () => {
    mocks.role = 'MANAGER'
    show()
    await screen.findByRole('button', { name: 'Test Employee' })
    expect(screen.getByText('Showing your work/activity and your direct reports only.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Sync latest 3 days' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Import selected dates' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'CSV' })).toBeInTheDocument()
  })
  it('shows one active percentage without the efficiency warning', async () => {
    show()
    expect(await screen.findByRole('button', { name: 'Test Employee' })).toBeInTheDocument()
    expect(screen.getByText('68%')).toBeInTheDocument()
    expect(screen.getByText('0h 28m')).toBeInTheDocument()
    expect(screen.getAllByText('7h 27m')).toHaveLength(2)
    expect(screen.getByText('7h 55m')).toBeInTheDocument()
    expect(screen.queryByText('2h 0m')).not.toBeInTheDocument()
    expect(screen.queryByText('80.0%')).not.toBeInTheDocument()
    expect(screen.queryByText('Activity is not the same as efficiency.')).not.toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: '% Active Minutes' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Test Employee' }))
    expect(screen.getByText('Not synced')).toBeInTheDocument()
    expect(screen.getByText(/no leave or comp-off credits are created/)).toBeInTheDocument()
    expect(mocks.post).not.toHaveBeenCalled()
  })
  it('uses the dedicated report endpoint, not attendance', async () => {
    show()
    await screen.findByRole('button', { name: 'Test Employee' })
    expect(mocks.get.mock.calls.every(([path]) => path === '/teamlogger/report')).toBe(true)
    expect(workDuration(null)).toBe('—')
    expect(workDuration(0)).toBe('0h 0m')
    expect(workDuration(80 * 60)).toBe('1h 20m')
    expect(teamloggerDuration(28489)).toBe('7h 55m')
    expect(teamloggerDuration(26801)).toBe('7h 27m')
    expect(teamloggerDuration(null)).toBe('—')
  })
})
