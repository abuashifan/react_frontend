import type { FC, SVGProps } from 'react'
type LucideIcon = FC<SVGProps<SVGSVGElement> & { size?: number | string; strokeWidth?: number | string }>
import {
  FileQuestion, ShoppingCart, Truck, FileOutput, Receipt,
  Banknote, RotateCcw, BookOpen, ClipboardList, Package, PackageCheck,
  FileText, CreditCard, BarChart3, ArrowLeftRight, SlidersHorizontal,
  ClipboardCheck, Calendar, CalendarDays, TrendingUp, TrendingDown,
  CheckSquare,
  Landmark, Users, Ruler, Warehouse, CalendarClock, Building2,
  FolderKanban, Map, Building, RefreshCcw, UserCog, Star,
  Mail, Shield, Archive, Tags, CalendarRange, GitCompare, Upload,
  Wallet, LayoutDashboard, FilePlus, IdCard, Percent, Scissors, ListChecks,
} from 'lucide-react'
import { REPORT_VIEW_PERMISSIONS } from '@/modules/reports/constants/reportPermissions'

export interface RibbonItem {
  id: string
  label: string
  icon: LucideIcon
  path: string
  permission?: string | string[]
  /**
   * Pengelompokan visual di dalam ribbon. **Opsional** — modul yang tidak
   * mengisinya tetap dirender datar seperti sebelumnya, jadi menambahkan field
   * ini tidak menyentuh sembilan modul lain.
   *
   * Ribbon adalah strip horizontal setinggi 64px, bukan menu bertingkat: grup
   * ditandai garis pemisah antar kelompok, bukan submenu. Nama grupnya sendiri
   * hidup di breadcrumb halaman dan di katalog Laporan.
   */
  group?: string
}

export interface ModuleConfig {
  id: string
  label: string
  path: string
  /** Izin modul tanpa item ribbon (mis. Laporan); salah satu cukup. */
  permission?: string | string[]
  ribbonItems: RibbonItem[]
  /**
   * Klik main menu langsung membuka tab primer halaman daftar modul ini, tanpa
   * ribbon. Dipakai modul yang ribbon-nya hanya jadi pemilih kategori.
   */
  opensListDirectly?: boolean
  /**
   * Konten menempel langsung di bawah baris tab, tanpa jarak kanvas. Dipakai
   * modul yang punya toolbar sendiri di bawah tab (mis. filter bar Laporan)
   * sehingga toolbar terlihat menyatu dengan tab.
   */
  flushContent?: boolean
}

