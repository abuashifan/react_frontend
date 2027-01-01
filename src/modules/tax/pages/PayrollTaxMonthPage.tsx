import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { ConfirmDialog } from '@/components/shared/document/ConfirmDialog'
import { VoidConfirmDialog } from '@/components/shared/document/VoidConfirmDialog'
import { EmptyState } from '@/components/shared/feedback/EmptyState'
import { FormSection } from '@/components/shared/form/FormSection'
import { WorkspaceLayout } from '@/components/shared/layout/WorkspaceLayout'
import { Button } from '@/components/ui/button'
import { useOpenPrimaryTab } from '@/hooks/useOpenPrimaryTab'
import { usePermission } from '@/hooks/usePermission'
import { useRecordTab } from '@/hooks/useRecordTab'
import { useToast } from '@/hooks/useToast'
import { getApiErrorMessage } from '@/lib/apiError'
import { cn, formatCurrency, formatDate } from '@/lib/utils'
import { PayrollCalculationDialog } from '../components/PayrollCalculationDialog'
import { PayrollImportDialog } from '../components/PayrollImportDialog'
import { PayrollLineDialog } from '../components/PayrollLineDialog'
import { PayrollPostDialog } from '../components/PayrollPostDialog'
import { PayrollStatusBadge } from '../components/PayrollStatusBadge'
import { TaxPaymentDialog } from '../components/TaxPaymentDialog'
import { TaxPaymentList, VoidTaxPaymentDialog } from '../components/TaxPaymentList'
import { TaxCheckList, TaxRuleList } from '../components/TaxSteps'
import { useCopyPayroll, useDeletePayrollLine, usePayPayroll, usePayrollMonth, useVoidPayroll, useVoidPayrollPayment } from '../hooks/usePayrollTax'
import { JOURNAL_LABELS, KIND_LABELS } from '../lib/payrollTax'
import { formatPeriod } from '../lib/taxFormat'
import type { EmployeeKind, PayrollMonth, PayrollRow } from '../types/payrollTax.types'
import type { TaxPayment } from '../types/umkmTax.types'

/** Gaji satu bulan: isi per orang, pajaknya, posting, dan setorannya. */
export default function PayrollTaxMonthPage() {
  const { period = '' } = useParams()
  const { data, isLoading, isError } = usePayrollMonth(period)

  return (
    <WorkspaceLayout title={`Gaji ${formatPeriod(period)}`} breadcrumb={[{ label: 'Pajak' }, { label: 'PPh 21 Karyawan' }, { label: formatPeriod(period) }]}>
      {isLoading && <div className="flex h-32 items-center justify-center text-[13px] text-[#64748b]">Memuat...</div>}
      {isError && <div className="rounded-lg border border-[#d9e2e5] bg-white p-5 text-[13px] text-red-500">Gagal memuat gaji bulan ini. Muat ulang halaman.</div>}
      {data && <PayrollMonthContent month={data.data} />}
    </WorkspaceLayout>
  )
}

type OpenDialog =
  | { kind: 'post' | 'pay' | 'void' | 'import' }
  | { kind: 'line'; employee: { id: number; name: string; kind: EmployeeKind }; row?: PayrollRow }
  | { kind: 'explain' | 'remove'; row: PayrollRow }
  | { kind: 'void_payment'; payment: TaxPayment }

