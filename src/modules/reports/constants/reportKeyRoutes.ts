import type { ReportParams } from '../types/reports.types'

// Peta report_key -> route + label (Fase 13). Selaras dengan whitelist backend
// (SavedReport::ALLOWED_REPORT_KEYS) dan katalog laporan.
export const REPORT_KEY_META: Record<string, { path: string; label: string }> = {
  'general-ledger': { path: '/reports/general-ledger', label: 'Buku Besar' },
  'general-ledger-detail': { path: '/reports/general-ledger?mode=detail', label: 'Buku Besar - Rincian' },
  'trial-balance': { path: '/reports/trial-balance', label: 'Neraca Saldo' },
  'profit-loss': { path: '/reports/profit-loss', label: 'Laba Rugi' },
  'balance-sheet': { path: '/reports/balance-sheet', label: 'Neraca' },
  'cash-flow': { path: '/reports/cash-flow', label: 'Arus Kas' },
  'cash-flow-direct': { path: '/reports/cash-flow-direct', label: 'Arus Kas (Langsung)' },
  'cash-flow-department': { path: '/reports/cash-flow-department', label: 'Arus Kas per Departemen' },
  'cash-flow-invoice-period': { path: '/reports/cash-flow-invoice-period', label: 'Uang Masuk per Periode Faktur' },
  'cash-basis-income': { path: '/reports/cash-basis-income', label: 'Pendapatan Basis Kas' },
  'accrual-cash-bridge': { path: '/reports/accrual-cash-bridge', label: 'Jembatan Akrual ke Kas' },
  'retained-earnings': { path: '/reports/retained-earnings', label: 'Laba Ditahan' },
  'equity-changes': { path: '/reports/equity-changes', label: 'Perubahan Ekuitas' },
  'financial-summary': { path: '/reports/financial-summary', label: 'Ringkasan Keuangan' },
  // Seluruh view anggaran mendarat di satu halaman analisis; yang membedakan
  // hanya `?preset=`, yang mengisi `group_by`/`mode`/`direction` awalnya.
  // Tanpa preset di path, klik dari katalog akan mendarat dengan filter default
  // dan report key yang dipisah jadi tidak ada gunanya.
  'budget-summary': { path: '/budget/analysis?preset=summary', label: 'Ringkasan Anggaran' },
  'budget-analysis': { path: '/budget/analysis?preset=vs-actual', label: 'Anggaran vs Realisasi' },
  'budget-by-account': { path: '/budget/analysis?preset=by-account', label: 'Anggaran per Akun' },
  'budget-by-cost-center': { path: '/budget/analysis?preset=by-cost-center', label: 'Anggaran per Departemen' },
  'budget-by-project': { path: '/budget/analysis?preset=by-project', label: 'Anggaran per Proyek' },
  'budget-by-period': { path: '/budget/analysis?preset=by-period', label: 'Anggaran per Periode' },
  'budget-utilization': { path: '/budget/analysis?preset=utilization', label: 'Serapan Anggaran' },
  'budget-variance': { path: '/budget/analysis?preset=variance', label: 'Analisis Selisih' },
  'budget-cash': { path: '/budget/cash', label: 'Anggaran Kas vs Realisasi' },
  'budget-project-financials': { path: '/budget/projects?tab=budget', label: 'Keuangan Proyek' },
  'project-profitability': { path: '/budget/projects?tab=profitability', label: 'Laba Proyek' },
  'project-budget-vs-actual': { path: '/budget/projects?tab=actual', label: 'Anggaran vs Realisasi Proyek' },
  'project-cash-flow': { path: '/budget/projects?tab=cash-flow', label: 'Arus Kas Proyek' },
  'project-transactions': { path: '/budget/projects?tab=transactions', label: 'Transaksi Proyek' },
  journals: { path: '/reports/journals', label: 'Semua Jurnal' },
  'account-ledger': { path: '/reports/account-ledger', label: 'Buku Besar per Akun' },
  'account-statement': { path: '/reports/account-statement', label: 'Mutasi Rekening' },
  'ar-aging': { path: '/reports/ar-aging', label: 'Umur Piutang' },
  'ap-aging': { path: '/reports/ap-aging', label: 'Umur Utang' },
  'ar-outstanding': { path: '/reports/ar-outstanding', label: 'Faktur Belum Lunas' },
  'ap-outstanding': { path: '/reports/ap-outstanding', label: 'Utang Belum Lunas' },
  'ar-customer-summary': { path: '/reports/ar-customer-summary', label: 'Ringkasan Pelanggan' },
  'ap-vendor-summary': { path: '/reports/ap-vendor-summary', label: 'Ringkasan Pemasok' },
  'ap-settlement-summary': { path: '/reports/ap-settlement-summary', label: 'Rekap Tagihan dan Pembayaran' },
  'ar-settlement-summary': { path: '/reports/ar-settlement-summary', label: 'Rekap Faktur dan Pelunasan' },
  stock: { path: '/reports/stock', label: 'Laporan Stok' },
  'inventory-analysis': { path: '/reports/inventory-analysis', label: 'Analisis Inventori' },
  'inventory-aging': { path: '/reports/inventory-aging', label: 'Umur Persediaan' },
  'inventory-opname': { path: '/reports/inventory-opname', label: 'Kertas Kerja Opname' },
  'sales-summary': { path: '/reports/sales/summary', label: 'Ringkasan Penjualan' },
  'sales-by-customer': { path: '/reports/sales/by-customer', label: 'Penjualan per Pelanggan' },
  'sales-by-product': { path: '/reports/sales/by-product', label: 'Penjualan per Barang' },
  'purchase-summary': { path: '/reports/purchase/summary', label: 'Ringkasan Pembelian' },
  'purchase-by-vendor': { path: '/reports/purchase/by-vendor', label: 'Pembelian per Pemasok' },
  'purchase-by-product': { path: '/reports/purchase/by-product', label: 'Pembelian per Barang' },
  'income-vat-difference': { path: '/reports/tax/income-vat-difference', label: 'Selisih PPN dan PPh' },
  'output-vat': { path: '/reports/tax/output-vat', label: 'PPN Keluaran' },
  'input-vat': { path: '/reports/tax/input-vat', label: 'PPN Masukan' },
}

export function reportKeyLabel(key: string): string {
  return REPORT_KEY_META[key]?.label ?? key
}

// Bentuk URL untuk membuka saved report dengan params ter-restore lewat query
// string. Halaman yang terintegrasi (Fase 13 T13.4) membaca query ini saat mount.
export function buildSavedReportUrl(reportKey: string, params: ReportParams): string {
  const meta = REPORT_KEY_META[reportKey]
  if (!meta) return '/reports'
  const usp = new URLSearchParams()
  Object.entries(params).forEach(([k, v]) => {
    if (v === undefined || v === null || v === '') return
    usp.append(k, String(v))
  })
  const qs = usp.toString()
  if (!qs) return meta.path
  const sep = meta.path.includes('?') ? '&' : '?'
  return `${meta.path}${sep}${qs}`
}
