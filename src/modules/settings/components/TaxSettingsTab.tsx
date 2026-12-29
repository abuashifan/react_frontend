import { FormSection } from '@/components/shared/form/FormSection'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { usePermission } from '@/hooks/usePermission'
import { useToast } from '@/hooks/useToast'
import { getApiErrorMessage } from '@/lib/apiError'
import { useCompanySettingsMutations } from '../hooks/useCompanySettings'
import { useTaxes } from '../hooks/useTaxes'

/** Status PKP perusahaan. Jenis dan tarif PPN diatur di data produk. */
export function TaxSettingsTab() {
  const { toast } = useToast()
  const { can } = usePermission()
  const canEdit = can('settings.company.edit')
  const { data, isLoading, isError } = useTaxes()
  const { updateModules } = useCompanySettingsMutations()

  const run = async (action: Promise<unknown>, success: string, failure: string) => {
    try {
      await action
      toast.success(success)
    } catch (error) { toast.error(getApiErrorMessage(error, failure)) }
  }

  if (isLoading) return <div className="flex h-32 items-center justify-center text-[13px] text-[#64748b]">Memuat...</div>
  if (isError || !data) return <div className="rounded-lg border border-[#d9e2e5] bg-white p-5 text-[13px] text-red-500">Gagal memuat pengaturan pajak. Muat ulang halaman.</div>

  return (
    <FormSection title="Status PKP" columns={1}>
      <div className="flex items-center justify-between gap-4">
        <div>
          <Label htmlFor="company-taxable" className="text-[13px] font-medium text-[#24323a]">Perusahaan ini PKP (memungut PPN)</Label>
          <p className="mt-0.5 text-[12px] text-[#64748b]">
            Bila aktif, dokumen penjualan baru otomatis dicentang Kena PPN. Centangnya tetap bisa diubah di tiap dokumen. Dokumen pembelian dicentang sendiri, karena tergantung pemasoknya. Jenis PPN (11%, 12%, atau LPG 3 kg) dipilih di tiap produk.
          </p>
        </div>
        <Switch
          id="company-taxable"
          checked={data.data.is_taxable_company}
          disabled={!canEdit || updateModules.isPending}
          onCheckedChange={(value) => void run(updateModules.mutateAsync({ tax_enabled: value }), 'Status PKP disimpan.', 'Gagal menyimpan status PKP.')}
        />
      </div>
    </FormSection>
  )
}
