/**
 * Pesan sesudah dokumen lanjutan dibuat dari dokumen lain ("Buat Retur", "Buat Faktur").
 *
 * Statusnya ditentukan backend: di mode sederhana dokumen langsung diposting untuk
 * semua sisa barang, jadi pesannya tidak boleh selalu berkata "draft".
 */
export function createdDocumentMessage(label: string, status?: string): string {
  if (!status || status === 'draft') return `${label} dibuat sebagai draft.`
  return `${label} dibuat untuk semua sisa barang dan langsung diposting. Klik Edit untuk mengubah jumlahnya.`
}