function PayrollMonthContent({ month }: { month: PayrollMonth }) {
  const { can } = usePermission()
  const { toast } = useToast()
  const { openRecordTab } = useRecordTab()
  const openTab = useOpenPrimaryTab()
  const [dialog, setDialog] = useState<OpenDialog | null>(null)
  const copy = useCopyPayroll(month.period)
  const remove = useDeletePayrollLine(month.period)
  const voidPosting = useVoidPayroll(month.period)
  const pay = usePayPayroll(month.period)
  const voidPayment = useVoidPayrollPayment()

  const close = () => setDialog(null)
  const monthName = formatPeriod(month.period)
  const isOpen = month.status === 'empty' || month.status === 'draft'
  const canEdit = isOpen && can('tax.payroll.edit')
  const canApprove = can('tax.payroll.approve')

  const run = async (action: Promise<unknown>, success: string) => {
    try {
      await action
      toast.success(success)
      close()
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Gagal menyimpan. Coba lagi.'))
    }
  }

  return (
    <div className="space-y-4">
      <FormSection columns={1}>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-1">
            <p className="text-[12px] text-[#64748b]">{isOpen ? 'Perkiraan PPh 21 yang harus disetor' : 'PPh 21 yang harus disetor'}</p>
            <p className="text-[24px] font-semibold tabular-nums text-[#24323a]">{formatCurrency(month.due)}</p>
            <PayrollStatusBadge month={month} />
            <StatusText month={month} />
          </div>
          <div className="flex flex-wrap gap-2 lg:justify-end">
            {canApprove && month.status === 'draft' && <Button type="button" className="h-9 text-[13px]" onClick={() => setDialog({ kind: 'post' })}>Posting Gaji</Button>}
            {canApprove && month.remaining > 0 && <Button type="button" className="h-9 text-[13px]" onClick={() => setDialog({ kind: 'pay' })}>Catat Setoran</Button>}
            {month.journal_entry_id !== null && can('accounting.journals.view') && <Button type="button" variant="outline" className="h-9 text-[13px]" onClick={() => openRecordTab({ label: 'Jurnal Gaji', path: `/accounting/journals/${month.journal_entry_id}` })}>Lihat Jurnal</Button>}
            {canApprove && !isOpen && <Button type="button" variant="outline" className="h-9 text-[13px] text-red-600" onClick={() => setDialog({ kind: 'void' })}>Batalkan Posting</Button>}
          </div>
        </div>
        {month.checks.length > 0 && <TaxCheckList checks={month.checks.map((check) => ({ ...check, source: check.source ?? '' }))} />}
      </FormSection>

      <FormSection title={`Daftar Gaji ${monthName}`} columns={1}>
        {canEdit && (
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Tambah orang ke daftar gaji" value="" disabled={month.available.length === 0} className="h-9 min-w-[220px] rounded-md border border-input bg-background px-3 text-[13px] focus:outline-none focus:ring-2 focus:ring-ring disabled:text-[#94a3b8]"
              onChange={(event) => {
                const employee = month.available.find((row) => row.id === Number(event.target.value))
                if (employee) setDialog({ kind: 'line', employee })
              }}
            >
              <option value="">{month.available.length === 0 ? 'Semua karyawan sudah masuk' : 'Isi gaji untuk...'}</option>
              {month.available.map((employee) => <option key={employee.id} value={employee.id}>{employee.name}{employee.position && `, ${employee.position}`}</option>)}
            </select>
            {month.can_copy && month.available.length > 0 && <Button type="button" variant="outline" className="h-9 text-[13px]" disabled={copy.isPending} onClick={() => void run(copy.mutateAsync(), 'Gaji disalin dari bulan lalu. Bonus tidak ikut, jadi periksa lagi.')}>Salin dari Bulan Lalu</Button>}
            {month.available.length + month.rows.length > 0 && <Button type="button" variant="outline" className="h-9 text-[13px]" onClick={() => setDialog({ kind: 'import' })}>Isi dari Excel</Button>}
          </div>
        )}
        {month.rows.length === 0
          ? <EmptyState title="Belum ada gaji bulan ini" description={month.available.length > 0 ? 'Pilih orangnya di atas, atau isi sekaligus dari Excel.' : 'Tambahkan dulu karyawannya di halaman PPh 21 Karyawan, tab Karyawan.'} action={month.available.length > 0 ? undefined : <Button type="button" variant="outline" className="h-9 text-[13px]" onClick={() => openTab({ id: 'tax-tax-payroll', menuKey: 'tax-payroll', label: 'PPh 21 Karyawan', module: 'tax', path: '/tax/payroll' })}>Buka Daftar Karyawan</Button>} />
          : <PayrollTable month={month} canEdit={canEdit} onOpen={setDialog} />}
        {month.journal_mode && (
          <p className="text-[12px] text-[#64748b]">
            Jurnal: {JOURNAL_LABELS[month.journal_mode].label.toLowerCase().replace('pph', 'PPh')}{month.credit_account_name && !isOpen && `, gaji bersih dari ${month.credit_account_name}`}{month.journal_mode !== 'none' && !isOpen && `, tanggal ${formatDate(month.journal_date)}`}.
          </p>
        )}
      </FormSection>

      {(!isOpen || month.payments.length > 0) && (
        <FormSection title="Setoran PPh 21" columns={1}>
          {month.payments.length === 0 ? <p className="text-[13px] text-[#64748b]">Belum ada setoran yang dicatat.</p> : (
            <TaxPaymentList payments={month.payments} onVoid={canApprove ? (payment) => setDialog({ kind: 'void_payment', payment }) : undefined} />
          )}
          <p className="text-[12px] text-[#64748b]">Setelah disetor, SPT Masa PPh 21 tetap harus dilaporkan di Coretax. Tandai di Kalender Pajak setelah dilaporkan.</p>
        </FormSection>
      )}

      {month.rows.length > 0 && <FormSection columns={1}><TaxRuleList rules={month.rules} /></FormSection>}

      {dialog?.kind === 'line' && <PayrollLineDialog period={month.period} employee={dialog.employee} row={dialog.row} onClose={close} />}
      {dialog?.kind === 'explain' && <PayrollCalculationDialog period={month.period} row={dialog.row} onClose={close} />}
      {dialog?.kind === 'post' && <PayrollPostDialog month={month} onClose={close} />}
      {dialog?.kind === 'import' && <PayrollImportDialog period={month.period} onClose={close} />}
      {dialog?.kind === 'pay' && <TaxPaymentDialog title={`Catat Setoran PPh 21 ${monthName}`} period={month.period} remaining={month.remaining} onPay={pay.mutateAsync} onClose={close} />}
      <ConfirmDialog
        isOpen={dialog?.kind === 'remove'}
        onClose={close}
        onConfirm={() => dialog?.kind === 'remove' && void run(remove.mutateAsync(dialog.row.employee_id), `Gaji ${dialog.row.name} dihapus dari bulan ini.`)}
        title={`Hapus gaji ${dialog?.kind === 'remove' ? dialog.row.name : ''}?`}
        description={`Hanya gaji ${monthName} yang dihapus. Bulan lain dan data karyawannya tetap ada.`}
        confirmLabel="Hapus"
        variant="destructive"
        isLoading={remove.isPending}
      />
      <VoidConfirmDialog
        isOpen={dialog?.kind === 'void'}
        onClose={close}
        onConfirm={(reason) => void run(voidPosting.mutateAsync(reason), `Posting ${monthName} dibatalkan. Gajinya bisa diubah lagi.`)}
        documentNumber={`posting gaji ${monthName}`}
        title="Batalkan Posting"
        warning={`Jurnalnya dibatalkan dan gajinya bisa diubah lagi.${month.paid > 0 ? ' Setoran pajak yang sudah dicatat tetap ada.' : ''}`}
        reasonLabel="Alasan"
        reasonPlaceholder="Tulis alasannya..."
        confirmLabel="Batalkan Posting"
        loadingLabel="Membatalkan..."
        isLoading={voidPosting.isPending}
      />
      <VoidTaxPaymentDialog payment={dialog?.kind === 'void_payment' ? dialog.payment : null} onClose={close} onConfirm={(id, reason) => void run(voidPayment.mutateAsync({ id, reason }), 'Catatan setoran dibatalkan.')} isLoading={voidPayment.isPending} />
    </div>
  )
}

function PayrollTable({ month, canEdit, onOpen }: { month: PayrollMonth; canEdit: boolean; onOpen: (dialog: OpenDialog) => void }) {
  const small = 'h-8 text-[12px]'
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[660px] text-[13px]">
        <thead>
          <tr className="border-b border-[#d9e2e5] text-left text-[11px] uppercase tracking-wide text-[#64748b]">
            <th className="py-2 pr-3 font-semibold">Nama</th>
            <th className="py-2 pr-4 text-right font-semibold">Bruto</th>
            <th className="py-2 pr-4 text-right font-semibold">PPh 21</th>
            <th className="py-2 pr-4 text-right font-semibold">Potongan Lain</th>
            <th className="py-2 pr-4 text-right font-semibold">Gaji Bersih</th>
            <th className="py-2"><span className="sr-only">Aksi</span></th>
          </tr>
        </thead>
        <tbody>
          {month.rows.map((row) => (
            <tr key={row.employee_id} className="border-b border-[#f1f5f9] align-top text-[#24323a]">
              <td className="max-w-[280px] py-2 pr-3">
                {row.name}
                <span className="block text-[12px] text-[#64748b]">{[KIND_LABELS[row.kind], (row.kind === 'permanent' || row.kind === 'monthly') && row.ptkp_status, row.is_final && 'dihitung ulang setahun', row.tax_borne === 'company' && 'pajak ditanggung perusahaan'].filter(Boolean).join(', ')}</span>
                {row.issues.map((issue) => <span key={issue.text} className={cn('block text-[12px]', issue.level === 'warning' ? 'text-red-700' : 'text-amber-700')}>{issue.text}</span>)}
              </td>
              <td className="py-2 pr-4 text-right tabular-nums">{formatCurrency(row.gross)}</td>
              <td className="py-2 pr-4 text-right tabular-nums">{row.tax < 0 ? <>{formatCurrency(-row.tax)}<span className="block text-[12px] text-emerald-700">dikembalikan</span></> : formatCurrency(row.tax)}</td>
              <td className="py-2 pr-4 text-right tabular-nums">{formatCurrency(row.deductions)}</td>
              <td className="py-2 pr-4 text-right font-medium tabular-nums">{formatCurrency(row.net_pay)}</td>
              <td className="py-2">
                <div className="flex flex-col items-stretch gap-1 lg:flex-row lg:justify-end lg:gap-2">
                  <Button type="button" variant="outline" size="sm" className={small} aria-label={`Lihat hitungan ${row.name}`} onClick={() => onOpen({ kind: 'explain', row })}>Hitungan</Button>
                  {canEdit && <Button type="button" variant="outline" size="sm" className={small} aria-label={`Ubah gaji ${row.name}`} onClick={() => onOpen({ kind: 'line', employee: { id: row.employee_id, name: row.name, kind: row.kind }, row })}>Ubah</Button>}
                  {canEdit && <Button type="button" variant="outline" size="sm" className={cn(small, 'text-red-600')} aria-label={`Hapus gaji ${row.name}`} onClick={() => onOpen({ kind: 'remove', row })}>Hapus</Button>}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="font-semibold text-[#24323a]">
            <td className="py-2 pr-3">Jumlah, {month.people} orang</td>
            <td className="py-2 pr-4 text-right tabular-nums">{formatCurrency(month.gross)}</td>
            <td className="py-2 pr-4 text-right tabular-nums">{formatCurrency(month.tax)}</td>
            <td className="py-2 pr-4 text-right tabular-nums">{formatCurrency(month.deductions)}</td>
            <td className="py-2 pr-4 text-right tabular-nums">{formatCurrency(month.net_pay)}</td>
            <td />
          </tr>
        </tfoot>
      </table>
    </div>
  )
}

function StatusText({ month }: { month: PayrollMonth }) {
  const text = (() => {
    switch (month.status) {
      case 'empty': return 'Gaji bulan ini belum diisi.'
      case 'draft': return `Masih bisa diubah. Posting setelah angkanya benar, lalu setor paling lambat ${formatDate(month.due_date, 'long')}.${month.paid > 0 ? ` Sudah disetor ${formatCurrency(month.paid)}.` : ''}`
      case 'nil': return 'Tidak ada PPh 21 yang perlu disetor bulan ini. SPT Masa PPh 21 tetap dilaporkan.'
      case 'paid': return 'Sudah disetor semua.'
      default: return `Setor paling lambat ${formatDate(month.due_date, 'long')}.${month.paid > 0 ? ` Sudah disetor ${formatCurrency(month.paid)}, sisa ${formatCurrency(month.remaining)}.` : ''}`
    }
  })()
  return <p className="text-[12px] text-[#64748b]">{text}</p>
}
