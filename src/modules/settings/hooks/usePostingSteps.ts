import { useCompanyWorkflow } from './useCompanySettings'

/**
 * Tombol Approve/Post yang berlaku untuk dokumen berjurnal, menurut alur kerja
 * perusahaan (Pengaturan → Transaksi):
 *
 * - wajib persetujuan: draft → Approve → Post
 * - tidak wajib: draft langsung Post
 *
 * Selama pengaturan belum termuat tidak ada tombol untuk draft, supaya tidak
 * berganti di depan pengguna. Kalau gagal dimuat, pakai jalur Approve: itu
 * diterima backend di kedua alur.
 */
export function usePostingSteps(status?: string | null, editing = false) {
  const { data, isError } = useCompanyWorkflow()
  const workflow = data?.data
  const approvalRequired = workflow
    ? workflow.approval_enabled || workflow.transaction_workflow_mode === 'draft_approve_post'
    : isError ? true : undefined

  return {
    showApprove: !editing && status === 'draft' && approvalRequired === true,
    showPost: !editing && (status === 'approved' || (status === 'draft' && approvalRequired === false)),
  }
}
