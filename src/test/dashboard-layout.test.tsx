import { render, screen, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { DashboardPage } from '../pages/DashboardPage'

const state = vi.hoisted(() => ({ upcoming: [{ id: 'birthday-1', title: 'Employee birthday', type: 'birthday', start: '2026-12-10' }] }))
vi.mock('../lib/api', () => ({
  api: { get: vi.fn((path: string) => Promise.resolve({ data: path === '/departments' ? [] : { metrics: [], weeklyDeficiencies: [], headcountTrend: [], leaveByDepartment: [], upcoming: state.upcoming } })) },
  messageFromError: () => 'Request failed',
}))
vi.mock('recharts', async (original) => ({
  ...await original<typeof import('recharts')>(),
  ResponsiveContainer: () => <div data-testid="chart" />,
}))

function show() {
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><DashboardPage /></QueryClientProvider>)
}

describe('overview layout', () => {
  it('uses a vertical schedule sidebar before the bottom charts', async () => {
    show()
    const sidebar = await screen.findByRole('complementary', { name: 'Upcoming schedule' })
    expect(within(sidebar).getByRole('heading', { name: 'Schedule' })).toBeInTheDocument()
    expect(within(sidebar).getByRole('listitem')).toHaveTextContent('Employee birthday')
    const headcount = screen.getByRole('heading', { name: 'Headcount trend' })
    const timeAway = screen.getByRole('heading', { name: 'Leave by department' })
    expect(sidebar.compareDocumentPosition(headcount) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(sidebar.compareDocumentPosition(timeAway) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('keeps the empty schedule message in the sidebar', async () => {
    state.upcoming = []
    show()
    const sidebar = await screen.findByRole('complementary', { name: 'Upcoming schedule' })
    expect(within(sidebar).getByText('Nothing scheduled.')).toBeInTheDocument()
  })
})
