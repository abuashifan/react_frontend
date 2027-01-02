// Common report params
//
// Canonical filter names match the backend report requests
// (App\Http\Requests\Concerns\HasReportDateFilters): start_date/end_date for
// ranged reports, as_of_date for point-in-time reports (A13-233/A13-234).
export interface DateRangeParams {
  start_date?: string
  end_date?: string
  as_of_date?: string
}

export interface ReportParams extends DateRangeParams {
  account_id?: number
  department_id?: number
  project_id?: number
  warehouse_id?: number
  customer_id?: number
  vendor_id?: number
  // Fase 14: filter kontekstual tambahan (dikirim ke backend bila laporan mendukung).
  supplier_id?: number
  contact_id?: number
  status?: string
  product_id?: number
  group_by?: 'day' | 'month'
  include_zero_balance?: boolean
  // Umur Persediaan (Fase 8): backend inventory memakai `include_zero` (bukan _balance).
  include_zero?: boolean
  category_id?: number
  only_difference?: boolean
  // Buku Besar: 'summary' = saldo per akun (default); 'detail' = baris jurnal per akun (Fase 7 T7.1).
  mode?: 'summary' | 'detail'
  // Laporan jurnal: filter per sumber/modul (Fase 7 T7.3).
  source?: JournalSource
  page?: number
  per_page?: number
}

// Parameter Laporan (Fase 14) — konfigurasi yang dikonsumsi ReportParameterModal.
// Dipindah dari ReportFilterParameter (dihapus). Page mendeklarasikan filter &
// kolom yang relevan; modal merendernya secara data-driven.
export interface DimensionFilterConfig {
  department?: boolean
  project?: boolean
  warehouse?: boolean
}

export interface ExtraFilterConfig {
  include_zero_balance?: boolean
  only_difference?: boolean
}

export interface StatusFilterConfig {
  options: { label: string; value: string }[]
}

export interface ContextFilterConfig {
  customer?: boolean
  supplier?: boolean
  // vendor: sama seperti supplier tetapi mengisi `vendor_id` (dipakai laporan AP
  // yang backend-nya memfilter per vendor_id).
  vendor?: boolean
  product?: boolean
  account?: boolean
  contact?: boolean
  status?: StatusFilterConfig
}

export interface ColumnConfig {
  key: string
  label: string
  defaultVisible?: boolean
}

// General Ledger
//
// Backend (App\Services\Reports\GeneralLedgerQueryService::getLedger) mengembalikan
// ringkasan per akun: { accounts: [{ account, opening_balance, period_totals,
// ending_balance }] } TANPA `lines`. Rincian transaksi per akun (drill-down)
// memakai endpoint terpisah /reports/account-ledger/{account} (A13-244, fase
// berikutnya). Shape lama dengan `group.lines` adalah penyebab crash A13-232.
export interface GeneralLedgerAccountSummary {
  account_id: number
  account_code: string
  account_name: string
  account_type: string
  normal_balance: string
  opening_balance: number
  period_debit: number
  period_credit: number
  ending_balance: number
}

export interface GeneralLedgerReport {
  accounts: GeneralLedgerAccountSummary[]
}

// Buku Besar - Rincian (Fase 7 T7.1): tiap akun membawa baris jurnalnya. Backend
// (GeneralLedgerQueryService::getLedgerDetail) dikembalikan saat param mode=detail.
// Catatan: baris rincian GL tidak memuat journal_entry_line_id (beda dengan
// AccountLedgerLine), jadi baris di-key via journal_entry_id + index.
export interface GeneralLedgerDetailLine {
  journal_entry_id: number
  journal_number: string
  journal_date: string
  description: string | null
  debit: number
  credit: number
  running_balance: number
  source_type: string | null
  source_number: string | null
  source_module: string | null
}

export interface GeneralLedgerDetailAccount extends GeneralLedgerAccountSummary {
  lines: GeneralLedgerDetailLine[]
}

export interface GeneralLedgerDetailReport {
  accounts: GeneralLedgerDetailAccount[]
}

// Laporan Jurnal (Fase 7 T7.2/T7.3) — /reports/journals.
// 'general' = Jurnal Umum (jurnal manual). 'all' tanpa filter sumber.
// 'inventory' = Jurnal Persediaan (Fase 8 T8.2, reuse endpoint jurnal).
export type JournalSource = 'all' | 'sales' | 'purchase' | 'inventory' | 'general'

