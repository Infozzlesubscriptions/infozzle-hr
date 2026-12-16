import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AttendancePage } from '../pages/AttendancePage'
const mocks = vi.hoisted(() => ({ get: vi.fn() }))
vi.mock('../lib/auth', () => ({ useAuth: () => ({ user: { id: 'manager-user', role: 'MANAGER' } }) }))
vi.mock('../lib/api', () => ({ api: { get: mocks.get }, messageFromError: () => 'Failed' }))
it('shows a scoped team filter without querying the company employee directory or sync metadata', async () => {
  mocks.get.mockImplementation((path: string) => Promise.resolve({ data: path === '/attendance/employees'
    ? [{ id: 'self', firstName: 'Manager', lastName: 'Self' }, { id: 'report', firstName: 'Direct', lastName: 'Report' }] : [] }))
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><AttendancePage /></QueryClientProvider>)
  expect(await screen.findByRole('option', { name: 'Direct Report' })).toBeInTheDocument()
  expect(screen.getByRole('option', { name: 'Manager Self' })).toBeInTheDocument()
  expect(screen.getByRole('option', { name: 'Me & my team' })).toBeInTheDocument()
  expect(mocks.get.mock.calls.some(([path]) => path === '/employees' || path === '/attendance/sync-status')).toBe(false)
  expect(screen.getByText(/Your attendance and your direct reports/)).toBeInTheDocument()
})
