import { useState } from 'react'
import { Download } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useToast } from '@/hooks/useToast'
import { getApiErrorMessage, getApiFieldMessages } from '@/lib/apiError'
import { useImportPayroll } from '../hooks/usePayrollTax'
import { formatPeriod } from '../lib/taxFormat'
import { payrollTaxApi } from '../services/payrollTaxApi'
import { TaxDialog, TaxField } from './TaxDialog'

/** Mengisi gaji sebulan lewat Excel. */
export function PayrollImportDialog({ period, onClose }: { period: string; onClose: () => void }) {
  const { toast } = useToast()
  const upload = useImportPayroll(period)
  const [file, setFile] = useState<File | null>(null)
  const [errors, setErrors] = useState<string[]>([])

  const download = async () => {
    try {
      await payrollTaxApi.downloadTemplate(period)
    } catch {
      toast.error('Gagal mengunduh templat. Coba lagi.')
    }
  }
  const submit = async () => {
    if (!file) return
    try {
      const result = await upload.mutateAsync(file)
      toast.success(`Gaji terisi. Ada ${result.data.people} orang di daftar bulan ini.`)
      onClose()
    } catch (error) {
      const messages = getApiFieldMessages(error, 'file')
      setErrors(messages.length > 0 ? messages : [getApiErrorMessage(error, 'Gagal membaca berkas.')])
    }
  }

  return (
    <TaxDialog title={`Isi Gaji ${formatPeriod(period)} dari Excel`} onClose={onClose} onSubmit={(event) => { event.preventDefault(); void submit() }} isSubmitting={upload.isPending} submitLabel="Isi dari Berkas" submitDisabled={file === null}>
      <p className="text-[13px] text-[#475569]">Unduh templat yang sudah berisi nama karyawan, isi angkanya di Excel, lalu unggah kembali. Orang yang barisnya dikosongkan tidak berubah.</p>
      <Button type="button" variant="outline" className="h-9 justify-self-start gap-1.5 text-[13px]" onClick={() => void download()}><Download className="h-4 w-4" /> Unduh Templat</Button>
      <TaxField id="payroll-file" label="Berkas yang sudah diisi">
        <input
          id="payroll-file" type="file" accept=".xlsx,.csv"
          onChange={(event) => { setFile(event.target.files?.[0] ?? null); setErrors([]) }}
          className="block w-full text-[12px] text-[#64748b] file:mr-3 file:rounded-md file:border-0 file:bg-[#5c9ead] file:px-3 file:py-1.5 file:text-[12px] file:text-white hover:file:bg-[#4a8a9b]"
        />
      </TaxField>
      {errors.length > 0 && (
        <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-[12px] text-red-700">
          <p className="font-semibold">Belum ada yang disimpan. Perbaiki berkasnya dulu:</p>
          <ul className="list-disc space-y-1 pl-4">{errors.map((message) => <li key={message}>{message}</li>)}</ul>
        </div>
      )}
    </TaxDialog>
  )
}