export interface JournalListRow {
  journal_entry_id: number
  journal_number: string
  journal_date: string
  description: string | null
  source_type: string | null
  source_number: string | null
  source_module: string | null
  total_debit: number
  total_credit: number
  line_count: number
}

export interface JournalListReport {
  rows: JournalListRow[]
  totals: { journal_count: number; total_debit: number; total_credit: number }
  filter: { start_date: string | null; end_date: string | null; source: string }
}

// Umur Persediaan (Fase 8 T8.1) — /inventory/reports/aging.
// Response backend dibungkus { as_of_date, filters, rows, totals } (ranjau §8).
// Metode aging: average cost (no FIFO), seluruh on-hand baris masuk satu bucket
// berdasarkan tanggal inbound terakhir vs as_of_date.
export interface InventoryAgingBuckets {
  days_0_30: number
  days_31_60: number
  days_61_90: number
  days_over_90: number
}

export interface InventoryAgingRow {
  product_id: number
  product_code: string
  product_name: string
  warehouse_id: number
  warehouse_name: string
  quantity_on_hand: number
  average_cost: number
  total_value: number
  last_inbound_date: string | null
  age_days: number
  buckets: InventoryAgingBuckets
}

export interface InventoryAgingReport {
  as_of_date: string
  rows: InventoryAgingRow[]
  totals: { total_quantity_on_hand: number; total_value: number; buckets: InventoryAgingBuckets }
}

export type ProductHistoryDocumentType =
  | 'sales_invoice'
  | 'sales_return'
  | 'vendor_bill'
  | 'purchase_return'
  /** Pergerakan stok — tanpa lawan transaksi, dinilai dengan HPP. */
  | 'stock_adjustment'
  | 'stock_opname'
  | 'stock_transfer'
  /** Titik mulai pembukuan — tanpa dokumen sumber, jadi tidak bisa dibuka. */
  | 'opening_balance'
  /** Jenis sumber yang belum dikenali; tetap tampil, tidak ditautkan. */
  | 'stock_movement'

export interface ProductHistoryRow {
  date: string
  document_type: ProductHistoryDocumentType
  document_id: number
  document_number: string
  direction: 'in' | 'out'
  contact_name: string | null
  description: string | null
  /** Bertanda: negatif untuk yang mengurangi stok (jual, retur beli). */
  quantity: number
  unit_price: number
  line_total: number
  department_name: string | null
  project_name: string | null
}

export interface ProductHistoryReport {
  /** Identitas produk yang dilaporkan; null bila produknya sudah dihapus. */
  product: { id: number; product_code: string; product_name: string } | null
  rows: ProductHistoryRow[]
  totals: {
    purchased_qty: number
    purchased_value: number
    sold_qty: number
    sold_value: number
    /** Bertanda; negatif berarti stok berkurang lewat penyesuaian. */
    adjusted_qty: number
    /** Tertimbang (nilai ÷ kuantitas), bukan rata-rata harga satuan. */
    avg_buy_price: number
    avg_sell_price: number
  }
}

// Kertas Kerja Opname (Fase 8 T8.3) — /inventory/reports/opname-worksheet.
export interface OpnameWorksheetRow {
  product_id: number
  product_code: string
  product_name: string
  warehouse_id: number
  warehouse_name: string
  unit_name: string
  system_quantity: number
  physical_quantity: number | null
  difference_quantity: number
  average_cost: number
  difference_value: number
  counted: boolean
}

export interface OpnameWorksheetReport {
  opname: {
    id: number
    opname_number: string
    opname_date: string | null
    status: string
    warehouse_id: number
    warehouse_name: string
  } | null
  rows: OpnameWorksheetRow[]
  totals: {
    line_count: number
    counted_lines: number
    total_system_quantity: number
    total_physical_quantity: number
    total_difference_quantity: number
    total_difference_value: number
  }
}

// ---------------------------------------------------------------------------
// Financial report contracts.
//
// Shape ini adalah OUTPUT adapter frontend yang stabil (lihat reportsApi.ts).
// Bentuknya mengikuti response backend aktual (App\Services\Reports\*),
// bukan shape lama yang menyebabkan crash di Audit-12 (A12-12/A12-15).
// ---------------------------------------------------------------------------