export const MODULE_CONFIGS: ModuleConfig[] = [
  {
    id: 'dashboard',
    label: 'Beranda',
    path: '/',
    ribbonItems: [],
  },
  {
    id: 'master-data',
    label: 'Data Utama',
    path: '/master-data',
    ribbonItems: [
      { id: 'chart-of-accounts', label: 'Daftar Akun', icon: Landmark, path: '/master-data/coa', permission: 'master_data.coa.view' },
      { id: 'contacts', label: 'Kontak', icon: Users, path: '/master-data/contacts', permission: 'master_data.contacts.view' },
      { id: 'products', label: 'Produk', icon: Package, path: '/master-data/products', permission: 'master_data.products.view' },
      // Halaman & route-nya sudah lama ada, tapi entri menunya tidak pernah
      // dibuat — jadi hanya terjangkau lewat URL langsung. Delapan master data
      // lain punya entri; ini kelupaan, bukan kesengajaan.
      { id: 'product-categories', label: 'Kategori Produk', icon: Tags, path: '/master-data/product-categories', permission: 'master_data.products.view' },
      { id: 'units', label: 'Satuan', icon: Ruler, path: '/master-data/units', permission: 'master_data.units.view' },
      { id: 'warehouses', label: 'Gudang', icon: Warehouse, path: '/master-data/warehouses', permission: 'master_data.warehouses.view' },
      { id: 'payment-terms', label: 'Syarat Pembayaran', icon: CalendarClock, path: '/master-data/payment-terms', permission: 'master_data.payment_terms.view' },
      { id: 'departments', label: 'Departemen', icon: Building2, path: '/master-data/departments', permission: 'master_data.departments.view' },
      { id: 'projects', label: 'Proyek', icon: FolderKanban, path: '/master-data/projects', permission: 'master_data.projects.view' },
      { id: 'import', label: 'Impor Data', icon: Upload, path: '/master-data/import', permission: ['master_data.import.execute', 'accounting.journals.import', 'sales.invoices.import', 'purchase.bills.import'] },
    ],
  },
  {
    id: 'accounting',
    label: 'Buku Besar',
    path: '/accounting',
    ribbonItems: [
      { id: 'journals', label: 'Jurnal Umum', icon: BookOpen, path: '/accounting/journals', permission: 'accounting.journals.view' },
      // Saldo awal hanya boleh ada satu batch per perusahaan seumur hidupnya
      // (OPENING_BALANCE_ACTIVE_BATCH_EXISTS di backend), tapi item ini TIDAK
      // boleh disembunyikan setelah setup selesai: Step 5 wizard mengizinkan
      // user melewati saldo awal dengan janji "akan diisi nanti", dan satu-
      // satunya jalan mengisinya adalah halaman ini. Menyembunyikannya membuat
      // janji itu tidak bisa ditepati -- rutenya hidup tapi tak terjangkau
      // menu mana pun. Halaman tujuannya sendiri sudah menangani semua
      // keadaan (belum ada batch → tombol mulai; sudah diposting/dikunci →
      // "Lihat Detail"), jadi aman tampil permanen.
      { id: 'opening-balance', label: 'Saldo Awal', icon: Archive, path: '/opening-balance', permission: 'accounting.opening_balance.view' },
      { id: 'period-locks', label: 'Kunci Periode', icon: Calendar, path: '/accounting/period-locks', permission: 'accounting.period_locks.view' },
      { id: 'period-end', label: 'Tutup Buku', icon: CheckSquare, path: '/accounting/period-end', permission: 'accounting.period_end.view' },
      { id: 'fiscal-years', label: 'Tahun Buku', icon: CalendarDays, path: '/accounting/fiscal-years', permission: 'accounting.fiscal_year.view' },
    ],
  },
  {
    // Id `budget` bukan pilihan bebas: detectModuleFromPath() mencocokkan
    // pathname.startsWith('/' + module.id), jadi id ini langsung cocok dengan
    // rute /budget/... yang sudah ada tanpa memindahkan satu rute pun.
    id: 'budget',
    label: 'Anggaran',
    path: '/budget',
    ribbonItems: [
      // Urutan mengikuti alur proses: pagu top-down (Tahap 1-2) dulu, baru
      // pengajuan RAB bottom-up (Tahap 4) — bukan urutan CRUD submission yang
      // jadi objek utama modul ini secara teknis.
      { id: 'budget-periods', group: 'Anggaran', label: 'Pagu Anggaran', icon: CalendarRange, path: '/budget/periods', permission: 'budget.submissions.view' },
      { id: 'budget-list', group: 'Anggaran', label: 'Daftar Anggaran', icon: ClipboardList, path: '/budget/submissions', permission: 'budget.submissions.view' },
      { id: 'budget-create', group: 'Anggaran', label: 'Buat Anggaran', icon: FilePlus, path: '/budget/submissions/new', permission: 'budget.submissions.create' },

      // Empat entri Monitoring adalah preset dari SATU halaman analisis, bukan
      // empat halaman. Yang berbeda hanya `group_by` dan `mode` awalnya.
      { id: 'budget-vs-actual', group: 'Pemantauan', label: 'Anggaran vs Realisasi', icon: GitCompare, path: '/budget/analysis?preset=vs-actual', permission: 'budget.submissions.view' },
      { id: 'budget-variance', group: 'Pemantauan', label: 'Selisih Anggaran', icon: TrendingDown, path: '/budget/analysis?preset=variance', permission: 'budget.submissions.view' },
      { id: 'budget-utilization', group: 'Pemantauan', label: 'Penyerapan Anggaran', icon: BarChart3, path: '/budget/analysis?preset=utilization', permission: 'budget.submissions.view' },
      { id: 'budget-summary', group: 'Pemantauan', label: 'Ringkasan Anggaran', icon: LayoutDashboard, path: '/budget/analysis?preset=summary', permission: 'budget.submissions.view' },

      // Lima entri Project juga satu halaman, bertab.
      { id: 'budget-project-budget', group: 'Proyek', label: 'Anggaran Proyek', icon: FolderKanban, path: '/budget/projects?tab=budget', permission: 'budget.submissions.view' },
      { id: 'budget-project-actual', group: 'Proyek', label: 'Realisasi Proyek', icon: Receipt, path: '/budget/projects?tab=actual', permission: 'budget.submissions.view' },
      { id: 'budget-project-profit', group: 'Proyek', label: 'Laba Proyek', icon: TrendingUp, path: '/budget/projects?tab=profitability', permission: 'budget.submissions.view' },
      { id: 'budget-project-cash', group: 'Proyek', label: 'Arus Kas Proyek', icon: Banknote, path: '/budget/projects?tab=cash-flow', permission: 'budget.submissions.view' },
      { id: 'budget-project-tx', group: 'Proyek', label: 'Transaksi Proyek', icon: BookOpen, path: '/budget/projects?tab=transactions', permission: 'budget.submissions.view' },

      { id: 'budget-cash', group: 'Kas', label: 'Anggaran Kas', icon: Wallet, path: '/budget/cash', permission: 'budget.submissions.view' },
    ],
  },
  {
    id: 'cash-bank',
    label: 'Kas & Bank',
    path: '/cash-bank',
    ribbonItems: [
      { id: 'cash-receipts', label: 'Penerimaan Lainnya', icon: TrendingUp, path: '/cash-bank/cash-receipts', permission: 'cash_bank.receipts.view' },
      { id: 'cash-payments', label: 'Pembayaran Lainnya', icon: TrendingDown, path: '/cash-bank/cash-payments', permission: 'cash_bank.payments.view' },
      { id: 'workspace-disbursements', label: 'Pencairan Workspace', icon: ClipboardList, path: '/cash-bank/workspace-disbursements', permission: 'cash_bank.workspace_disbursements.view' },
      { id: 'transfers', label: 'Transfer Antar Rekening', icon: ArrowLeftRight, path: '/cash-bank/bank-transfers', permission: 'cash_bank.transfers.view' },
      { id: 'reconciliations', label: 'Rekonsiliasi Bank', icon: CheckSquare, path: '/cash-bank/bank-reconciliations', permission: 'cash_bank.reconciliations.view' },
    ],
  },
  {
    id: 'sales',
    label: 'Penjualan',
    path: '/sales',
    ribbonItems: [
      { id: 'quotations', label: 'Penawaran Penjualan', icon: FileQuestion, path: '/sales/quotations', permission: 'sales.quotations.view' },
      { id: 'orders', label: 'Pesanan Penjualan', icon: ShoppingCart, path: '/sales/orders', permission: 'sales.orders.view' },
      { id: 'delivery-orders', label: 'Pengiriman Barang', icon: Truck, path: '/sales/delivery-orders', permission: 'sales.delivery_orders.view' },
      { id: 'proformas', label: 'Faktur Sementara', icon: FileOutput, path: '/sales/proformas', permission: 'sales.proformas.view' },
      { id: 'invoices', label: 'Faktur Penjualan', icon: Receipt, path: '/sales/invoices', permission: 'sales.invoices.view' },
      { id: 'customer-deposits', label: 'Uang Muka Pelanggan', icon: Wallet, path: '/sales/customer-deposits', permission: 'sales.deposits.view' },
      { id: 'receivables', label: 'Piutang Usaha', icon: BookOpen, path: '/sales/ar/summary', permission: 'sales.ar.view' },
      { id: 'receipts', label: 'Penerimaan Penjualan', icon: Banknote, path: '/sales/receipts', permission: 'sales.receipts.view' },
      { id: 'returns', label: 'Retur Penjualan', icon: RotateCcw, path: '/sales/returns', permission: 'sales.returns.view' },
      // Tidak ada item "Piutang" di sini — laporan piutang tinggal di menu
      // Laporan (kategori Piutang: AR Aging, Faktur Belum Lunas, Ringkasan
      // Pelanggan, dan Rekonsiliasi). Item ribbon lama menunjuk `/sales/ar`
      // yang cuma <Navigate> telanjang di luar ProtectedRoute, jadi selain
      // duplikat ia juga membuat AppShell unmount lalu mount berulang.
      // Route /sales/ar/* sendiri dibiarkan hidup: masih dipakai drill-down
      // dan URL langsung.
    ],
  },
  {
    id: 'purchase',
    label: 'Pembelian',
    path: '/purchase',
    ribbonItems: [
      { id: 'requests', label: 'Permintaan Pembelian', icon: ClipboardList, path: '/purchase/requests', permission: 'purchase.requests.view' },
      { id: 'orders', label: 'Pesanan Pembelian', icon: Package, path: '/purchase/orders', permission: 'purchase.orders.view' },
      { id: 'goods-receipts', label: 'Penerimaan Barang', icon: PackageCheck, path: '/purchase/goods-receipts', permission: 'purchase.goods_receipts.view' },
      { id: 'bills', label: 'Faktur Pembelian', icon: FileText, path: '/purchase/bills', permission: 'purchase.bills.view' },
      { id: 'vendor-deposits', label: 'Uang Muka Pemasok', icon: Wallet, path: '/purchase/vendor-deposits', permission: 'purchase.deposits.view' },
      { id: 'payables', label: 'Utang Usaha', icon: BookOpen, path: '/purchase/ap/summary', permission: 'purchase.ap.view' },
      { id: 'payments', label: 'Pembayaran Pembelian', icon: CreditCard, path: '/purchase/payments', permission: 'purchase.payments.view' },
      { id: 'returns', label: 'Retur Pembelian', icon: RotateCcw, path: '/purchase/returns', permission: 'purchase.returns.view' },
      // Tidak ada item "Hutang" di sini — alasannya sama dengan Piutang di modul
      // Penjualan; laporannya ada di menu Laporan kategori Hutang.
    ],
  },
  {
    id: 'inventory',
    label: 'Persediaan',
    path: '/inventory',
    ribbonItems: [
      { id: 'stock-balances', label: 'Saldo Stok', icon: BarChart3, path: '/inventory/stock-balances', permission: 'inventory.stock.view' },
      { id: 'movements', label: 'Mutasi Stok', icon: ArrowLeftRight, path: '/inventory/movements', permission: 'inventory.movements.view' },
      { id: 'adjustments', label: 'Penyesuaian Stok', icon: SlidersHorizontal, path: '/inventory/adjustments', permission: 'inventory.adjustments.view' },
      { id: 'opnames', label: 'Stok Opname', icon: ClipboardCheck, path: '/inventory/opnames', permission: 'inventory.opname.view' },
    ],
  },
  {
    id: 'fixed-assets',
    label: 'Aset Tetap',
    path: '/fixed-assets',
    ribbonItems: [
      { id: 'assets', label: 'Daftar Aset', icon: Building2, path: '/fixed-assets', permission: 'fixed_assets.assets.view' },
      { id: 'categories', label: 'Kategori Aset', icon: Archive, path: '/fixed-assets/categories', permission: 'fixed_assets.settings.view' },
      { id: 'register-report', label: 'Buku Aset', icon: FileText, path: '/fixed-assets/reports/register', permission: 'reports.fixed_assets.view' },
      { id: 'depreciation-report', label: 'Penyusutan', icon: TrendingDown, path: '/fixed-assets/reports/depreciation', permission: 'reports.fixed_assets.view' },
      { id: 'disposals-report', label: 'Pelepasan Aset', icon: RotateCcw, path: '/fixed-assets/reports/disposals', permission: 'reports.fixed_assets.view' },
      { id: 'reconciliation-report', label: 'Rekonsiliasi Aset', icon: CheckSquare, path: '/fixed-assets/reports/reconciliation', permission: 'reports.fixed_assets.view' },
    ],
  },
  {
    // Add-on. Menunya tampil sebelum dibeli supaya ada tempat mengaktifkannya.
    id: 'tax',
    label: 'Pajak',
    path: '/tax',
    ribbonItems: [
      { id: 'tax-profile', label: 'Profil Pajak', icon: IdCard, path: '/tax/profile', permission: 'tax.profile.view' },
      { id: 'tax-setup', label: 'Panduan Mulai', icon: ListChecks, path: '/tax/setup', permission: 'tax.profile.view' },
      { id: 'tax-calendar', label: 'Kalender Pajak', icon: CalendarDays, path: '/tax/calendar', permission: 'tax.calendar.view' },
      { id: 'tax-umkm', label: 'PPh Final UMKM', icon: Receipt, path: '/tax/umkm', permission: 'tax.umkm.view' },
      { id: 'tax-corporate', label: 'PPh Badan', icon: Building, path: '/tax/corporate', permission: 'tax.corporate.view' },
      { id: 'tax-payroll', label: 'PPh 21 Karyawan', icon: Users, path: '/tax/payroll', permission: 'tax.payroll.view' },
      { id: 'tax-withholding', label: 'Bukti Potong PPh', icon: Scissors, path: '/tax/withholding', permission: 'tax.withholding.view' },
      { id: 'tax-rules', label: 'Tarif Pajak', icon: Percent, path: '/tax/rules', permission: 'tax.profile.view' },
    ],
  },
  {
    id: 'reports',
    label: 'Laporan',
    path: '/reports',
    // Ribbon Laporan dinonaktifkan — kategori kini jadi sidebar di ReportListPage.
    // Model lamanya diarsipkan di src/router/legacy/reportsRibbon.legacy.ts.
    permission: REPORT_VIEW_PERMISSIONS,
    ribbonItems: [],
    opensListDirectly: true,
    flushContent: true,
  },
  {
    id: 'settings',
    label: 'Pengaturan',
    path: '/settings',
    ribbonItems: [
      { id: 'company', label: 'Perusahaan', icon: Building, path: '/settings/company', permission: 'settings.company.view' },
      { id: 'transactions', label: 'Pengaturan Transaksi', icon: RefreshCcw, path: '/settings/transactions', permission: 'settings.transactions.view' },
      { id: 'account-mapping', label: 'Pemetaan Akun', icon: Map, path: '/settings/account-mapping', permission: 'settings.account_mapping.view' },
      { id: 'accounting-period', label: 'Periode Akuntansi', icon: CalendarDays, path: '/settings/accounting-period', permission: 'accounting.period_locks.view' },
      { id: 'users', label: 'Pengguna', icon: UserCog, path: '/settings/users', permission: 'access.users.view' },
      { id: 'invitations', label: 'Undangan', icon: Mail, path: '/settings/invitations', permission: ['access.invitations.view', 'access.invitations.create'] },
      { id: 'access-audit', label: 'Audit Akses', icon: Shield, path: '/settings/audit', permission: 'access.audit.view' },
      { id: 'preferences', label: 'Preferensi Saya', icon: Star, path: '/settings/preferences' },
    ],
  },
]

