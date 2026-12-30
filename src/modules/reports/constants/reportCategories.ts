export interface ReportEntry {
  id: string
  title: string
  description: string
  path: string
  permission?: string
  comingSoon?: boolean
}

export interface ReportDomain {
  id: string
  label: string
  categoryPath: string
  reports: ReportEntry[]
}

export const REPORT_DOMAINS: ReportDomain[] = [
  {
    id: 'financial',
    label: 'Keuangan',
    categoryPath: 'financial',
    reports: [
      { id: 'balance-sheet', title: 'Neraca', description: 'Aset, kewajiban, dan ekuitas per tanggal', path: '/reports/balance-sheet' },
      { id: 'profit-loss', title: 'Laba Rugi', description: 'Pendapatan, beban, dan laba bersih per periode', path: '/reports/profit-loss' },
      { id: 'cash-flow', title: 'Arus Kas', description: 'Arus masuk dan keluar kas per periode', path: '/reports/cash-flow' },
      { id: 'cash-flow-direct', title: 'Arus Kas (Langsung)', description: 'Penerimaan & pembayaran kas aktual dirinci per akun lawan', path: '/reports/cash-flow-direct' },
      { id: 'cash-flow-department', title: 'Arus Kas per Departemen', description: 'Kas masuk dan keluar aktual dipisah per departemen', path: '/reports/cash-flow-department' },
      { id: 'cash-flow-invoice-period', title: 'Uang Masuk per Periode Faktur', description: 'Uang masuk/keluar dipecah: faktur bulan ini, piutang bulan lalu, bayar di muka, uang muka', path: '/reports/cash-flow-invoice-period' },
      { id: 'cash-basis-income', title: 'Pendapatan Basis Kas', description: 'Pendapatan dari uang yang benar-benar masuk; pembayaran di muka dipisah', path: '/reports/cash-basis-income' },
      { id: 'accrual-cash-bridge', title: 'Jembatan Akrual ke Kas', description: 'Dari pendapatan Laba Rugi sampai uang diterima dari pelanggan', path: '/reports/accrual-cash-bridge' },
      { id: 'retained-earnings', title: 'Laba Ditahan', description: 'Laba ditahan awal + laba/rugi berjalan = laba ditahan akhir', path: '/reports/retained-earnings' },
      { id: 'equity-changes', title: 'Perubahan Ekuitas', description: 'Saldo awal, pergerakan, dan saldo akhir per komponen ekuitas', path: '/reports/equity-changes' },
      { id: 'balance-sheet-multi', title: 'Neraca Multi-Periode', description: 'Neraca perbandingan beberapa periode side-by-side', path: '/reports/balance-sheet-multi' },
      { id: 'profit-loss-multi', title: 'Laba Rugi Multi-Periode', description: 'Laba rugi perbandingan beberapa periode side-by-side', path: '/reports/profit-loss-multi' },
      { id: 'financial-summary', title: 'Ringkasan Keuangan', description: 'Indikator keuangan utama sekilas', path: '/reports/financial-summary' },
      // Dipertahankan di domain Keuangan: `BudgetComparisonPage` masih hidup dan
      // endpointnya sengaja dijaga backend sebagai alias tipis. Menghapusnya demi
      // kerapian akan memutus halaman yang berfungsi.
      { id: 'budget-comparison', title: 'Realisasi vs Anggaran', description: 'Perbandingan anggaran disetujui dengan realisasi jurnal', path: '/reports/budget/comparison', permission: 'budget.submissions.view' },
    ],
  },
  {
    // Sebelumnya sepuluh laporan anggaran & proyek dijejalkan ke domain Keuangan
    // bersama Neraca dan Laba Rugi, sehingga domain itu punya 17 entri dan
    // anggaran tenggelam di dalamnya.
    id: 'budget',
    label: 'Anggaran',
    categoryPath: 'budget',
    reports: [
      // Semua entri di bawah ini preset dari mesin yang sama; yang berbeda hanya
      // `group_by` dan `mode` awalnya, dibawa lewat `?preset=`.
      { id: 'budget-summary', title: 'Ringkasan Anggaran', description: 'Total anggaran vs realisasi, bisa di-drill-down per dimensi', path: '/budget/analysis?preset=summary', permission: 'budget.submissions.view' },
      { id: 'budget-analysis', title: 'Anggaran vs Realisasi', description: 'Anggaran vs realisasi lintas dimensi dengan drill-down', path: '/budget/analysis?preset=vs-actual', permission: 'budget.submissions.view' },
      { id: 'budget-variance', title: 'Analisis Selisih', description: 'Selisih anggaran dengan realisasi, favorable/unfavorable', path: '/budget/analysis?preset=variance', permission: 'budget.submissions.view' },
      { id: 'budget-by-account', title: 'Anggaran per Akun', description: 'Anggaran dan realisasi dikelompokkan per akun COA', path: '/budget/analysis?preset=by-account', permission: 'budget.submissions.view' },
      { id: 'budget-by-cost-center', title: 'Anggaran per Departemen', description: 'Anggaran dan realisasi dikelompokkan per departemen', path: '/budget/analysis?preset=by-cost-center', permission: 'budget.submissions.view' },
      { id: 'budget-by-project', title: 'Anggaran per Proyek', description: 'Anggaran dan realisasi dikelompokkan per proyek', path: '/budget/analysis?preset=by-project', permission: 'budget.submissions.view' },
      { id: 'budget-by-period', title: 'Anggaran per Periode', description: 'Anggaran bulanan; baris tahunan ditampilkan terpisah', path: '/budget/analysis?preset=by-period', permission: 'budget.submissions.view' },
      { id: 'budget-utilization', title: 'Serapan Anggaran', description: 'Persentase penyerapan anggaran, tertinggi lebih dulu', path: '/budget/analysis?preset=utilization', permission: 'budget.submissions.view' },
    ],
  },
  {
    id: 'project',
    label: 'Proyek',
    categoryPath: 'project',
    reports: [
      { id: 'budget-project-financials', title: 'Keuangan Proyek', description: 'Anggaran pendapatan dan biaya per proyek', path: '/budget/projects?tab=budget', permission: 'budget.submissions.view' },
      { id: 'project-profitability', title: 'Laba Proyek', description: 'Pendapatan, biaya, laba, dan margin per proyek', path: '/budget/projects?tab=profitability', permission: 'budget.submissions.view' },
      { id: 'project-budget-vs-actual', title: 'Anggaran vs Realisasi Proyek', description: 'Realisasi proyek disandingkan dengan anggarannya', path: '/budget/projects?tab=actual', permission: 'budget.submissions.view' },
      { id: 'project-cash-flow', title: 'Arus Kas Proyek', description: 'Arus kas anggaran dan realisasi untuk satu proyek', path: '/budget/projects?tab=cash-flow', permission: 'budget.submissions.view' },
      { id: 'project-transactions', title: 'Transaksi Proyek', description: 'Jurnal yang menyusun realisasi pendapatan & biaya proyek', path: '/budget/projects?tab=transactions', permission: 'budget.submissions.view' },
    ],
  },
  {
    id: 'gl',
    label: 'Buku Besar',
    categoryPath: 'gl',
    reports: [
      { id: 'general-ledger', title: 'Buku Besar', description: 'Riwayat transaksi per akun dengan saldo berjalan', path: '/reports/general-ledger' },
      { id: 'general-ledger-detail', title: 'Buku Besar - Rincian', description: 'Baris jurnal per akun untuk semua akun sekaligus', path: '/reports/general-ledger?mode=detail' },
      { id: 'trial-balance', title: 'Neraca Saldo', description: 'Saldo debit & kredit semua akun per periode', path: '/reports/trial-balance' },
      { id: 'account-ledger', title: 'Buku Besar per Akun', description: 'Detail mutasi per akun COA', path: '/reports/account-ledger' },
      { id: 'all-journals', title: 'Semua Jurnal', description: 'Daftar semua jurnal per periode dengan total debit & kredit', path: '/reports/journals' },
      { id: 'journals-sales', title: 'Jurnal Penjualan', description: 'Jurnal bersumber transaksi penjualan', path: '/reports/journals?source=sales' },
      { id: 'journals-purchase', title: 'Jurnal Pembelian', description: 'Jurnal bersumber transaksi pembelian', path: '/reports/journals?source=purchase' },
      { id: 'journals-general', title: 'Jurnal Umum', description: 'Jurnal manual (penyesuaian)', path: '/reports/journals?source=general' },
    ],
  },
  {
    id: 'sales',
    label: 'Penjualan',
    categoryPath: 'sales',
    reports: [
      { id: 'sales-summary', title: 'Ringkasan Penjualan', description: 'Rekap total faktur & omset per periode (agregasi)', path: '/reports/sales/summary' },
      { id: 'sales-by-customer', title: 'Penjualan per Pelanggan', description: 'Omset per pelanggan urut terbesar', path: '/reports/sales/by-customer' },
      { id: 'sales-by-product', title: 'Penjualan per Barang', description: 'Kuantitas & omset per produk', path: '/reports/sales/by-product' },
    ],
  },
  {
    id: 'purchase',
    label: 'Pembelian',
    categoryPath: 'purchase',
    reports: [
      { id: 'purchase-summary', title: 'Ringkasan Pembelian', description: 'Rekap total tagihan & belanja per periode (agregasi)', path: '/reports/purchase/summary' },
      { id: 'purchase-by-vendor', title: 'Pembelian per Pemasok', description: 'Belanja per pemasok urut terbesar', path: '/reports/purchase/by-vendor' },
      { id: 'purchase-by-product', title: 'Pembelian per Barang', description: 'Kuantitas & belanja per produk', path: '/reports/purchase/by-product' },
    ],
  },
  {
    id: 'ar',
    label: 'Piutang',
    categoryPath: 'ar',
    reports: [
      { id: 'ar-invoice-history', title: 'Riwayat Piutang per Faktur', description: 'Kapan saja satu faktur dibayar, dari pembayaran atau uang muka, beserta sisanya', path: '/sales/ar/invoice-ledger', permission: 'sales.ar.view' },
      { id: 'ar-customer-history', title: 'Riwayat Piutang per Pelanggan', description: 'Semua faktur, pembayaran, uang muka, dan retur satu pelanggan dengan saldo berjalan', path: '/sales/ar/customer-ledger', permission: 'sales.ar.view' },
      { id: 'ar-aging', title: 'Umur Piutang', description: 'Analisis umur piutang per pelanggan', path: '/reports/ar-aging' },
      { id: 'ar-outstanding', title: 'Faktur Belum Lunas', description: 'Daftar faktur penjualan yang belum terbayar', path: '/reports/ar-outstanding' },
      { id: 'ar-customer-summary', title: 'Ringkasan Pelanggan', description: 'Saldo piutang dan net exposure per pelanggan', path: '/reports/ar-customer-summary' },
      { id: 'ar-settlement-summary', title: 'Rekap Faktur dan Pelunasan', description: 'Per pelanggan: total faktur, dibayar tunai, uang muka, diskon pelunasan, retur, dan sisa', path: '/reports/ar-settlement-summary' },
    ],
  },
  {
    id: 'ap',
    label: 'Utang',
    categoryPath: 'ap',
    reports: [
      { id: 'ap-bill-history', title: 'Riwayat Utang per Faktur', description: 'Kapan saja satu faktur pembelian dibayar, dari pembayaran atau uang muka, beserta sisanya', path: '/purchase/ap/bill-ledger', permission: 'purchase.ap.view' },
      { id: 'ap-vendor-history', title: 'Riwayat Utang per Pemasok', description: 'Semua faktur pembelian, pembayaran, uang muka, dan retur satu pemasok dengan saldo berjalan', path: '/purchase/ap/vendor-ledger', permission: 'purchase.ap.view' },
      { id: 'ap-aging', title: 'Umur Utang', description: 'Analisis umur utang per pemasok', path: '/reports/ap-aging' },
      { id: 'ap-outstanding', title: 'Utang Belum Lunas', description: 'Daftar faktur pembelian yang belum terbayar', path: '/reports/ap-outstanding' },
      { id: 'ap-vendor-summary', title: 'Ringkasan Pemasok', description: 'Saldo utang dan net exposure per pemasok', path: '/reports/ap-vendor-summary' },
      { id: 'ap-settlement-summary', title: 'Rekap Tagihan dan Pembayaran', description: 'Per pemasok: total tagihan, dibayar tunai, uang muka, diskon pelunasan, retur, dan sisa', path: '/reports/ap-settlement-summary' },
    ],
  },
  {
    id: 'reconciliation',
    label: 'Rekonsiliasi',
    categoryPath: 'reconciliation',
    reports: [
      { id: 'reconciliation-all', title: 'Rekonsiliasi', description: 'AR · AP · Persediaan · GRNI · Uang Muka', path: '/reports/reconciliation' },
    ],
  },
  {
    id: 'inventory',
    label: 'Persediaan',
    categoryPath: 'inventory',
    reports: [
      { id: 'stock', title: 'Laporan Stok', description: 'Saldo, mutasi, dan kartu stok per produk', path: '/reports/stock' },
      { id: 'product-history', title: 'Riwayat Transaksi Produk', description: 'Penjualan & pembelian satu produk per dokumen, lengkap dengan lawan transaksi dan harga', path: '/reports/product-history' },
      { id: 'inventory-analysis', title: 'Analisis Inventori', description: 'Valuasi, stok rendah, dan stok negatif', path: '/reports/inventory-analysis' },
      { id: 'inventory-aging', title: 'Umur Persediaan', description: 'Umur stok per produk & gudang dalam bucket 0-30/31-60/61-90/>90 hari', path: '/reports/inventory-aging' },
      { id: 'inventory-journal', title: 'Jurnal Persediaan', description: 'Jurnal bersumber pergerakan stok', path: '/reports/journals?source=inventory' },
      { id: 'inventory-opname', title: 'Kertas Kerja Opname', description: 'Qty sistem vs fisik vs selisih per sesi opname', path: '/reports/inventory-opname' },
    ],
  },
  {
    id: 'fixed-assets',
    label: 'Aset Tetap',
    categoryPath: 'fixed-assets',
    reports: [
      { id: 'fa-register', title: 'Daftar Aset Tetap', description: 'Daftar seluruh aset tetap per bulan', path: '/reports/fixed-assets/register' },
      { id: 'fa-depreciation', title: 'Laporan Penyusutan', description: 'Penyusutan per periode', path: '/reports/fixed-assets/depreciation' },
      { id: 'fa-disposals', title: 'Laporan Pelepasan', description: 'Aset tetap yang dilepas', path: '/reports/fixed-assets/disposals' },
      { id: 'fa-reconciliation', title: 'Rekonsiliasi Aset Tetap', description: 'Rekonsiliasi nilai buku vs COA', path: '/reports/fixed-assets/reconciliation' },
    ],
  },
  {
    id: 'cash-bank',
    label: 'Kas & Bank',
    categoryPath: 'cash-bank',
    reports: [
      { id: 'account-statement', title: 'Mutasi Rekening', description: 'Mutasi kas & bank per rekening', path: '/reports/account-statement' },
      // "Arus Kas" akuntansi tetap di domain Keuangan — itu laporan keuangan,
      // bukan anggaran. Yang masuk ke sini hanya versi anggarannya.
      { id: 'budget-cash', title: 'Anggaran Kas vs Realisasi', description: 'Saldo awal + kas masuk − kas keluar = saldo akhir (asumsi akrual)', path: '/budget/cash', permission: 'budget.submissions.view' },
    ],
  },
  {
    id: 'tax',
    label: 'Pajak',
    categoryPath: 'tax',
    reports: [
      { id: 'output-vat', title: 'PPN Keluaran', description: 'Daftar PPN keluaran dari faktur penjualan, dikurangi retur (DPP, PPN, Total)', path: '/reports/tax/output-vat' },
      { id: 'input-vat', title: 'PPN Masukan', description: 'Daftar PPN masukan dari faktur pembelian, dikurangi retur (DPP, PPN, Total)', path: '/reports/tax/input-vat' },
      { id: 'income-vat-difference', title: 'Selisih PPN dan PPh', description: 'Kenapa pendapatan di Laba Rugi berbeda dengan dasar PPN, sampai daftar fakturnya', path: '/reports/tax/income-vat-difference' },
      { id: 'efaktur-export', title: 'Ekspor E-Faktur', description: 'Unduh CSV E-Faktur DJP untuk faktur penjualan & pembelian', path: '/reports/tax/efaktur' },
    ],
  },
]

export const DOMAIN_BY_PATH: Record<string, ReportDomain> = Object.fromEntries(
  REPORT_DOMAINS.map((d) => [d.categoryPath, d]),
)

export const DEFAULT_DOMAIN = 'financial'

/**
 * Saring laporan berdasarkan judul atau deskripsinya. Query kosong mengembalikan
 * daftar apa adanya, sehingga aman dipakai saat kotak cari belum diisi.
 */
export function filterReports(reports: ReportEntry[], query: string): ReportEntry[] {
  const q = query.trim().toLowerCase()
  if (!q) return reports
  return reports.filter(
    (report) =>
      report.title.toLowerCase().includes(q) || report.description.toLowerCase().includes(q),
  )
}