// Trial Balance — backend: { accounts: [...], totals: {...} }
export interface TrialBalanceAccount {
  account_id: number
  account_code: string
  account_name: string
  account_type: string
  normal_balance: string
  is_active: boolean
  opening_debit: number
  opening_credit: number
  period_debit: number
  period_credit: number
  ending_debit: number
  ending_credit: number
  ending_balance: number
}

export interface TrialBalanceTotals {
  opening_debit: number
  opening_credit: number
  period_debit: number
  period_credit: number
  ending_debit: number
  ending_credit: number
  difference: number
  is_balanced: boolean
}

export interface TrialBalanceReport {
  accounts: TrialBalanceAccount[]
  totals: TrialBalanceTotals
}

// Section-based reports (Profit & Loss, Balance Sheet)
export interface ReportAccountLine {
  account_id: number | null
  account_code: string | null
  account_name: string
  account_type: string
  normal_balance: string
  debit: number
  credit: number
  amount: number
  is_active: boolean
  is_system_generated?: boolean
}

export interface ReportSection {
  key: string
  label: string
  accounts: ReportAccountLine[]
  total: number
}

// Profit & Loss — backend: { sections: [...], totals: {...} }
export interface ProfitLossTotals {
  total_revenue: number
  total_expense: number
  net_profit: number
  net_loss: number
  net_profit_or_loss: number
}

export interface ProfitLossReport {
  sections: ReportSection[]
  totals: ProfitLossTotals
}

// Balance Sheet — backend: { sections: [...], totals: {...} }
export interface BalanceSheetTotals {
  total_assets: number
  total_liabilities: number
  total_equity: number
  total_liabilities_and_equity: number
  current_year_profit_or_loss: number
  difference: number
  is_balanced: boolean
}

export interface BalanceSheetReport {
  sections: ReportSection[]
  totals: BalanceSheetTotals
}

// Cash Flow — backend: { summary: {...}, accounts: [...], notes? }
export interface CashFlowSummary {
  opening_cash_balance: number
  cash_in: number
  cash_out: number
  net_cash_flow: number
  ending_cash_balance: number
}

export interface CashFlowAccount {
  account_id: number
  account_code: string
  account_name: string
  normal_balance: string
  opening_balance: number
  cash_in: number
  cash_out: number
  net_cash_flow: number
  ending_balance: number
  is_active: boolean
}

export interface CashFlowSection {
  cash_in: number
  cash_out: number
  net: number
}

export interface CashFlowReport {
  summary: CashFlowSummary
  accounts: CashFlowAccount[]
  no_cash_accounts: boolean
  sections?: {
    operating?: CashFlowSection
    investing?: CashFlowSection
    financing?: CashFlowSection
    unclassified?: CashFlowSection
  }
}

// Pajak PPN (Fase 11) — /reports/tax/{output-vat,input-vat}.
export interface OutputVatRow {
  /** `return` = retur penjualan: angkanya minus, tanggalnya tanggal retur. */
  type: 'invoice' | 'return'
  id: number
  /** Nomor faktur, atau nomor retur. */
  invoice_number: string
  /** Faktur asal dari baris retur. */
  source_invoice_number: string | null
  invoice_date: string
  customer_name: string | null
  dpp: number
  ppn: number
  total: number
}

export interface VatSums {
  dpp: number
  ppn: number
  total: number
}

export interface OutputVatReport {
  rows: OutputVatRow[]
  /** Total setelah dikurangi retur, beserta jumlah faktur dan returnya sendiri-sendiri. */
  totals: VatSums & { invoice_count: number; return_count: number; invoices: VatSums; returns: VatSums }
}

/** Satu penyebab beda antara pendapatan Laba Rugi dan dasar PPN di faktur. */
export interface IncomeVatDifferenceLine {
  key: string
  label: string
  amount: number
  /** Perlu dilihat lagi, bukan berarti salah. */
  needs_check: boolean
  explanation: string
  document_count: number
}

export interface IncomeVatDifferenceReport {
  is_taxable_company: boolean
  revenue: number
  vat_base: number
  difference: number
  lines: IncomeVatDifferenceLine[]
  unexplained: number
  notes: Array<{ key: string; label: string; amount: number; explanation: string }>
}

