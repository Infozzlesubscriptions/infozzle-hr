import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AppShell } from '../components/AppShell'

const auth = vi.hoisted(() => ({ role: 'EMPLOYEE' }))
vi.mock('../lib/auth', () => ({
  useAuth: () => ({
    user: { id: 'user', role: auth.role, name: 'Test User', email: 'test@example.com' },
    logout: vi.fn(),
  }),
}))
vi.mock('../lib/api', () => ({ api: { get: vi.fn().mockResolvedValue({ data: { count: 0 } }) } }))

function show(role: string) {
  auth.role = role
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter><AppShell /></MemoryRouter></QueryClientProvider>)
}

describe('role-specific navigation', () => {
  it('shows managers calendar and password change, but no attendance or settings', () => {
    show('MANAGER')
    expect(screen.getByRole('link', { name: 'Calendar' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Change password' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Attendance' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Work & activity' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Settings' })).not.toBeInTheDocument()
  })

  it('shows employees password change, but no calendar or attendance', () => {
    show('EMPLOYEE')
    expect(screen.getByRole('link', { name: 'Change password' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Calendar' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Attendance' })).not.toBeInTheDocument()
  })

  it('retains admin attendance and calendar access', () => {
    show('ADMIN')
    expect(screen.getByRole('link', { name: 'Attendance' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Work & activity' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Calendar' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Settings' })).toBeInTheDocument()
  })
})
