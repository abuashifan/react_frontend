import { useState } from 'react'
import { ConfirmDialog } from '@/components/shared/document/ConfirmDialog'
import { EmptyState } from '@/components/shared/feedback/EmptyState'
import { FormSection } from '@/components/shared/form/FormSection'
import { Button } from '@/components/ui/button'
import { usePermission } from '@/hooks/usePermission'
import { useToast } from '@/hooks/useToast'
import { getApiErrorMessage } from '@/lib/apiError'
import { formatCurrency } from '@/lib/utils'
import { useDeletePayrollEmployee } from '../hooks/usePayrollTax'
import { KIND_LABELS } from '../lib/payrollTax'
import { formatPeriod } from '../lib/taxFormat'
import type { PayrollEmployee, PayrollYear } from '../types/payrollTax.types'
import { PayrollEmployeeDialog } from './PayrollEmployeeDialog'

/** Semua orang yang dipotong PPh 21, dengan jumlah gaji dan pajaknya setahun. */
export function PayrollEmployeeTable({ data }: { data: PayrollYear }) {
  const { can } = usePermission()
  const { toast } = useToast()
  const [editing, setEditing] = useState<PayrollEmployee | 'new' | null>(null)
  const [deleting, setDeleting] = useState<PayrollEmployee | null>(null)
  const remove = useDeletePayrollEmployee(data.year)
  const canEdit = can('tax.payroll.edit')

  const confirmDelete = async () => {
    if (!deleting) return
    try {
      await remove.mutateAsync(deleting.id)
      toast.success(`${deleting.name} dihapus dari daftar. Kontaknya tetap ada.`)
      setDeleting(null)
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Gagal menghapus.'))
    }
  }

  return (
    <FormSection title={`Karyawan dan Penerima Imbalan ${data.year}`} columns={1}>
      {canEdit && data.employees.length > 0 && <div className="flex justify-end"><Button type="button" className="h-9 text-[13px]" onClick={() => setEditing('new')}>Tambah Karyawan</Button></div>}
      {data.employees.length === 0 ? (
        <EmptyState title="Belum ada karyawan" description="Tambahkan semua orang yang digaji, termasuk pekerja harian dan pekerja lepas, lalu isi gajinya tiap bulan." action={canEdit ? <Button type="button" className="h-9 text-[13px]" onClick={() => setEditing('new')}>Tambah Karyawan</Button> : undefined} />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-[13px]">
            <thead>
              <tr className="border-b border-[#d9e2e5] text-left text-[11px] uppercase tracking-wide text-[#64748b]">
                <th className="py-2 pr-3 font-semibold">Nama</th>
                <th className="py-2 pr-4 font-semibold">Jenis</th>
                <th className="py-2 pr-4 text-right font-semibold">Bruto Setahun</th>
                <th className="py-2 pr-4 text-right font-semibold">PPh 21 Setahun</th>
                {canEdit && <th className="py-2"><span className="sr-only">Aksi</span></th>}
              </tr>
            </thead>
            <tbody>
              {data.employees.map((employee) => (
                <tr key={employee.id} className="border-b border-[#f1f5f9] align-top text-[#24323a]">
                  <td className="py-2 pr-3">
                    {employee.name}
                    <span className="block text-[12px] tabular-nums text-[#64748b]">{[employee.position, employee.tax_number].filter(Boolean).join(', ')}</span>
                    {!employee.tax_number && <span className="block text-[12px] text-amber-700">NIK belum diisi</span>}
                  </td>
                  <td className="py-2 pr-4">
                    {KIND_LABELS[employee.kind]}
                    <span className="block text-[12px] text-[#64748b]">
                      {[
                        (employee.kind === 'permanent' || employee.kind === 'monthly') && `Status ${employee.ptkp_status}`,
                        employee.tax_borne === 'company' && 'pajak ditanggung perusahaan',
                        employee.start_period && `mulai ${formatPeriod(employee.start_period)}`,
                        employee.last_period && `gaji terakhir ${formatPeriod(employee.last_period)}`,
                      ].filter(Boolean).join(', ')}
                    </span>
                  </td>
                  <td className="py-2 pr-4 text-right tabular-nums">{formatCurrency(employee.gross)}</td>
                  <td className="py-2 pr-4 text-right tabular-nums">{formatCurrency(employee.tax)}</td>
                  {canEdit && (
                    <td className="py-2">
                      <div className="flex justify-end gap-2">
                        <Button type="button" variant="outline" size="sm" className="h-8 text-[12px]" aria-label={`Ubah ${employee.name}`} onClick={() => setEditing(employee)}>Ubah</Button>
                        {!employee.has_payroll && <Button type="button" variant="outline" size="sm" className="h-8 text-[12px] text-red-600" aria-label={`Hapus ${employee.name}`} onClick={() => setDeleting(employee)}>Hapus</Button>}
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-[12px] text-[#64748b]">Yang sudah punya gaji tercatat tidak bisa dihapus. Bila berhenti, isi bulan gaji terakhirnya supaya pajaknya dihitung ulang di bulan itu.</p>
      {editing && <PayrollEmployeeDialog data={data} employee={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
      <ConfirmDialog
        isOpen={deleting !== null}
        onClose={() => setDeleting(null)}
        onConfirm={() => void confirmDelete()}
        title={`Hapus ${deleting?.name ?? ''} dari daftar?`}
        description="Hanya data pajaknya yang dihapus. Kontaknya tetap ada."
        confirmLabel="Hapus"
        variant="destructive"
        isLoading={remove.isPending}
      />
    </FormSection>
  )
}