export interface IncomeVatDifferenceDocument {
  type: 'invoice' | 'journal'
  id: number
  number: string
  date: string
  description: string | null
  untaxed_reason: string | null
  amount: number
}

export interface IncomeVatDifferenceDocuments {
  rows: IncomeVatDifferenceDocument[]
  total: number
}

export interface InputVatRow {
  /** `return` = retur pembelian: angkanya minus, tanggalnya tanggal retur. */
  type: 'bill' | 'return'
  id: number
  /** Nomor faktur pembelian, atau nomor retur. */
  bill_number: string
  /** Faktur asal dari baris retur. */
  source_bill_number: string | null
  bill_date: string
  vendor_invoice_number: string | null
  vendor_name: string | null
  dpp: number
  ppn: number
  total: number
}

export interface InputVatReport {
  rows: InputVatRow[]
  /** Total setelah dikurangi retur, beserta jumlah faktur dan returnya sendiri-sendiri. */
  totals: VatSums & { bill_count: number; return_count: number; bills: VatSums; returns: VatSums }
}

// Multi-Periode (Fase 10) — /reports/{profit-loss,balance-sheet}/multi-period.
// Opsi (a): backend menerima periods[] → kolom per periode. Tiap kolom identik
// dengan laporan single-period untuk periode itu.
export interface MultiPeriodInput {
  start_date: string
  end_date: string
  label?: string
}

export interface MultiPeriodColumn {
  label: string
  start_date: string
  end_date: string
}

export interface MultiPeriodRow {
  account_id: number | null
  account_code: string | null
  account_name: string
  account_type: string | null
  values: number[] // sejajar dengan periods[]
}

export interface MultiPeriodSection {
  key: string
  label: string
  rows: MultiPeriodRow[]
  totals: number[] // per periode
}

export interface ProfitLossMultiPeriodSummary {
  total_revenue: number
  total_expense: number
  net_profit_or_loss: number
}

export interface BalanceSheetMultiPeriodSummary {
  total_assets: number
  total_liabilities: number
  total_equity: number
  total_liabilities_and_equity: number
  current_year_profit_or_loss: number
  is_balanced: boolean
}

export interface ProfitLossMultiPeriodReport {
  periods: MultiPeriodColumn[]
  sections: MultiPeriodSection[]
  summary_totals: ProfitLossMultiPeriodSummary[]
}

export interface BalanceSheetMultiPeriodReport {
  periods: MultiPeriodColumn[]
  sections: MultiPeriodSection[]
  summary_totals: BalanceSheetMultiPeriodSummary[]
}

// Laba Ditahan (Fase 9 T9.1) — /reports/retained-earnings.
export interface RetainedEarningsReport {
  beginning_retained_earnings: number
  net_income: number
  /** Perubahan langsung di akun Laba Ditahan: saldo awal, dividen, koreksi. */
  other_changes: number
  ending_retained_earnings: number
}

// Perubahan Ekuitas (Fase 9 T9.2) — /reports/equity-changes.
export interface EquityChangeRow {
  account_id: number | null
  account_code: string | null
  account_name: string
  opening_balance: number
  movement: number
  closing_balance: number
  is_current_earnings: boolean
}

export interface EquityChangesReport {
  rows: EquityChangeRow[]
  totals: { opening_total: number; movement_total: number; closing_total: number }
}

// Arus Kas Metode Langsung (Fase 9 T9.3) — /reports/cash-flow-direct.
export interface CashFlowDirectLine {
  account_id: number | null
  account_code: string | null
  account_name: string
  cash_in: number
  cash_out: number
  net: number
}

export interface CashFlowDirectSection {
  key: string
  label: string
  lines: CashFlowDirectLine[]
  subtotal_net: number
}

export interface CashFlowDirectReport {
  summary: CashFlowSummary
  sections: CashFlowDirectSection[]
  no_cash_accounts: boolean
}

// Arus Kas Langsung per Departemen — /reports/cash-flow-department.
export interface CashFlowAmounts {
  cash_in: number
  cash_out: number
  net: number
}

export interface CashFlowDepartmentColumn {
  /** id departemen sebagai teks, atau 'none' untuk "Tanpa departemen". */
  key: string
  id: number | null
  code: string | null
  name: string
}