export const MODULE_MAP = Object.fromEntries(MODULE_CONFIGS.map((m) => [m.id, m]))

type CanFn = (permission: string) => boolean

const allowed = (permission: string | string[] | undefined, can: CanFn): boolean =>
  !permission || (Array.isArray(permission) ? permission.some(can) : can(permission))

/**
 * Modul tampil di menu atas bila minimal satu item ribbon-nya diizinkan --
 * aturan yang sama dengan penyaringan ribbon -- atau, untuk modul tanpa ribbon
 * (Laporan), bila izin modulnya terpenuhi. Tanpa ini staf melihat modul yang
 * isinya kosong dan seluruh API-nya menolak.
 */
export function isModuleVisible(module: ModuleConfig, can: CanFn): boolean {
  if (module.ribbonItems.length > 0) return module.ribbonItems.some((item) => allowed(item.permission, can))
  return allowed(module.permission, can)
}

export const TOP_MODULES: ModuleConfig[] = MODULE_CONFIGS.filter((module) => module.id !== 'dashboard')

/** Detect active module from pathname */
export function detectModuleFromPath(pathname: string): string | null {
  if (pathname === '/') return null
  const match = MODULE_CONFIGS.find(
    (m) => m.id !== 'dashboard' && pathname.startsWith(`/${m.id}`),
  )
  return match?.id ?? null
}

export function findRibbonItemByPath(pathname: string): { module: ModuleConfig; item: RibbonItem } | null {
  const matches = MODULE_CONFIGS
    .filter((module) => module.id !== 'dashboard')
    .flatMap((module) =>
      module.ribbonItems
        .filter((item) => pathname === item.path || pathname.startsWith(`${item.path}/`))
        .map((item) => ({ module, item })),
    )
    .sort((a, b) => b.item.path.length - a.item.path.length)

  return matches[0] ?? null
}
