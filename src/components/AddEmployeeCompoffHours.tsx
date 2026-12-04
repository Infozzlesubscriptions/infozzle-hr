import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { api, messageFromError } from '../lib/api'
import { employeeName, type Employee } from '../lib/types'
import { ConfirmDialog, Modal } from './ui'

export function AddEmployeeCompoffHours({ employee, close }: { employee: Employee; close: () => void }) {
  const client = useQueryClient()
  const [workDate, setWorkDate] = useState('')
  const [hours, setHours] = useState('')
  const [reason, setReason] = useState('')
  const [confirm, setConfirm] = useState(false)
  const mutation = useMutation({
    mutationFn: () => api.post('/compoff/admin-hours', { employeeId: employee.id, workDate, hours: Number(hours), reason }),
    onSuccess: () => {
      toast.success('Approved comp-off hours added')
      client.invalidateQueries({ queryKey: ['compoff'] })
      client.invalidateQueries({ queryKey: ['employees'] })
      client.invalidateQueries({ queryKey: ['leave'] })
      client.invalidateQueries({ queryKey: ['employee', employee.id, 'allowances'] })
      close()
    },
    onError: error => { setConfirm(false); toast.error(messageFromError(error)) },
  })
  const valid = !!workDate && Number(hours) > 0 && Number(hours) <= 9999 && reason.trim().length >= 3 && employee.status === 'active'
  return <><Modal open onClose={() => { if (!mutation.isPending) close() }} title={`Add comp-off hours for ${employeeName(employee)}`}>
    <form className="space-y-4" onSubmit={event => { event.preventDefault(); if (valid) setConfirm(true) }}>
      <p className="text-sm text-black/60">These hours are approved immediately, separately from saving employee details. Each complete eight-hour block becomes one leave day; remaining hours carry forward.</p>
      <p className="rounded-xl bg-mint p-3 text-sm font-semibold">{employeeName(employee)} — {employee.email}</p>
      <label className="block"><span className="label">Date worked</span><input required type="date" className="field" value={workDate} onChange={event => setWorkDate(event.target.value)} disabled={mutation.isPending} /><span className="mt-1 block text-xs text-black/45">Only weekends and configured company holidays are eligible.</span></label>
      <label className="block"><span className="label">Hours to add</span><input required type="number" min="0.01" max="9999" step="0.01" className="field" value={hours} onChange={event => setHours(event.target.value)} disabled={mutation.isPending} /></label>
      <label className="block"><span className="label">Reason / work performed</span><textarea required minLength={3} maxLength={1000} className="field min-h-24" value={reason} onChange={event => setReason(event.target.value)} disabled={mutation.isPending} /></label>
      <div className="flex justify-end gap-2"><button type="button" className="btn-secondary" onClick={close} disabled={mutation.isPending}>Cancel</button><button className="btn-primary" disabled={!valid || mutation.isPending}>Review and add hours</button></div>
    </form>
  </Modal><ConfirmDialog open={confirm} title="Add approved comp-off hours?" message={`Add ${hours} approved hours for ${employeeName(employee)}? Eight-hour blocks will immediately be converted into leave.`} confirmLabel="Add hours" busy={mutation.isPending} onClose={() => setConfirm(false)} onConfirm={() => { if (!mutation.isPending) mutation.mutate() }} /></>
}