export interface CashFlowDepartmentLine extends CashFlowDirectLine {
  by_department: Record<string, CashFlowAmounts>
}

export interface CashFlowDepartmentSection {
  key: string
  label: string
  lines: CashFlowDepartmentLine[]
  subtotal_net: number
  subtotal_by_department: Record<string, CashFlowAmounts>
}

export interface CashFlowDepartmentReport {
  summary: CashFlowSummary & { by_department: Record<string, CashFlowAmounts> }
  departments: CashFlowDepartmentColumn[]
  sections: CashFlowDepartmentSection[]
  no_cash_accounts: boolean
}

// Uang masuk/keluar menurut periode faktur — /reports/cash-flow-invoice-period.
export type InvoicePeriodType = 'sales' | 'purchase'
export type InvoicePeriodTiming = 'same_month' | 'earlier' | 'later'
export type InvoicePeriodKind = 'invoice' | 'deposit_allocated' | 'deposit_unallocated' | 'deposit_refunded'

export interface InvoicePeriodSummary {
  total: number
  invoice_same_month: number
  invoice_earlier: number
  invoice_later: number
  deposit_allocated: number
  deposit_unallocated: number
  deposit_refunded: number
}

export interface InvoicePeriodInvoiceMonth {
  invoice_month: string
  timing: InvoicePeriodTiming | null
  invoice_amount: number
  deposit_amount: number
}

export interface InvoicePeriodMonth extends InvoicePeriodSummary {
  month: string
  by_invoice_month: InvoicePeriodInvoiceMonth[]
}

export interface InvoicePeriodRow {
  kind: InvoicePeriodKind
  document_type: 'payment' | 'deposit'
  document_id: number
  document_number: string
  payment_date: string
  payment_month: string
  party_id: number
  party_name: string
  invoice_id: number | null
  invoice_number: string | null
  invoice_date: string | null
  invoice_month: string | null
  timing: InvoicePeriodTiming | null
  amount: number
}

export interface CashByInvoicePeriodReport {
  summary: InvoicePeriodSummary
  months: InvoicePeriodMonth[]
  rows: InvoicePeriodRow[]
}

// Pendapatan Basis Kas — /reports/cash-basis-income.
export interface CashBasisSeries {
  total: number
  by_month: Record<string, number>
  by_department: Record<string, number>
}

export interface CashBasisRow extends CashBasisSeries {
  key: string
  label: string
}

export interface CashBasisIncomeReport {
  months: string[]
  departments: CashFlowDepartmentColumn[]
  rows: CashBasisRow[]
  income_without_advance: CashBasisRow
  income_with_advance: CashBasisRow
  no_cash_accounts: boolean
}

// Jembatan Akrual ke Kas — /reports/accrual-cash-bridge.
export interface AccrualBridgeLine {
  key: string
  label: string
  amount: number
  type: 'item' | 'subtotal' | 'total'
}

export interface AccrualCashBridgeReport {
  lines: AccrualBridgeLine[]
  receivable: { opening_balance: number; closing_balance: number; change: number }
  check: { cash_per_ledger: number; difference: number; balanced: boolean }
  no_cash_accounts: boolean
}

// Rekap Faktur dan Pelunasan — /sales/ar/settlement-summary dan /purchase/ap/settlement-summary.
export interface SettlementDocument {
  document_id: number
  number: string
  date: string
  due_date: string | null
  grand_total: number
  cash_paid: number
  deposit_used: number
  /** Dikurangi lewat Jurnal Umum atau dokumen kas. */
  via_journal: number
  settlement_discount: number
  /** PPh yang dipotong pelanggan; 0 untuk pembelian. */
  withheld: number
  returned: number
  refunded: number
  outstanding: number
  overdue: number
  last_payment_date: string | null
  days_to_pay: number | null
}

export interface SettlementTotals {
  document_count: number
  settled_count: number
  grand_total: number
  cash_paid: number
  deposit_used: number
  /** Dikurangi lewat Jurnal Umum atau dokumen kas. */
  via_journal: number
  settlement_discount: number
  /** PPh yang dipotong pelanggan; 0 untuk pembelian. */
  withheld: number
  returned: number
  refunded: number
  outstanding: number
  overdue: number
  average_days_to_pay: number | null
}

export interface SettlementParty extends SettlementTotals {
  party_id: number
  party_name: string
  documents: SettlementDocument[]
}

