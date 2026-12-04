import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { EmployeesPage } from '../pages/EmployeesPage'
import { CompoffPage } from '../pages/CompoffPage'
import { AddEmployeeCompoffHours } from '../components/AddEmployeeCompoffHours'
import type { Employee } from '../lib/types'

const mocks = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))
vi.mock('../lib/api', () => ({ api: mocks, messageFromError: () => 'Request failed' }))
vi.mock('../lib/auth', () => ({ useAuth: () => ({ user: { id: 'admin', role: 'ADMIN' } }) }))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

const employee: Employee = { id: 'employee-1', firstName: 'Amit', lastName: 'Verma', email: 'amit@example.com', status: 'active', department: { id: 'dept', name: 'Operations' }, designation: 'Developer', joiningDate: '2026-01-01' }

function show(component: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(<QueryClientProvider client={client}>{component}</QueryClientProvider>)
  return client
}

beforeEach(() => {
  mocks.get.mockReset().mockImplementation((path: string) => Promise.resolve({
    data: path.includes('/allowances') ? { leave: { balance: 3 }, wfh: { balance: 2, month: '2026-12' }, compoff: { hours: 2.5 } }
      : path === '/employees' ? [employee] : [],
  }))
  mocks.post.mockReset().mockResolvedValue({ data: {} })
})

describe('employee edit comp-off hours', () => {
  it('opens the hours form from employee edit with the employee already selected', async () => {
    show(<EmployeesPage />)
    await userEvent.click(await screen.findByRole('button', { name: 'Edit Amit Verma' }))
    const add = await screen.findByRole('button', { name: 'Add comp-off hours' })
    await waitFor(() => expect(add).toBeEnabled())
    expect(await screen.findByText('2h 30m available')).toBeInTheDocument()
    await userEvent.click(add)
    expect(screen.getByRole('heading', { name: 'Add comp-off hours for Amit Verma' })).toBeInTheDocument()
    expect(screen.getByText('Amit Verma — amit@example.com')).toBeInTheDocument()
    expect(mocks.post).not.toHaveBeenCalled()
  })

  it('requires confirmation and submits only the selected employee ID', async () => {
    const close = vi.fn()
    const client = show(<AddEmployeeCompoffHours employee={employee} close={close} />)
    const invalidate = vi.spyOn(client, 'invalidateQueries')
    const date = document.querySelector('input[type="date"]') as HTMLInputElement
    await userEvent.type(date, '2026-12-05')
    await userEvent.type(screen.getByRole('spinbutton', { name: 'Hours to add' }), '5')
    await userEvent.type(screen.getByRole('spinbutton', { name: 'Minutes to add' }), '30')
    await userEvent.type(screen.getByRole('textbox'), 'Weekend support')
    await userEvent.click(screen.getByRole('button', { name: 'Review and add hours' }))
    expect(mocks.post).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Add hours' }))
    await waitFor(() => expect(mocks.post).toHaveBeenCalledWith('/compoff/admin-hours', { employeeId: employee.id, workDate: '2026-12-05', hours: 5, minutes: 30, reason: 'Weekend support' }))
    await waitFor(() => expect(close).toHaveBeenCalledOnce())
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['employee', employee.id, 'allowances'] })
  })

  it('removes the admin-add shortcut from the comp-off module', () => {
    show(<CompoffPage />)
    expect(screen.queryByRole('button', { name: 'Add employee hours' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'New request' })).toBeInTheDocument()
  })

  it('does not fetch or display balance cards on the comp-off tab', async () => {
    show(<CompoffPage />)
    await screen.findByText('No comp-off requests')
    expect(mocks.get.mock.calls.some(([path]) => path === '/compoff/balances')).toBe(false)
    expect(screen.queryByText(/leave day\(s\) converted/)).not.toBeInTheDocument()
    expect(screen.queryByText('available')).not.toBeInTheDocument()
  })

  it('supports adding minutes without entering any hours', async () => {
    show(<AddEmployeeCompoffHours employee={employee} close={vi.fn()} />)
    await userEvent.type(document.querySelector('input[type="date"]') as HTMLInputElement, '2026-12-05')
    await userEvent.type(screen.getByRole('spinbutton', { name: 'Minutes to add' }), '20')
    await userEvent.type(screen.getByRole('textbox'), 'Weekend support')
    await userEvent.click(screen.getByRole('button', { name: 'Review and add hours' }))
    await userEvent.click(screen.getByRole('button', { name: 'Add hours' }))
    await waitFor(() => expect(mocks.post).toHaveBeenCalledWith('/compoff/admin-hours', expect.objectContaining({ employeeId: employee.id, hours: 0, minutes: 20 })))
  })
})