export interface InvoiceSettlementReport {
  as_of: string
  totals: SettlementTotals
  parties: SettlementParty[]
}

// Financial Summary — backend: { profit_loss, balance_sheet, cash_flow }
export interface FinancialSummaryReport {
  profit_loss: {
    net_profit_or_loss: number
  }
  balance_sheet: {
    total_assets: number
    total_liabilities: number
    total_equity: number
    is_balanced: boolean
    current_year_profit_or_loss: number
  }
  cash_flow: {
    opening_cash_balance: number
    cash_in: number
    cash_out: number
    ending_cash_balance: number
  }
}

// AR/AP Aging
export interface AgingBucket {
  current: number
  days_1_30: number
  days_31_60: number
  days_61_90: number
  days_over_90: number
  total: number
}

export interface AgingReportLine {
  contact_id: number
  contact_name: string
  buckets: AgingBucket
}

export interface AgingReport {
  as_of_date: string
  lines: AgingReportLine[]
  totals: AgingBucket
}

// Reconciliation
export interface ReconciliationLine {
  account_id: number
  account_code: string
  account_name: string
  gl_balance: number
  subledger_balance: number
  difference: number
}

export interface ReconciliationReport {
  as_of_date: string
  type: 'ar' | 'ap' | 'inventory'
  lines: ReconciliationLine[]
  total_gl: number
  total_subledger: number
  total_difference: number
  /** Baris akun utang/piutang usaha yang belum punya pemasok atau pelanggan. */
  without_contact: { total: number; lines: UnassignedControlLine[] }
}

export interface UnassignedControlLine {
  journal_entry_id: number
  journal_number: string
  journal_date: string
  account_name: string
  description: string
  amount: number
}

// Stock reports
export interface StockBalanceReportLine {
  product_id: number
  product_code: string
  product_name: string
  warehouse_id: number
  warehouse_name: string
  unit: string
  qty_on_hand: number
  avg_cost: number
  total_value: number
}

// Backend stock-movements report tidak membawa running balance per baris
// (itu tugas kartu stok / A13-245); yang tersedia unit_cost & total_cost.
export interface StockMovementReportLine {
  date: string
  movement_number: string
  movement_type: string
  product_id: number
  product_name: string
  warehouse_name: string
  qty_in: number
  qty_out: number
  unit_cost: number
  total_cost: number
}

export interface StockCardLine {
  date: string
  reference: string
  description: string
  qty_in: number
  qty_out: number
  qty_balance: number
  unit_cost: number
  total_cost: number
}

export interface StockCardReport {
  product_id: number
  product_code: string
  product_name: string
  warehouse_id?: number
  warehouse_name?: string
  date_from: string
  date_to: string
  opening_qty: number
  opening_cost: number
  lines: StockCardLine[]
}

// Inventory Analysis
export interface ValuationReportLine {
  product_id: number
  product_code: string
  product_name: string
  unit: string
  qty_on_hand: number
  avg_cost: number
  total_value: number
}

export interface LowStockReportLine {
  product_id: number
  product_code: string
  product_name: string
  warehouse_name: string
  qty_on_hand: number
  min_stock?: number | null
  unit: string
}

// GRNI Reconciliation — /reports/reconciliation/grni
// Per-GRN line: outstanding qty barang yang diterima tapi belum di-invoice
export interface GrniReconciliationLine {
  goods_receipt_id: number
  receipt_number: string
  receipt_date: string
  vendor_id: number | null
  vendor_name: string | null
  product_id: number | null
  product_name: string | null
  received_quantity: number
  billed_quantity: number
  outstanding_quantity: number
  estimated_outstanding_amount: number
  grni_gl_balance_related: number
  difference: number
  status: 'matched' | 'mismatch'
}

export interface GrniReconciliationReport {
  summary: {
    total_outstanding_quantity: number
    total_estimated_outstanding_amount: number
    total_grni_gl_balance_related: number
    mismatch_count: number
  }
  data: GrniReconciliationLine[]
}

// Deposit Reconciliation — /reports/reconciliation/customer-deposits & vendor-deposits
// Unapplied deposit yang belum dialokasikan ke invoice
export interface DepositReconciliationLine {
  contact_id: number
  contact_number: string
  contact_name: string | null
  deposit_id: number
  deposit_number: string
  deposit_date: string | null
  amount: number
  allocated_amount: number
  remaining_amount: number
  status: string
}

export interface DepositReconciliationReport {
  summary: {
    total_deposit: number
    total_allocated: number
    total_unapplied: number
  }
  data: DepositReconciliationLine[]
}

// Account Ledger — /reports/account-ledger/{account}
// Rincian transaksi per akun dengan running balance (A13-244)
export interface AccountLedgerAccount {
  id: number
  account_code: string
  account_name: string
  account_type: string
  normal_balance: string
  is_active: boolean
}

export interface AccountLedgerLine {
  journal_entry_id: number
  journal_entry_line_id: number
  journal_number: string
  journal_date: string
  description: string | null
  debit: number
  credit: number
  running_balance: number
  source_type: string | null
  source_number: string | null
}

export interface AccountLedgerReport {
  account: AccountLedgerAccount
  opening_balance: { debit: number; credit: number; balance: number }
  period_totals: { debit: number; credit: number; movement_balance: number }
  ending_balance: number
  lines: AccountLedgerLine[]
  total_lines: number
  truncated: boolean
}

// Cash Bank Statement — /cash-bank/reports/account-statement
export interface CashBankAccount {
  id: number
  account_code: string
  account_name: string
  account_type: string
  normal_balance: string
  is_active: boolean
}

export interface AccountStatementLine {
  journal_entry_id: number
  journal_entry_line_id: number
  journal_number: string
  journal_date: string
  description: string | null
  debit: number
  credit: number
  running_balance: number
  source_type: string | null
  source_number: string | null
  source_module: string | null
}

export interface AccountStatementReport {
  account: CashBankAccount
  filter: { cash_bank_account_id: number; start_date: string | null; end_date: string | null }
  opening_balance: number
  period_totals: { debit: number; credit: number }
  ending_balance: number
  lines: AccountStatementLine[]
}

// Fixed Asset Reports — /fixed-assets/reports/*

export interface FaRegisterLine {
  asset_number: string
  asset_name: string
  category: string | null
  asset_class: string | null
  acquisition_date: string | null
  service_start_date: string | null
  useful_life_years: number | null
  acquisition_cost: number
  depreciation_period_total: number
  depreciation_current_year: number
  accumulated_depreciation_until_period: number
  net_book_value_as_of_period: number
  quantity: number
  remaining_quantity: number
  status: string
  department: string | null
  project: string | null
  period_cutoff: string
}

export type FaRegisterReport = FaRegisterLine[]

export interface FaDepreciationDetailLine {
  period: string
  asset_number: string | null
  asset_name: string | null
  category: string | null
  depreciation_amount: number
  accumulated_depreciation_after: number
  net_book_value_after: number
  journal_entry_id: number | null
  status: string
}

export interface FaDepreciationYearlySummaryLine {
  year: string
  asset_number: string | null
  asset_name: string | null
  depreciation_year_total: number
  accumulated_depreciation_end_of_year: number
  net_book_value_end_of_year: number
}

export type FaDepreciationReport =
  | { mode: 'detail'; lines: FaDepreciationDetailLine[] }
  | { mode: 'yearly_summary'; lines: FaDepreciationYearlySummaryLine[] }

export interface FaDisposalLine {
  id: number
  disposal_date: string
  disposal_type: string
  disposal_reason: string | null
  sale_price: number | null
  book_value_at_disposal: number | null
  gain_loss: number | null
  status: string
  asset: {
    asset_number: string
    name: string
    acquisition_cost: number | null
  } | null
}

export type FaDisposalsReport = FaDisposalLine[]

export interface FaReconciliationReport {
  period: string
  asset_register_cost_total: number
  asset_register_accumulated_depreciation: number
  asset_register_net_book_value: number
  gl_fixed_asset_cost_balance: number
  gl_accumulated_depreciation_balance: number
  gl_net_book_value: number
  difference_cost: number
  difference_accumulated_depreciation: number
}

// AR Outstanding — /sales/ar/open-invoices
export interface ArOutstandingRow {
  invoice_id: number
  invoice_number: string
  invoice_date: string | null
  due_date: string | null
  customer_id: number
  customer_name: string
  grand_total: number
  paid_amount: number
  returned_amount: number
  balance_due: number
  status: string
}

export interface ArOutstandingReport {
  rows: ArOutstandingRow[]
  totals: { grand_total: number; paid_amount: number; balance_due: number }
}

// AP Outstanding — /purchase/ap/open-bills
export interface ApOutstandingRow {
  bill_id: number
  bill_number: string
  bill_date: string | null
  due_date: string | null
  vendor_id: number
  vendor_name: string
  grand_total: number
  paid_amount: number
  returned_amount: number
  balance_due: number
  status: string
}

export interface ApOutstandingReport {
  rows: ApOutstandingRow[]
  totals: { grand_total: number; paid_amount: number; balance_due: number }
}

// AR Customer Summary — /sales/ar/customer-summary
export interface ArCustomerSummaryRow {
  customer_id: number
  customer_name: string
  debit: number
  credit: number
  balance: number
  unapplied_deposit_total: number
  net_customer_exposure: number
}

export interface ArCustomerSummaryReport {
  rows: ArCustomerSummaryRow[]
  totals: { balance: number; net_customer_exposure: number }
}

// AP Vendor Summary — /purchase/ap/vendor-summary
export interface ApVendorSummaryRow {
  vendor_id: number
  vendor_name: string
  debit: number
  credit: number
  balance: number
  unapplied_deposit_total: number
  net_vendor_exposure: number
}

export interface ApVendorSummaryReport {
  rows: ApVendorSummaryRow[]
  totals: { balance: number; net_vendor_exposure: number }
}

// Sales Aggregation Reports — /reports/sales/{summary,by-customer,by-product}
export interface SalesSummaryRow {
  period: string
  invoice_count: number
  subtotal: number
  tax: number
  total: number
}

export interface SalesSummaryReport {
  rows: SalesSummaryRow[]
  totals: { invoice_count: number; subtotal: number; tax: number; total: number }
}

export interface SalesByCustomerRow {
  customer_id: number
  customer_name: string
  invoice_count: number
  subtotal: number
  tax: number
  total: number
}

export interface SalesByCustomerReport {
  rows: SalesByCustomerRow[]
  totals: { invoice_count: number; subtotal: number; tax: number; total: number }
}

export interface SalesByProductRow {
  product_id: number
  product_code: string
  product_name: string
  qty: number
  subtotal: number
  total: number
}

export interface SalesByProductReport {
  rows: SalesByProductRow[]
  totals: { qty: number; subtotal: number; total: number }
}

// Purchase Aggregation Reports — /reports/purchase/{summary,by-vendor,by-product}
export interface PurchaseSummaryRow {
  period: string
  bill_count: number
  subtotal: number
  tax: number
  total: number
}

export interface PurchaseSummaryReport {
  rows: PurchaseSummaryRow[]
  totals: { bill_count: number; subtotal: number; tax: number; total: number }
}

export interface PurchaseByVendorRow {
  vendor_id: number
  vendor_name: string
  bill_count: number
  subtotal: number
  tax: number
  total: number
}

export interface PurchaseByVendorReport {
  rows: PurchaseByVendorRow[]
  totals: { bill_count: number; subtotal: number; tax: number; total: number }
}

export interface PurchaseByProductRow {
  product_id: number
  product_code: string
  product_name: string
  qty: number
  subtotal: number
  total: number
}

export interface PurchaseByProductReport {
  rows: PurchaseByProductRow[]
  totals: { qty: number; subtotal: number; total: number }
}

// NOTE: Transaction list report (/reports/transactions) dan export PDF/Excel
// (/reports/{type}/export/*) TIDAK punya route backend (Audit-12 A12-15).
// Endpoint & UI-nya sengaja dihapus, bukan dibiarkan memanggil 404.

// Laporan Tersimpan (Fase 13). report_key = id laporan (mis. 'general-ledger'),
// params = filter ReportParams yang disimpan. Dibagikan ke banyak user.
export interface SavedReport {
  id: number
  report_key: string
  name: string
  params: ReportParams
  is_owner: boolean
  owner_user_id: number
  shared_user_ids: number[]
  created_at: string | null
  updated_at: string | null
}

export interface SavedReportInput {
  report_key: string
  name: string
  params: ReportParams
  shared_user_ids?: number[]
}

export interface ShareableUser {
  id: number
  name: string
  email: string
}
