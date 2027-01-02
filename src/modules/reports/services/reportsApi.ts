import axios from 'axios'
import { http } from '@/services/http'
import type { ApiResponse } from '@/types/api.types'
import type {
  ReportParams,
  SalesSummaryReport,
  SalesSummaryRow,
  SalesByCustomerReport,
  SalesByCustomerRow,
  SalesByProductReport,
  SalesByProductRow,
  PurchaseSummaryReport,
  PurchaseSummaryRow,
  PurchaseByVendorReport,
  PurchaseByVendorRow,
  PurchaseByProductReport,
  PurchaseByProductRow,
  GeneralLedgerReport,
  GeneralLedgerDetailReport,
  GeneralLedgerDetailLine,
  JournalListReport,
  JournalListRow,
  InventoryAgingReport,
  InventoryAgingRow,
  InventoryAgingBuckets,
  ProductHistoryReport,
  ProductHistoryRow,
  ProductHistoryDocumentType,
  OpnameWorksheetReport,
  OpnameWorksheetRow,
  RetainedEarningsReport,
  EquityChangesReport,
  EquityChangeRow,
  CashFlowDirectReport,
  CashFlowDirectSection,
  CashFlowDirectLine,
  CashFlowAmounts,
  CashFlowDepartmentReport,
  CashByInvoicePeriodReport,
  CashBasisRow,
  CashBasisIncomeReport,
  AccrualCashBridgeReport,
  InvoiceSettlementReport,
  SettlementTotals,
  SettlementDocument,
  InvoicePeriodType,
  InvoicePeriodTiming,
  InvoicePeriodKind,
  MultiPeriodInput,
  MultiPeriodSection,
  MultiPeriodRow,
  ProfitLossMultiPeriodReport,
  BalanceSheetMultiPeriodReport,
  IncomeVatDifferenceDocuments,
  IncomeVatDifferenceReport,
  OutputVatReport,
  OutputVatRow,
  VatSums,
  InputVatReport,
  InputVatRow,
  TrialBalanceReport,
  TrialBalanceAccount,
  TrialBalanceTotals,
  ProfitLossReport,
  BalanceSheetReport,
  ReportSection,
  ReportAccountLine,
  CashFlowReport,
  CashFlowAccount,
  FinancialSummaryReport,
  AgingReport,
  StockBalanceReportLine,
  StockMovementReportLine,
  StockCardReport,
  ValuationReportLine,
  LowStockReportLine,
  GrniReconciliationReport,
  GrniReconciliationLine,
  DepositReconciliationReport,
  DepositReconciliationLine,
  AccountLedgerReport,
  AccountLedgerLine,
  AccountStatementReport,
  AccountStatementLine,
  CashBankAccount,
  FaRegisterReport,
  FaDepreciationReport,
  FaDisposalsReport,
  FaReconciliationReport,
  ArOutstandingReport,
  ArOutstandingRow,
  ApOutstandingReport,
  ApOutstandingRow,
  ArCustomerSummaryReport,
  ArCustomerSummaryRow,
  ApVendorSummaryReport,
  ApVendorSummaryRow,
} from '../types/reports.types'
import { adaptApiResponse, adaptApAgingResponse, adaptReconciliationReport } from '@/modules/purchase/services/apAdapters'
import { useAuthStore } from '@/stores/useAuthStore'

// ---------------------------------------------------------------------------
// Adapter boundary (Audit-12 A12-12).
//
// Backend report service mengembalikan { valid, filter, ... } dengan array yang
// kadang kosong/absen. Helper di bawah menormalkan setiap response menjadi
// shape stabil di reports.types.ts, sehingga page tidak pernah membaca
// property `undefined` dan crash.
// ---------------------------------------------------------------------------

type Raw = Record<string, unknown>

function asRecord(value: unknown): Raw {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Raw) : {}
}

function asArray(value: unknown): Raw[] {
  return Array.isArray(value) ? (value as unknown[]).map(asRecord) : []
}

function num(value: unknown): number {
  const n = typeof value === 'string' ? Number(value) : value
  return typeof n === 'number' && Number.isFinite(n) ? n : 0
}

function str(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function adaptTrialBalance(raw: Raw): TrialBalanceReport {
  const accounts: TrialBalanceAccount[] = asArray(raw.accounts).map((a) => ({
    account_id: num(a.account_id),
    account_code: str(a.account_code),
    account_name: str(a.account_name),
    account_type: str(a.account_type),
    normal_balance: str(a.normal_balance),
    is_active: Boolean(a.is_active),
    opening_debit: num(a.opening_debit),
    opening_credit: num(a.opening_credit),
    period_debit: num(a.period_debit),
    period_credit: num(a.period_credit),
    ending_debit: num(a.ending_debit),
    ending_credit: num(a.ending_credit),
    ending_balance: num(a.ending_balance),
  }))
  const t = asRecord(raw.totals)
  const totals: TrialBalanceTotals = {
    opening_debit: num(t.opening_debit),
    opening_credit: num(t.opening_credit),
    period_debit: num(t.period_debit),
    period_credit: num(t.period_credit),
    ending_debit: num(t.ending_debit),
    ending_credit: num(t.ending_credit),
    difference: num(t.difference),
    is_balanced: Boolean(t.is_balanced),
  }
  return { accounts, totals }
}

function adaptAccountLine(a: Raw): ReportAccountLine {
  return {
    account_id: a.account_id == null ? null : num(a.account_id),
    account_code: a.account_code == null ? null : str(a.account_code),
    account_name: str(a.account_name),
    account_type: str(a.account_type),
    normal_balance: str(a.normal_balance),
    debit: num(a.debit),
    credit: num(a.credit),
    amount: num(a.amount),
    is_active: Boolean(a.is_active),
    is_system_generated: Boolean(a.is_system_generated),
  }
}

function adaptSections(raw: Raw): ReportSection[] {
  return asArray(raw.sections).map((s) => ({
    key: str(s.key),
    label: str(s.label),
    accounts: asArray(s.accounts).map(adaptAccountLine),
    total: num(s.total),
  }))
}

function adaptProfitLoss(raw: Raw): ProfitLossReport {
  const t = asRecord(raw.totals)
  return {
    sections: adaptSections(raw),
    totals: {
      total_revenue: num(t.total_revenue),
      total_expense: num(t.total_expense),
      net_profit: num(t.net_profit),
      net_loss: num(t.net_loss),
      net_profit_or_loss: num(t.net_profit_or_loss),
    },
  }
}

function adaptBalanceSheet(raw: Raw): BalanceSheetReport {
  const t = asRecord(raw.totals)
  return {
    sections: adaptSections(raw),
    totals: {
      total_assets: num(t.total_assets),
      total_liabilities: num(t.total_liabilities),
      total_equity: num(t.total_equity),
      total_liabilities_and_equity: num(t.total_liabilities_and_equity),
      current_year_profit_or_loss: num(t.current_year_profit_or_loss),
      difference: num(t.difference),
      is_balanced: Boolean(t.is_balanced),
    },
  }
}

function adaptCashFlowSection(raw: unknown): import('../types/reports.types').CashFlowSection | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined
  const r = raw as Raw
  return { cash_in: num(r.cash_in), cash_out: num(r.cash_out), net: num(r.net) }
}

function adaptCashFlow(raw: Raw): CashFlowReport {
  const s = asRecord(raw.summary)
  const accounts: CashFlowAccount[] = asArray(raw.accounts).map((a) => ({
    account_id: num(a.account_id),
    account_code: str(a.account_code),
    account_name: str(a.account_name),
    normal_balance: str(a.normal_balance),
    opening_balance: num(a.opening_balance),
    cash_in: num(a.cash_in),
    cash_out: num(a.cash_out),
    net_cash_flow: num(a.net_cash_flow),
    ending_balance: num(a.ending_balance),
    is_active: Boolean(a.is_active),
  }))
  const rawSections = raw.sections && typeof raw.sections === 'object' && !Array.isArray(raw.sections) ? (raw.sections as Raw) : null
  return {
    summary: {
      opening_cash_balance: num(s.opening_cash_balance),
      cash_in: num(s.cash_in),
      cash_out: num(s.cash_out),
      net_cash_flow: num(s.net_cash_flow),
      ending_cash_balance: num(s.ending_cash_balance),
    },
    accounts,
    no_cash_accounts: Boolean(asRecord(raw.notes).no_cash_accounts),
    sections: rawSections ? {
      operating: adaptCashFlowSection(rawSections.operating),
      investing: adaptCashFlowSection(rawSections.investing),
      financing: adaptCashFlowSection(rawSections.financing),
      unclassified: adaptCashFlowSection(rawSections.unclassified),
    } : undefined,
  }
}

function adaptFinancialSummary(raw: Raw): FinancialSummaryReport {
  const pl = asRecord(raw.profit_loss)
  const bs = asRecord(raw.balance_sheet)
  const cf = asRecord(raw.cash_flow)
  return {
    profit_loss: { net_profit_or_loss: num(pl.net_profit_or_loss) },
    balance_sheet: {
      total_assets: num(bs.total_assets),
      total_liabilities: num(bs.total_liabilities),
      total_equity: num(bs.total_equity),
      is_balanced: Boolean(bs.is_balanced),
      current_year_profit_or_loss: num(bs.current_year_profit_or_loss),
    },
    cash_flow: {
      opening_cash_balance: num(cf.opening_cash_balance),
      cash_in: num(cf.cash_in),
      cash_out: num(cf.cash_out),
      ending_cash_balance: num(cf.ending_cash_balance),
    },
  }
}

// General Ledger — backend: { accounts: [{ account, opening_balance,
// period_totals, ending_balance }] }. Shape lama membaca `accounts[].lines`
// dan crash (A13-232). Di sini diratakan ke ringkasan per akun.
function adaptGeneralLedger(raw: Raw): GeneralLedgerReport {
  return {
    accounts: asArray(raw.accounts).map((row) => {
      const account = asRecord(row.account)
      const period = asRecord(row.period_totals)
      const opening = asRecord(row.opening_balance)
      return {
        account_id: num(account.id),
        account_code: str(account.account_code),
        account_name: str(account.account_name),
        account_type: str(account.account_type),
        normal_balance: str(account.normal_balance),
        opening_balance: num(opening.balance),
        period_debit: num(period.debit),
        period_credit: num(period.credit),
        ending_balance: num(row.ending_balance),
      }
    }),
  }
}

// Buku Besar - Rincian (Fase 7): sama seperti ringkasan tetapi tiap akun membawa `lines`.
function adaptGeneralLedgerDetail(raw: Raw): GeneralLedgerDetailReport {
  return {
    accounts: asArray(raw.accounts).map((row) => {
      const account = asRecord(row.account)
      const period = asRecord(row.period_totals)
      const opening = asRecord(row.opening_balance)
      const lines: GeneralLedgerDetailLine[] = asArray(row.lines).map((l) => ({
        journal_entry_id: num(l.journal_entry_id),
        journal_number: str(l.journal_number),
        journal_date: str(l.journal_date),
        description: l.description == null ? null : str(l.description),
        debit: num(l.debit),
        credit: num(l.credit),
        running_balance: num(l.running_balance),
        source_type: l.source_type == null ? null : str(l.source_type),
        source_number: l.source_number == null ? null : str(l.source_number),
        source_module: l.source_module == null ? null : str(l.source_module),
      }))
      return {
        account_id: num(account.id),
        account_code: str(account.account_code),
        account_name: str(account.account_name),
        account_type: str(account.account_type),
        normal_balance: str(account.normal_balance),
        opening_balance: num(opening.balance),
        period_debit: num(period.debit),
        period_credit: num(period.credit),
        ending_balance: num(row.ending_balance),
        lines,
      }
    }),
  }
}

// Laporan Jurnal (Fase 7 T7.2/T7.3): daftar jurnal posted + total debit/kredit per jurnal.
function adaptJournalList(raw: Raw): JournalListReport {
  const totals = asRecord(raw.totals)
  const filter = asRecord(raw.filter)
  const rows: JournalListRow[] = asArray(raw.rows).map((r) => ({
    journal_entry_id: num(r.journal_entry_id),
    journal_number: str(r.journal_number),
    journal_date: str(r.journal_date),
    description: r.description == null ? null : str(r.description),
    source_type: r.source_type == null ? null : str(r.source_type),
    source_number: r.source_number == null ? null : str(r.source_number),
    source_module: r.source_module == null ? null : str(r.source_module),
    total_debit: num(r.total_debit),
    total_credit: num(r.total_credit),
    line_count: num(r.line_count),
  }))
  return {
    rows,
    totals: {
      journal_count: num(totals.journal_count),
      total_debit: num(totals.total_debit),
      total_credit: num(totals.total_credit),
    },
    filter: {
      start_date: filter.start_date == null ? null : str(filter.start_date),
      end_date: filter.end_date == null ? null : str(filter.end_date),
      source: str(filter.source) || 'all',
    },
  }
}

// Umur Persediaan (Fase 8 T8.1). Response inventory dibungkus { as_of_date, rows, totals }.
function adaptInventoryAgingBuckets(raw: Raw): InventoryAgingBuckets {
  return {
    days_0_30: num(raw['0_30']),
    days_31_60: num(raw['31_60']),
    days_61_90: num(raw['61_90']),
    days_over_90: num(raw.over_90),
  }
}

function adaptInventoryAging(raw: Raw): InventoryAgingReport {
  const totals = asRecord(raw.totals)
  const rows: InventoryAgingRow[] = asArray(raw.rows).map((r) => ({
    product_id: num(r.product_id),
    product_code: str(r.product_code),
    product_name: str(r.product_name),
    warehouse_id: num(r.warehouse_id),
    warehouse_name: str(r.warehouse_name),
    quantity_on_hand: num(r.quantity_on_hand),
    average_cost: num(r.average_cost),
    total_value: num(r.total_value),
    last_inbound_date: r.last_inbound_date == null ? null : str(r.last_inbound_date),
    age_days: num(r.age_days),
    buckets: adaptInventoryAgingBuckets(asRecord(r.buckets)),
  }))
  return {
    as_of_date: str(raw.as_of_date),
    rows,
    totals: {
      total_quantity_on_hand: num(totals.total_quantity_on_hand),
      total_value: num(totals.total_value),
      buckets: adaptInventoryAgingBuckets(asRecord(totals.buckets)),
    },
  }
}

// Kertas Kerja Opname (Fase 8 T8.3).
function adaptOpnameWorksheet(raw: Raw): OpnameWorksheetReport {
  const opnameRaw = raw.opname == null ? null : asRecord(raw.opname)
  const totals = asRecord(raw.totals)
  const rows: OpnameWorksheetRow[] = asArray(raw.rows).map((r) => ({
    product_id: num(r.product_id),
    product_code: str(r.product_code),
    product_name: str(r.product_name),
    warehouse_id: num(r.warehouse_id),
    warehouse_name: str(r.warehouse_name),
    unit_name: str(r.unit_name),
    system_quantity: num(r.system_quantity),
    physical_quantity: r.physical_quantity == null ? null : num(r.physical_quantity),
    difference_quantity: num(r.difference_quantity),
    average_cost: num(r.average_cost),
    difference_value: num(r.difference_value),
    counted: Boolean(r.counted),
  }))
  return {
    opname: opnameRaw == null ? null : {
      id: num(opnameRaw.id),
      opname_number: str(opnameRaw.opname_number),
      opname_date: opnameRaw.opname_date == null ? null : str(opnameRaw.opname_date),
      status: str(opnameRaw.status),
      warehouse_id: num(opnameRaw.warehouse_id),
      warehouse_name: str(opnameRaw.warehouse_name),
    },
    rows,
    totals: {
      line_count: num(totals.line_count),
      counted_lines: num(totals.counted_lines),
      total_system_quantity: num(totals.total_system_quantity),
      total_physical_quantity: num(totals.total_physical_quantity),
      total_difference_quantity: num(totals.total_difference_quantity),
      total_difference_value: num(totals.total_difference_value),
    },
  }
}

// AR aging — backend: { as_of_date, buckets, customers: [{ customer_id,
// customer_name, buckets, total }] }. UI membaca lines/totals (A13-235).
function adaptAgingBucket(bucket: Raw) {
  return {
    current: num(bucket.current),
    days_1_30: num(bucket['1_30']),
    days_31_60: num(bucket['31_60']),
    days_61_90: num(bucket['61_90']),
    days_over_90: num(bucket.over_90),
    total: num(bucket.current) + num(bucket['1_30']) + num(bucket['31_60']) + num(bucket['61_90']) + num(bucket.over_90),
  }
}

function adaptArAging(raw: Raw): AgingReport {
  return {
    as_of_date: str(raw.as_of_date),
    lines: asArray(raw.customers).map((c) => ({
      contact_id: num(c.customer_id),
      contact_name: str(c.customer_name),
      buckets: adaptAgingBucket(asRecord(c.buckets)),
    })),
    totals: adaptAgingBucket(asRecord(raw.buckets)),
  }
}

// Inventory reports — backend membungkus baris dalam objek { filters, rows,
// totals }. UI lama memanggil `.map()` pada objek dan crash (A13-237/238).
function adaptStockBalances(raw: Raw): StockBalanceReportLine[] {
  return asArray(raw.rows).map((r) => {
    const product = asRecord(r.product)
    const warehouse = asRecord(r.warehouse)
    return {
      product_id: num(product.id),
      product_code: str(product.code),
      product_name: str(product.name),
      warehouse_id: num(warehouse.id),
      warehouse_name: str(warehouse.name),
      unit: str(r.unit),
      qty_on_hand: num(r.quantity_on_hand),
      avg_cost: num(r.average_cost),
      total_value: num(r.total_value),
    }
  })
}

function adaptStockMovements(raw: Raw): StockMovementReportLine[] {
  return asArray(raw.rows).map((r) => {
    const product = asRecord(r.product)
    const warehouse = asRecord(r.warehouse)
    return {
      date: str(r.movement_date),
      movement_number: str(r.movement_number),
      movement_type: str(r.movement_type),
      product_id: num(product.id),
      product_name: str(product.name),
      warehouse_name: str(warehouse.name),
      qty_in: num(r.quantity_in),
      qty_out: num(r.quantity_out),
      unit_cost: num(r.unit_cost),
      total_cost: num(r.total_cost),
    }
  })
}

function adaptValuation(raw: Raw): ValuationReportLine[] {
  return asArray(raw.rows).map((r) => ({
    product_id: num(r.product_id),
    product_code: str(r.product_code),
    product_name: str(r.product_name),
    unit: str(r.unit),
    qty_on_hand: num(r.quantity_on_hand),
    avg_cost: num(r.average_cost),
    total_value: num(r.total_value),
  }))
}

function adaptGrni(raw: Raw): GrniReconciliationReport {
  const summary = asRecord(raw.summary)
  const data: GrniReconciliationLine[] = asArray(raw.data).map((r) => ({
    goods_receipt_id: num(r.goods_receipt_id),
    receipt_number: str(r.receipt_number),
    receipt_date: str(r.receipt_date),
    vendor_id: r.vendor_id == null ? null : num(r.vendor_id),
    vendor_name: r.vendor_name == null ? null : str(r.vendor_name),
    product_id: r.product_id == null ? null : num(r.product_id),
    product_name: r.product_name == null ? null : str(r.product_name),
    received_quantity: num(r.received_quantity),
    billed_quantity: num(r.billed_quantity),
    outstanding_quantity: num(r.outstanding_quantity),
    estimated_outstanding_amount: num(r.estimated_outstanding_amount),
    grni_gl_balance_related: num(r.grni_gl_balance_related),
    difference: num(r.difference),
    status: str(r.status) === 'mismatch' ? 'mismatch' : 'matched',
  }))
  return {
    summary: {
      total_outstanding_quantity: num(summary.total_outstanding_quantity),
      total_estimated_outstanding_amount: num(summary.total_estimated_outstanding_amount),
      total_grni_gl_balance_related: num(summary.total_grni_gl_balance_related),
      mismatch_count: num(summary.mismatch_count),
    },
    data,
  }
}

function adaptDeposits(raw: Raw, contactKey: 'customer' | 'vendor'): DepositReconciliationReport {
  const summary = asRecord(raw.summary)
  const idKey = `${contactKey}_id`
  const numKey = `${contactKey}_number`
  const nameKey = `${contactKey}_name`
  const data: DepositReconciliationLine[] = asArray(raw.data).map((r) => ({
    contact_id: num(r[idKey]),
    contact_number: str(r[numKey]),
    contact_name: r[nameKey] == null ? null : str(r[nameKey]),
    deposit_id: num(r.deposit_id),
    deposit_number: str(r.deposit_number),
    deposit_date: r.deposit_date == null ? null : str(r.deposit_date),
    amount: num(r.amount),
    allocated_amount: num(r.allocated_amount),
    remaining_amount: num(r.remaining_amount),
    status: str(r.status),
  }))
  return {
    summary: {
      total_deposit: num(summary.total_deposit),
      total_allocated: num(summary.total_allocated),
      total_unapplied: num(summary.total_unapplied),
    },
    data,
  }
}

function adaptAccountLedger(raw: Raw): AccountLedgerReport {
  const account = asRecord(raw.account)
  const opening = asRecord(raw.opening_balance)
  const period = asRecord(raw.period_totals)
  const lines: AccountLedgerLine[] = asArray(raw.lines).map((l) => ({
    journal_entry_id: num(l.journal_entry_id),
    journal_entry_line_id: num(l.journal_entry_line_id),
    journal_number: str(l.journal_number),
    journal_date: str(l.journal_date),
    description: l.description == null ? null : str(l.description),
    debit: num(l.debit),
    credit: num(l.credit),
    running_balance: num(l.running_balance),
    source_type: l.source_type == null ? null : str(l.source_type),
    source_number: l.source_number == null ? null : str(l.source_number),
  }))
  return {
    account: {
      id: num(account.id),
      account_code: str(account.account_code),
      account_name: str(account.account_name),
      account_type: str(account.account_type),
      normal_balance: str(account.normal_balance),
      is_active: Boolean(account.is_active),
    },
    opening_balance: { debit: num(opening.debit), credit: num(opening.credit), balance: num(opening.balance) },
    period_totals: { debit: num(period.debit), credit: num(period.credit), movement_balance: num(period.movement_balance) },
    ending_balance: num(raw.ending_balance),
    lines,
    total_lines: raw.total_lines != null ? num(raw.total_lines) : lines.length,
    truncated: Boolean(raw.truncated),
  }
}

function adaptAlertRows(raw: Raw): LowStockReportLine[] {
  return asArray(raw.rows).map((r) => ({
    product_id: num(r.product_id),
    product_code: str(r.product_code),
    product_name: str(r.product_name),
    warehouse_name: str(r.warehouse_name),
    qty_on_hand: num(r.quantity_on_hand),
    min_stock: r.min_stock == null ? null : num(r.min_stock),
    unit: str(r.unit),
  }))
}

function adaptAccountStatement(raw: Raw): AccountStatementReport {
  const account = asRecord(raw.account)
  const filter = asRecord(raw.filter)
  const period = asRecord(raw.period_totals)
  const lines: AccountStatementLine[] = asArray(raw.lines).map((l) => ({
    journal_entry_id: num(l.journal_entry_id),
    journal_entry_line_id: num(l.journal_entry_line_id),
    journal_number: str(l.journal_number),
    journal_date: str(l.journal_date),
    description: l.description == null ? null : str(l.description),
    debit: num(l.debit),
    credit: num(l.credit),
    running_balance: num(l.running_balance),
    source_type: l.source_type == null ? null : str(l.source_type),
    source_number: l.source_number == null ? null : str(l.source_number),
    source_module: l.source_module == null ? null : str(l.source_module),
  }))
  return {
    account: {
      id: num(account.id),
      account_code: str(account.account_code),
      account_name: str(account.account_name),
      account_type: str(account.account_type),
      normal_balance: str(account.normal_balance),
      is_active: Boolean(account.is_active),
    },
    filter: {
      cash_bank_account_id: num(filter.cash_bank_account_id),
      start_date: filter.start_date == null ? null : str(filter.start_date),
      end_date: filter.end_date == null ? null : str(filter.end_date),
    },
    opening_balance: num(raw.opening_balance),
    period_totals: { debit: num(period.debit), credit: num(period.credit) },
    ending_balance: num(raw.ending_balance),
    lines,
  }
}

// Laba Ditahan (Fase 9 T9.1).
function adaptRetainedEarnings(raw: Raw): RetainedEarningsReport {
  return {
    beginning_retained_earnings: num(raw.beginning_retained_earnings),
    net_income: num(raw.net_income),
    other_changes: num(raw.other_changes),
    ending_retained_earnings: num(raw.ending_retained_earnings),
  }
}

// Perubahan Ekuitas (Fase 9 T9.2).
function adaptEquityChanges(raw: Raw): EquityChangesReport {
  const totals = asRecord(raw.totals)
  const rows: EquityChangeRow[] = asArray(raw.rows).map((r) => ({
    account_id: r.account_id == null ? null : num(r.account_id),
    account_code: r.account_code == null ? null : str(r.account_code),
    account_name: str(r.account_name),
    opening_balance: num(r.opening_balance),
    movement: num(r.movement),
    closing_balance: num(r.closing_balance),
    is_current_earnings: Boolean(r.is_current_earnings),
  }))
  return {
    rows,
    totals: {
      opening_total: num(totals.opening_total),
      movement_total: num(totals.movement_total),
      closing_total: num(totals.closing_total),
    },
  }
}

function adaptAmounts(raw: Raw): CashFlowAmounts {
  return { cash_in: num(raw.cash_in), cash_out: num(raw.cash_out), net: num(raw.net) }
}

function adaptAmountMap(value: unknown): Record<string, CashFlowAmounts> {
  const out: Record<string, CashFlowAmounts> = {}
  for (const [key, v] of Object.entries(asRecord(value))) out[key] = adaptAmounts(asRecord(v))
  return out
}

// Arus Kas Langsung per Departemen.
function adaptCashFlowDepartment(raw: Raw): CashFlowDepartmentReport {
  const summary = asRecord(raw.summary)
  const notes = asRecord(raw.notes)
  return {
    summary: {
      opening_cash_balance: num(summary.opening_cash_balance),
      cash_in: num(summary.cash_in),
      cash_out: num(summary.cash_out),
      net_cash_flow: num(summary.net_cash_flow),
      ending_cash_balance: num(summary.ending_cash_balance),
      by_department: adaptAmountMap(summary.by_department),
    },
    departments: asArray(raw.departments).map((d) => ({
      key: str(d.key),
      id: d.id == null ? null : num(d.id),
      code: d.code == null ? null : str(d.code),
      name: str(d.name),
    })),
    sections: asArray(raw.sections).map((s) => ({
      key: str(s.key),
      label: str(s.label),
      subtotal_net: num(s.subtotal_net),
      subtotal_by_department: adaptAmountMap(s.subtotal_by_department),
      lines: asArray(s.lines).map((l) => ({
        account_id: l.account_id == null ? null : num(l.account_id),
        account_code: l.account_code == null ? null : str(l.account_code),
        account_name: str(l.account_name),
        cash_in: num(l.cash_in),
        cash_out: num(l.cash_out),
        net: num(l.net),
        by_department: adaptAmountMap(l.by_department),
      })),
    })),
    no_cash_accounts: Boolean(notes.no_cash_accounts),
  }
}

function adaptNumberMap(value: unknown): Record<string, number> {
  const out: Record<string, number> = {}
  for (const [key, v] of Object.entries(asRecord(value))) out[key] = num(v)
  return out
}

function adaptCashBasisRow(raw: Raw): CashBasisRow {
  return {
    key: str(raw.key),
    label: str(raw.label),
    total: num(raw.total),
    by_month: adaptNumberMap(raw.by_month),
    by_department: adaptNumberMap(raw.by_department),
  }
}

// Pendapatan Basis Kas.
function adaptCashBasisIncome(raw: Raw): CashBasisIncomeReport {
  const notes = asRecord(raw.notes)
  return {
    months: Array.isArray(raw.months) ? raw.months.map(str) : [],
    departments: asArray(raw.departments).map((d) => ({
      key: str(d.key),
      id: d.id == null ? null : num(d.id),
      code: d.code == null ? null : str(d.code),
      name: str(d.name),
    })),
    rows: asArray(raw.rows).map(adaptCashBasisRow),
    income_without_advance: adaptCashBasisRow(asRecord(raw.income_without_advance)),
    income_with_advance: adaptCashBasisRow(asRecord(raw.income_with_advance)),
    no_cash_accounts: Boolean(notes.no_cash_accounts),
  }
}

// Jembatan Akrual ke Kas.
function adaptAccrualCashBridge(raw: Raw): AccrualCashBridgeReport {
  const receivable = asRecord(raw.receivable)
  const check = asRecord(raw.check)
  const notes = asRecord(raw.notes)
  return {
    lines: asArray(raw.lines).map((l) => ({
      key: str(l.key),
      label: str(l.label),
      amount: num(l.amount),
      type: l.type === 'subtotal' || l.type === 'total' ? l.type : 'item',
    })),
    receivable: {
      opening_balance: num(receivable.opening_balance),
      closing_balance: num(receivable.closing_balance),
      change: num(receivable.change),
    },
    check: {
      cash_per_ledger: num(check.cash_per_ledger),
      difference: num(check.difference),
      balanced: Boolean(check.balanced),
    },
    no_cash_accounts: Boolean(notes.no_cash_accounts),
  }
}

function adaptSettlementTotals(raw: Raw): SettlementTotals {
  return {
    document_count: num(raw.document_count),
    settled_count: num(raw.settled_count),
    grand_total: num(raw.grand_total),
    cash_paid: num(raw.cash_paid),
    deposit_used: num(raw.deposit_used),
    via_journal: num(raw.via_journal),
    settlement_discount: num(raw.settlement_discount),
    withheld: num(raw.withheld),
    returned: num(raw.returned),
    refunded: num(raw.refunded),
    outstanding: num(raw.outstanding),
    overdue: num(raw.overdue),
    average_days_to_pay: raw.average_days_to_pay == null ? null : num(raw.average_days_to_pay),
  }
}

// Rekap Faktur dan Pelunasan per pelanggan/pemasok.
function adaptInvoiceSettlement(raw: Raw): InvoiceSettlementReport {
  const filter = asRecord(raw.filter)
  return {
    as_of: str(filter.as_of),
    totals: adaptSettlementTotals(asRecord(raw.totals)),
    parties: asArray(raw.parties).map((p) => ({
      party_id: num(p.party_id),
      party_name: str(p.party_name),
      ...adaptSettlementTotals(p),
      documents: asArray(p.documents).map((d): SettlementDocument => ({
        document_id: num(d.document_id),
        number: str(d.number),
        date: str(d.date),
        due_date: d.due_date == null ? null : str(d.due_date),
        grand_total: num(d.grand_total),
        cash_paid: num(d.cash_paid),
        deposit_used: num(d.deposit_used),
        via_journal: num(d.via_journal),
        settlement_discount: num(d.settlement_discount),
        withheld: num(d.withheld),
        returned: num(d.returned),
        refunded: num(d.refunded),
        outstanding: num(d.outstanding),
        overdue: num(d.overdue),
        last_payment_date: d.last_payment_date == null ? null : str(d.last_payment_date),
        days_to_pay: d.days_to_pay == null ? null : num(d.days_to_pay),
      })),
    })),
  }
}

// Uang masuk/keluar menurut periode faktur.
function adaptTiming(value: unknown): InvoicePeriodTiming | null {
  return value === 'same_month' || value === 'earlier' || value === 'later' ? value : null
}

function adaptCashByInvoicePeriod(raw: Raw): CashByInvoicePeriodReport {
  const summaryOf = (r: Raw) => ({
    total: num(r.total),
    invoice_same_month: num(r.invoice_same_month),
    invoice_earlier: num(r.invoice_earlier),
    invoice_later: num(r.invoice_later),
    deposit_allocated: num(r.deposit_allocated),
    deposit_unallocated: num(r.deposit_unallocated),
    deposit_refunded: num(r.deposit_refunded),
  })
  return {
    summary: summaryOf(asRecord(raw.summary)),
    months: asArray(raw.months).map((m) => ({
      month: str(m.month),
      ...summaryOf(m),
      by_invoice_month: asArray(m.by_invoice_month).map((b) => ({
        invoice_month: str(b.invoice_month),
        timing: adaptTiming(b.timing),
        invoice_amount: num(b.invoice_amount),
        deposit_amount: num(b.deposit_amount),
      })),
    })),
    rows: asArray(raw.rows).map((r) => ({
      kind: str(r.kind) as InvoicePeriodKind,
      document_type: r.document_type === 'deposit' ? 'deposit' : 'payment',
      document_id: num(r.document_id),
      document_number: str(r.document_number),
      payment_date: str(r.payment_date),
      payment_month: str(r.payment_month),
      party_id: num(r.party_id),
      party_name: str(r.party_name),
      invoice_id: r.invoice_id == null ? null : num(r.invoice_id),
      invoice_number: r.invoice_number == null ? null : str(r.invoice_number),
      invoice_date: r.invoice_date == null ? null : str(r.invoice_date),
      invoice_month: r.invoice_month == null ? null : str(r.invoice_month),
      timing: adaptTiming(r.timing),
      amount: num(r.amount),
    })),
  }
}

// Arus Kas Metode Langsung (Fase 9 T9.3).
function adaptCashFlowDirect(raw: Raw): CashFlowDirectReport {
  const summary = asRecord(raw.summary)
  const notes = asRecord(raw.notes)
  const sections: CashFlowDirectSection[] = asArray(raw.sections).map((s) => ({
    key: str(s.key),
    label: str(s.label),
    subtotal_net: num(s.subtotal_net),
    lines: asArray(s.lines).map((l): CashFlowDirectLine => ({
      account_id: l.account_id == null ? null : num(l.account_id),
      account_code: l.account_code == null ? null : str(l.account_code),
      account_name: str(l.account_name),
      cash_in: num(l.cash_in),
      cash_out: num(l.cash_out),
      net: num(l.net),
    })),
  }))
  return {
    summary: {
      opening_cash_balance: num(summary.opening_cash_balance),
      cash_in: num(summary.cash_in),
      cash_out: num(summary.cash_out),
      net_cash_flow: num(summary.net_cash_flow),
      ending_cash_balance: num(summary.ending_cash_balance),
    },
    sections,
    no_cash_accounts: Boolean(notes.no_cash_accounts),
  }
}

// Multi-Periode (Fase 10): sections dengan values[] per kolom periode.
function adaptMultiPeriodShared(raw: Raw): { periods: BalanceSheetMultiPeriodReport['periods']; sections: MultiPeriodSection[] } {
  const periods = asArray(raw.periods).map((p) => ({
    label: str(p.label),
    start_date: str(p.start_date),
    end_date: str(p.end_date),
  }))
  const sections: MultiPeriodSection[] = asArray(raw.sections).map((s) => ({
    key: str(s.key),
    label: str(s.label),
    totals: asArray(s.totals).map((v) => num(v)),
    rows: asArray(s.rows).map((r): MultiPeriodRow => ({
      account_id: r.account_id == null ? null : num(r.account_id),
      account_code: r.account_code == null ? null : str(r.account_code),
      account_name: str(r.account_name),
      account_type: r.account_type == null ? null : str(r.account_type),
      values: asArray(r.values).map((v) => num(v)),
    })),
  }))
  return { periods, sections }
}

function adaptProfitLossMultiPeriod(raw: Raw): ProfitLossMultiPeriodReport {
  const { periods, sections } = adaptMultiPeriodShared(raw)
  return {
    periods,
    sections,
    summary_totals: asArray(raw.summary_totals).map((t) => ({
      total_revenue: num(t.total_revenue),
      total_expense: num(t.total_expense),
      net_profit_or_loss: num(t.net_profit_or_loss),
    })),
  }
}

function adaptBalanceSheetMultiPeriod(raw: Raw): BalanceSheetMultiPeriodReport {
  const { periods, sections } = adaptMultiPeriodShared(raw)
  return {
    periods,
    sections,
    summary_totals: asArray(raw.summary_totals).map((t) => ({
      total_assets: num(t.total_assets),
      total_liabilities: num(t.total_liabilities),
      total_equity: num(t.total_equity),
      total_liabilities_and_equity: num(t.total_liabilities_and_equity),
      current_year_profit_or_loss: num(t.current_year_profit_or_loss),
      is_balanced: Boolean(t.is_balanced),
    })),
  }
}

// Serialisasi periods[] (array of objek) ke bracket-notation karena axios default
// tidak men-serialize nested array-of-object. Dimensi opsional ikut diserialkan.
function buildMultiPeriodQuery(params: { periods: MultiPeriodInput[]; department_id?: number; project_id?: number }): string {
  const usp = new URLSearchParams()
  params.periods.forEach((p, i) => {
    usp.append(`periods[${i}][start_date]`, p.start_date)
    usp.append(`periods[${i}][end_date]`, p.end_date)
    if (p.label != null) usp.append(`periods[${i}][label]`, p.label)
  })
  if (params.department_id != null) usp.append('department_id', String(params.department_id))
  if (params.project_id != null) usp.append('project_id', String(params.project_id))
  return usp.toString()
}

function vatSums(value: unknown): VatSums {
  const record = asRecord(value)
  return { dpp: num(record.dpp), ppn: num(record.ppn), total: num(record.total) }
}

// PPN Keluaran (Fase 11 T11.1).
function adaptOutputVat(raw: Raw): OutputVatReport {
  const totals = asRecord(raw.totals)
  const rows: OutputVatRow[] = asArray(raw.rows).map((r) => ({
    type: r.type === 'return' ? 'return' : 'invoice',
    id: num(r.id),
    invoice_number: str(r.invoice_number),
    source_invoice_number: r.source_invoice_number == null ? null : str(r.source_invoice_number),
    invoice_date: str(r.invoice_date),
    customer_name: r.customer_name == null ? null : str(r.customer_name),
    dpp: num(r.dpp),
    ppn: num(r.ppn),
    total: num(r.total),
  }))
  return {
    rows,
    totals: {
      ...vatSums(totals),
      invoice_count: num(totals.invoice_count),
      return_count: num(totals.return_count),
      invoices: vatSums(totals.invoices),
      returns: vatSums(totals.returns),
    },
  }
}

// Selisih PPN dan PPh.
function adaptIncomeVatDifference(raw: Raw): IncomeVatDifferenceReport {
  return {
    is_taxable_company: Boolean(raw.is_taxable_company),
    revenue: num(raw.revenue),
    vat_base: num(raw.vat_base),
    difference: num(raw.difference),
    lines: asArray(raw.lines).map((l) => ({
      key: str(l.key),
      label: str(l.label),
      amount: num(l.amount),
      needs_check: Boolean(l.needs_check),
      explanation: str(l.explanation),
      document_count: num(l.document_count),
    })),
    unexplained: num(raw.unexplained),
    notes: asArray(raw.notes).map((n) => ({ key: str(n.key), label: str(n.label), amount: num(n.amount), explanation: str(n.explanation) })),
  }
}

function adaptIncomeVatDifferenceDocuments(raw: Raw): IncomeVatDifferenceDocuments {
  return {
    rows: asArray(raw.rows).map((r) => ({
      type: r.type === 'invoice' ? 'invoice' : 'journal',
      id: num(r.id),
      number: str(r.number),
      date: str(r.date),
      description: r.description == null ? null : str(r.description),
      untaxed_reason: r.untaxed_reason == null ? null : str(r.untaxed_reason),
      amount: num(r.amount),
    })),
    total: num(raw.total),
  }
}

// PPN Masukan (Fase 11 T11.2).
function adaptInputVat(raw: Raw): InputVatReport {
  const totals = asRecord(raw.totals)
  const rows: InputVatRow[] = asArray(raw.rows).map((r) => ({
    type: r.type === 'return' ? 'return' : 'bill',
    id: num(r.id),
    bill_number: str(r.bill_number),
    source_bill_number: r.source_bill_number == null ? null : str(r.source_bill_number),
    bill_date: str(r.bill_date),
    vendor_invoice_number: r.vendor_invoice_number == null ? null : str(r.vendor_invoice_number),
    vendor_name: r.vendor_name == null ? null : str(r.vendor_name),
    dpp: num(r.dpp),
    ppn: num(r.ppn),
    total: num(r.total),
  }))
  return {
    rows,
    totals: {
      ...vatSums(totals),
      bill_count: num(totals.bill_count),
      return_count: num(totals.return_count),
      bills: vatSums(totals.bills),
      returns: vatSums(totals.returns),
    },
  }
}

function adaptResponse<T>(res: ApiResponse<unknown>, adapt: (raw: Raw) => T): ApiResponse<T> {
  return { ...res, data: adapt(asRecord(res.data)) }
}

// E-Faktur DJP export (Fase 12): backend men-stream file CSV siap-unduh (bukan
// JSON adapter). Ambil sebagai blob lalu picu unduhan di browser. Nama file
// diambil dari header Content-Disposition, dengan fallback bila absen.
async function downloadEfaktur(kind: 'sales' | 'purchase', params: ReportParams): Promise<void> {
  const { token, activeCompanyId } = useAuthStore.getState()
  const response = await axios.get<Blob>(`${import.meta.env.VITE_API_BASE_URL}/api/reports/tax/efaktur/${kind}`, {
    params,
    responseType: 'blob',
    headers: {
      Accept: 'text/csv',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(activeCompanyId ? { 'X-Company-ID': String(activeCompanyId) } : {}),
    },
  })

  const disposition = String(response.headers['content-disposition'] ?? '')
  const match = disposition.match(/filename="?([^"]+)"?/)
  const fallback = kind === 'sales' ? 'efaktur-keluaran.csv' : 'efaktur-masukan.csv'
  const filename = match?.[1] ?? fallback

  const url = URL.createObjectURL(response.data)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

async function getRawApiResponse<T>(path: string, params: ReportParams): Promise<ApiResponse<T>> {
  const { token, activeCompanyId } = useAuthStore.getState()
  const response = await axios.get<ApiResponse<T>>(`${import.meta.env.VITE_API_BASE_URL}/api${path}`, {
    params,
    headers: {
      Accept: 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(activeCompanyId ? { 'X-Company-ID': String(activeCompanyId) } : {}),
    },
  })

  return response.data
}

export const reportsApi = {
  generalLedger: (params: ReportParams) =>
    http
      .get<unknown, ApiResponse<unknown>>('/reports/general-ledger', { params })
      .then((res) => adaptResponse(res, adaptGeneralLedger)),

  // Buku Besar - Rincian (Fase 7 T7.1): endpoint sama dengan mode=detail.
  generalLedgerDetail: (params: ReportParams) =>
    http
      .get<unknown, ApiResponse<unknown>>('/reports/general-ledger', { params: { ...params, mode: 'detail' } })
      .then((res) => adaptResponse(res, adaptGeneralLedgerDetail)),

  // Laporan Jurnal (Fase 7 T7.2/T7.3): daftar jurnal + filter sumber.
  journalList: (params: ReportParams) =>
    http
      .get<unknown, ApiResponse<unknown>>('/reports/journals', { params })
      .then((res) => adaptResponse(res, adaptJournalList)),

  // Umur Persediaan (Fase 8 T8.1).
  inventoryAging: (params: ReportParams) =>
    http
      .get<unknown, ApiResponse<unknown>>('/inventory/reports/aging', { params })
      .then((res) => adaptResponse(res, adaptInventoryAging)),

  // Kertas Kerja Opname (Fase 8 T8.3).
  opnameWorksheet: (params: ReportParams & { opname_id?: number }) =>
    http
      .get<unknown, ApiResponse<unknown>>('/inventory/reports/opname-worksheet', { params })
      .then((res) => adaptResponse(res, adaptOpnameWorksheet)),

  trialBalance: (params: ReportParams) =>
    http
      .get<unknown, ApiResponse<unknown>>('/reports/trial-balance', { params })
      .then((res) => adaptResponse(res, adaptTrialBalance)),

  profitLoss: (params: ReportParams) =>
    http
      .get<unknown, ApiResponse<unknown>>('/reports/profit-loss', { params })
      .then((res) => adaptResponse(res, adaptProfitLoss)),

  balanceSheet: (params: ReportParams) =>
    http
      .get<unknown, ApiResponse<unknown>>('/reports/balance-sheet', { params })
      .then((res) => adaptResponse(res, adaptBalanceSheet)),

  cashFlow: (params: ReportParams) =>
    http
      .get<unknown, ApiResponse<unknown>>('/reports/cash-flow', { params })
      .then((res) => adaptResponse(res, adaptCashFlow)),

  // Arus kas per departemen dan uang masuk menurut periode faktur.
  cashFlowDepartment: (params: ReportParams) =>
    http
      .get<unknown, ApiResponse<unknown>>('/reports/cash-flow-department', { params })
      .then((res) => adaptResponse(res, adaptCashFlowDepartment)),
  invoiceSettlement: (type: 'sales' | 'purchase', params: ReportParams) =>
    http
      .get<unknown, ApiResponse<unknown>>(type === 'sales' ? '/sales/ar/settlement-summary' : '/purchase/ap/settlement-summary', { params: { start_date: params.start_date, end_date: params.end_date } })
      .then((res) => adaptResponse(res, adaptInvoiceSettlement)),
  cashBasisIncome: (params: ReportParams) =>
    http
      .get<unknown, ApiResponse<unknown>>('/reports/cash-basis-income', { params: { start_date: params.start_date, end_date: params.end_date } })
      .then((res) => adaptResponse(res, adaptCashBasisIncome)),
  accrualCashBridge: (params: ReportParams) =>
    http
      .get<unknown, ApiResponse<unknown>>('/reports/accrual-cash-bridge', { params: { start_date: params.start_date, end_date: params.end_date } })
      .then((res) => adaptResponse(res, adaptAccrualCashBridge)),
  cashByInvoicePeriod: (type: InvoicePeriodType, params: ReportParams) =>
    http
      .get<unknown, ApiResponse<unknown>>('/reports/cash-flow-invoice-period', { params: { type, start_date: params.start_date, end_date: params.end_date } })
      .then((res) => adaptResponse(res, adaptCashByInvoicePeriod)),

  // Arus Kas Metode Langsung (Fase 9 T9.3).
  cashFlowDirect: (params: ReportParams) =>
    http
      .get<unknown, ApiResponse<unknown>>('/reports/cash-flow-direct', { params })
      .then((res) => adaptResponse(res, adaptCashFlowDirect)),

  // Laba Ditahan (Fase 9 T9.1).
  retainedEarnings: (params: ReportParams) =>
    http
      .get<unknown, ApiResponse<unknown>>('/reports/retained-earnings', { params })
      .then((res) => adaptResponse(res, adaptRetainedEarnings)),

  // Perubahan Ekuitas (Fase 9 T9.2).
  equityChanges: (params: ReportParams) =>
    http
      .get<unknown, ApiResponse<unknown>>('/reports/equity-changes', { params })
      .then((res) => adaptResponse(res, adaptEquityChanges)),

  // Laba Rugi Multi-Periode (Fase 10 T10.3).
  profitLossMultiPeriod: (params: { periods: MultiPeriodInput[]; department_id?: number; project_id?: number }) =>
    http
      .get<unknown, ApiResponse<unknown>>('/reports/profit-loss/multi-period?' + buildMultiPeriodQuery(params))
      .then((res) => adaptResponse(res, adaptProfitLossMultiPeriod)),

  // Neraca Multi-Periode (Fase 10 T10.2).
  balanceSheetMultiPeriod: (params: { periods: MultiPeriodInput[]; department_id?: number; project_id?: number }) =>
    http
      .get<unknown, ApiResponse<unknown>>('/reports/balance-sheet/multi-period?' + buildMultiPeriodQuery(params))
      .then((res) => adaptResponse(res, adaptBalanceSheetMultiPeriod)),

  // PPN Keluaran (Fase 11 T11.1).
  outputVat: (params: ReportParams) =>
    http
      .get<unknown, ApiResponse<unknown>>('/reports/tax/output-vat', { params })
      .then((res) => adaptResponse(res, adaptOutputVat)),

  // Selisih PPN dan PPh.
  incomeVatDifference: (params: ReportParams) =>
    http
      .get<unknown, ApiResponse<unknown>>('/reports/tax/income-vat-difference', { params: { start_date: params.start_date, end_date: params.end_date } })
      .then((res) => adaptResponse(res, adaptIncomeVatDifference)),
  incomeVatDifferenceDocuments: (line: string, params: ReportParams) =>
    http
      .get<unknown, ApiResponse<unknown>>('/reports/tax/income-vat-difference/documents', { params: { line, start_date: params.start_date, end_date: params.end_date } })
      .then((res) => adaptResponse(res, adaptIncomeVatDifferenceDocuments)),

  // PPN Masukan (Fase 11 T11.2).
  inputVat: (params: ReportParams) =>
    http
      .get<unknown, ApiResponse<unknown>>('/reports/tax/input-vat', { params })
      .then((res) => adaptResponse(res, adaptInputVat)),

  // Ekspor E-Faktur DJP CSV (Fase 12) — unduhan blob, bukan adapter tabel.
  downloadEfakturSales: (params: ReportParams) => downloadEfaktur('sales', params),
  downloadEfakturPurchase: (params: ReportParams) => downloadEfaktur('purchase', params),

  financialSummary: (params: ReportParams) =>
    http
      .get<unknown, ApiResponse<unknown>>('/reports/financial-summary', { params })
      .then((res) => adaptResponse(res, adaptFinancialSummary)),

  arAging: (params: ReportParams) =>
    http
      .get<unknown, ApiResponse<unknown>>('/sales/ar/aging', { params })
      .then((res) => adaptResponse(res, adaptArAging)),

  apAging: (params: ReportParams) =>
    http.get<unknown, ApiResponse<unknown>>('/purchase/ap/aging', { params }).then((response) => adaptApiResponse(response, adaptApAgingResponse)),

  reconciliationAr: (params: ReportParams) =>
    getRawApiResponse('/reports/reconciliation/ar', params).then((response) => adaptResponse(response, (raw) => adaptReconciliationReport(asRecord(raw), 'ar'))),

  reconciliationAp: (params: ReportParams) =>
    getRawApiResponse('/reports/reconciliation/ap', params).then((response) => adaptResponse(response, (raw) => adaptReconciliationReport(asRecord(raw), 'ap'))),

  reconciliationInventory: (params: ReportParams) =>
    getRawApiResponse('/reports/reconciliation/inventory', params).then((response) => adaptResponse(response, (raw) => adaptReconciliationReport(asRecord(raw), 'inventory'))),

  stockBalances: (params: ReportParams) =>
    http
      .get<unknown, ApiResponse<unknown>>('/inventory/reports/stock-balances', { params })
      .then((res) => adaptResponse(res, adaptStockBalances)),

  stockMovements: (params: ReportParams) =>
    http
      .get<unknown, ApiResponse<unknown>>('/inventory/reports/stock-movements', { params })
      .then((res) => adaptResponse(res, adaptStockMovements)),

  stockCard: (params: ReportParams & { product_id?: number; warehouse_id?: number }) =>
    http.get<unknown, ApiResponse<StockCardReport>>('/inventory/reports/stock-card', { params }),

  valuation: (params: ReportParams) =>
    http
      .get<unknown, ApiResponse<unknown>>('/inventory/reports/valuation', { params })
      .then((res) => adaptResponse(res, adaptValuation)),

  lowStock: (params: ReportParams) =>
    http
      .get<unknown, ApiResponse<unknown>>('/inventory/reports/low-stock', { params })
      .then((res) => adaptResponse(res, adaptAlertRows)),

  negativeStock: (params: ReportParams) =>
    http
      .get<unknown, ApiResponse<unknown>>('/inventory/reports/negative-stock', { params })
      .then((res) => adaptResponse(res, adaptAlertRows)),

  reconciliationGrni: (params: ReportParams) =>
    getRawApiResponse('/reports/reconciliation/grni', params)
      .then((res) => adaptResponse(res, adaptGrni)),

  reconciliationCustomerDeposits: (params: ReportParams) =>
    getRawApiResponse('/reports/reconciliation/customer-deposits', params)
      .then((res) => adaptResponse(res, (raw) => adaptDeposits(raw, 'customer'))),

  reconciliationVendorDeposits: (params: ReportParams) =>
    getRawApiResponse('/reports/reconciliation/vendor-deposits', params)
      .then((res) => adaptResponse(res, (raw) => adaptDeposits(raw, 'vendor'))),

  accountLedger: (accountId: number, params: ReportParams) =>
    getRawApiResponse(`/reports/account-ledger/${accountId}`, params)
      .then((res) => adaptResponse(res, adaptAccountLedger)),

  cashBankAccounts: () =>
    http.get<unknown, ApiResponse<{ accounts: CashBankAccount[] }>>('/cash-bank/accounts'),

  cashBankStatement: (params: { cash_bank_account_id: number; start_date?: string; end_date?: string }) =>
    http
      .get<unknown, ApiResponse<unknown>>('/cash-bank/reports/account-statement', { params })
      .then((res) => adaptResponse(res, adaptAccountStatement)),

  faRegister: (params: { as_of_period: string }) =>
    http
      .get<unknown, ApiResponse<unknown[]>>('/fixed-assets/reports/register', { params })
      .then((res): ApiResponse<FaRegisterReport> => ({
        ...res,
        data: Array.isArray(res.data) ? res.data.map((r) => {
          const row = asRecord(r as unknown)
          return {
            asset_number: str(row.asset_number),
            asset_name: str(row.asset_name),
            category: row.category == null ? null : str(row.category),
            asset_class: row.asset_class == null ? null : str(row.asset_class),
            acquisition_date: row.acquisition_date == null ? null : str(row.acquisition_date),
            service_start_date: row.service_start_date == null ? null : str(row.service_start_date),
            useful_life_years: row.useful_life_years == null ? null : num(row.useful_life_years),
            acquisition_cost: num(row.acquisition_cost),
            depreciation_period_total: num(row.depreciation_period_total),
            depreciation_current_year: num(row.depreciation_current_year),
            accumulated_depreciation_until_period: num(row.accumulated_depreciation_until_period),
            net_book_value_as_of_period: num(row.net_book_value_as_of_period),
            quantity: num(row.quantity),
            remaining_quantity: num(row.remaining_quantity),
            status: str(row.status),
            department: row.department == null ? null : str(row.department),
            project: row.project == null ? null : str(row.project),
            period_cutoff: str(row.period_cutoff),
          }
        }) : [],
      })),

  faDepreciation: (params: { period_from?: string; period_to: string; mode?: 'detail' | 'yearly_summary' }) =>
    http
      .get<unknown, ApiResponse<unknown[]>>('/fixed-assets/reports/depreciation', { params })
      .then((res): ApiResponse<FaDepreciationReport> => {
        const mode = params.mode ?? 'detail'
        const rows = Array.isArray(res.data) ? res.data.map(asRecord) : []
        if (mode === 'yearly_summary') {
          return {
            ...res,
            data: {
              mode: 'yearly_summary',
              lines: rows.map((r) => ({
                year: str(r.year),
                asset_number: r.asset_number == null ? null : str(r.asset_number),
                asset_name: r.asset_name == null ? null : str(r.asset_name),
                depreciation_year_total: num(r.depreciation_year_total),
                accumulated_depreciation_end_of_year: num(r.accumulated_depreciation_end_of_year),
                net_book_value_end_of_year: num(r.net_book_value_end_of_year),
              })),
            },
          }
        }
        return {
          ...res,
          data: {
            mode: 'detail',
            lines: rows.map((r) => ({
              period: str(r.period),
              asset_number: r.asset_number == null ? null : str(r.asset_number),
              asset_name: r.asset_name == null ? null : str(r.asset_name),
              category: r.category == null ? null : str(r.category),
              depreciation_amount: num(r.depreciation_amount),
              accumulated_depreciation_after: num(r.accumulated_depreciation_after),
              net_book_value_after: num(r.net_book_value_after),
              journal_entry_id: r.journal_entry_id == null ? null : num(r.journal_entry_id),
              status: str(r.status),
            })),
          },
        }
      }),

  faDisposals: (params: { disposal_date_from?: string; disposal_date_to?: string }) =>
    http
      .get<unknown, ApiResponse<unknown[]>>('/fixed-assets/reports/disposals', { params })
      .then((res): ApiResponse<FaDisposalsReport> => ({
        ...res,
        data: Array.isArray(res.data) ? res.data.map((r) => {
          const row = asRecord(r as unknown)
          const asset = row.asset == null ? null : asRecord(row.asset)
          return {
            id: num(row.id),
            disposal_date: str(row.disposal_date),
            disposal_type: str(row.disposal_type),
            disposal_reason: row.disposal_reason == null ? null : str(row.disposal_reason),
            sale_price: row.sale_price == null ? null : num(row.sale_price),
            book_value_at_disposal: row.book_value_at_disposal == null ? null : num(row.book_value_at_disposal),
            gain_loss: row.gain_loss == null ? null : num(row.gain_loss),
            status: str(row.status),
            asset: asset == null ? null : {
              asset_number: str(asset.asset_number),
              name: str(asset.name),
              acquisition_cost: asset.acquisition_cost == null ? null : num(asset.acquisition_cost),
            },
          }
        }) : [],
      })),

  faReconciliation: (params: { as_of_period: string }) =>
    http
      .get<unknown, ApiResponse<unknown>>('/fixed-assets/reports/reconciliation', { params })
      .then((res): ApiResponse<FaReconciliationReport> => {
        const raw = asRecord(res.data)
        return {
          ...res,
          data: {
            period: str(raw.period),
            asset_register_cost_total: num(raw.asset_register_cost_total),
            asset_register_accumulated_depreciation: num(raw.asset_register_accumulated_depreciation),
            asset_register_net_book_value: num(raw.asset_register_net_book_value),
            gl_fixed_asset_cost_balance: num(raw.gl_fixed_asset_cost_balance),
            gl_accumulated_depreciation_balance: num(raw.gl_accumulated_depreciation_balance),
            gl_net_book_value: num(raw.gl_net_book_value),
            difference_cost: num(raw.difference_cost),
            difference_accumulated_depreciation: num(raw.difference_accumulated_depreciation),
          },
        }
      }),

  arOutstanding: (params: { customer_id?: number; as_of_date?: string }) =>
    http
      .get<unknown, ApiResponse<unknown>>('/sales/ar/open-invoices', { params })
      .then((res): ApiResponse<ArOutstandingReport> => {
        const rows: ArOutstandingRow[] = asArray(res.data).map((r) => ({
          invoice_id: num(r.invoice_id),
          invoice_number: str(r.invoice_number),
          invoice_date: r.invoice_date == null ? null : str(r.invoice_date),
          due_date: r.due_date == null ? null : str(r.due_date),
          customer_id: num(r.customer_id),
          customer_name: str(r.customer_name),
          grand_total: num(r.grand_total),
          paid_amount: num(r.paid_amount),
          returned_amount: num(r.returned_amount),
          balance_due: num(r.balance_due),
          status: str(r.status),
        }))
        const totals = rows.reduce(
          (acc, r) => ({ grand_total: acc.grand_total + r.grand_total, paid_amount: acc.paid_amount + r.paid_amount, balance_due: acc.balance_due + r.balance_due }),
          { grand_total: 0, paid_amount: 0, balance_due: 0 },
        )
        return { ...res, data: { rows, totals } }
      }),

  apOutstanding: (params: { vendor_id?: number; as_of_date?: string }) =>
    http
      .get<unknown, ApiResponse<unknown>>('/purchase/ap/open-bills', { params })
      .then((res): ApiResponse<ApOutstandingReport> => {
        const rows: ApOutstandingRow[] = asArray(res.data).map((r) => ({
          bill_id: num(r.bill_id),
          bill_number: str(r.bill_number),
          bill_date: r.bill_date == null ? null : str(r.bill_date),
          due_date: r.due_date == null ? null : str(r.due_date),
          vendor_id: num(r.vendor_id),
          vendor_name: str(r.vendor_name),
          grand_total: num(r.grand_total),
          paid_amount: num(r.paid_amount),
          returned_amount: num(r.returned_amount),
          balance_due: num(r.balance_due),
          status: str(r.status),
        }))
        const totals = rows.reduce(
          (acc, r) => ({ grand_total: acc.grand_total + r.grand_total, paid_amount: acc.paid_amount + r.paid_amount, balance_due: acc.balance_due + r.balance_due }),
          { grand_total: 0, paid_amount: 0, balance_due: 0 },
        )
        return { ...res, data: { rows, totals } }
      }),

  arCustomerSummary: (params: { as_of_date?: string }) =>
    http
      .get<unknown, ApiResponse<unknown>>('/sales/ar/customer-summary', { params })
      .then((res): ApiResponse<ArCustomerSummaryReport> => {
        const rows: ArCustomerSummaryRow[] = asArray(res.data).map((r) => ({
          customer_id: num(r.customer_id),
          customer_name: str(r.customer_name),
          debit: num(r.debit),
          credit: num(r.credit),
          balance: num(r.balance),
          unapplied_deposit_total: num(r.unapplied_deposit_total),
          net_customer_exposure: num(r.net_customer_exposure),
        }))
        const totals = rows.reduce(
          (acc, r) => ({ balance: acc.balance + r.balance, net_customer_exposure: acc.net_customer_exposure + r.net_customer_exposure }),
          { balance: 0, net_customer_exposure: 0 },
        )
        return { ...res, data: { rows, totals } }
      }),

  salesSummary: (params: ReportParams) =>
    http
      .get<unknown, ApiResponse<unknown>>('/reports/sales/summary', { params })
      .then((res): ApiResponse<SalesSummaryReport> => {
        const raw = asRecord(res.data)
        const rows: SalesSummaryRow[] = asArray(raw.rows).map((r) => ({
          period: str(r.period),
          invoice_count: num(r.invoice_count),
          subtotal: num(r.subtotal),
          tax: num(r.tax),
          total: num(r.total),
        }))
        const t = asRecord(raw.totals)
        return {
          ...res,
          data: {
            rows,
            totals: { invoice_count: num(t.invoice_count), subtotal: num(t.subtotal), tax: num(t.tax), total: num(t.total) },
          },
        }
      }),

  salesByCustomer: (params: ReportParams) =>
    http
      .get<unknown, ApiResponse<unknown>>('/reports/sales/by-customer', { params })
      .then((res): ApiResponse<SalesByCustomerReport> => {
        const raw = asRecord(res.data)
        const rows: SalesByCustomerRow[] = asArray(raw.rows).map((r) => ({
          customer_id: num(r.customer_id),
          customer_name: str(r.customer_name),
          invoice_count: num(r.invoice_count),
          subtotal: num(r.subtotal),
          tax: num(r.tax),
          total: num(r.total),
        }))
        const t = asRecord(raw.totals)
        return {
          ...res,
          data: {
            rows,
            totals: { invoice_count: num(t.invoice_count), subtotal: num(t.subtotal), tax: num(t.tax), total: num(t.total) },
          },
        }
      }),

  productHistory: (params: ReportParams) =>
    http
      .get<unknown, ApiResponse<unknown>>('/reports/product-history', { params })
      .then((res): ApiResponse<ProductHistoryReport> => {
        const raw = asRecord(res.data)
        const rows: ProductHistoryRow[] = asArray(raw.rows).map((r) => ({
          date: str(r.date),
          document_type: str(r.document_type) as ProductHistoryDocumentType,
          document_id: num(r.document_id),
          document_number: str(r.document_number),
          direction: r.direction === 'in' ? 'in' : 'out',
          contact_name: typeof r.contact_name === 'string' ? r.contact_name : null,
          description: typeof r.description === 'string' ? r.description : null,
          quantity: num(r.quantity),
          unit_price: num(r.unit_price),
          line_total: num(r.line_total),
          department_name: typeof r.department_name === 'string' ? r.department_name : null,
          project_name: typeof r.project_name === 'string' ? r.project_name : null,
        }))
        const rawProduct = asRecord(raw.product)
        const product = rawProduct.id === undefined
          ? null
          : {
              id: num(rawProduct.id),
              product_code: str(rawProduct.product_code),
              product_name: str(rawProduct.product_name),
            }
        const t = asRecord(raw.totals)
        return {
          ...res,
          data: {
            product,
            rows,
            totals: {
              purchased_qty: num(t.purchased_qty),
              purchased_value: num(t.purchased_value),
              sold_qty: num(t.sold_qty),
              sold_value: num(t.sold_value),
              adjusted_qty: num(t.adjusted_qty),
              avg_buy_price: num(t.avg_buy_price),
              avg_sell_price: num(t.avg_sell_price),
            },
          },
        }
      }),

  salesByProduct: (params: ReportParams) =>
    http
      .get<unknown, ApiResponse<unknown>>('/reports/sales/by-product', { params })
      .then((res): ApiResponse<SalesByProductReport> => {
        const raw = asRecord(res.data)
        const rows: SalesByProductRow[] = asArray(raw.rows).map((r) => ({
          product_id: num(r.product_id),
          product_code: str(r.product_code),
          product_name: str(r.product_name),
          qty: num(r.qty),
          subtotal: num(r.subtotal),
          total: num(r.total),
        }))
        const t = asRecord(raw.totals)
        return {
          ...res,
          data: {
            rows,
            totals: { qty: num(t.qty), subtotal: num(t.subtotal), total: num(t.total) },
          },
        }
      }),

  purchaseSummary: (params: ReportParams) =>
    http
      .get<unknown, ApiResponse<unknown>>('/reports/purchase/summary', { params })
      .then((res): ApiResponse<PurchaseSummaryReport> => {
        const raw = asRecord(res.data)
        const rows: PurchaseSummaryRow[] = asArray(raw.rows).map((r) => ({
          period: str(r.period),
          bill_count: num(r.bill_count),
          subtotal: num(r.subtotal),
          tax: num(r.tax),
          total: num(r.total),
        }))
        const t = asRecord(raw.totals)
        return {
          ...res,
          data: {
            rows,
            totals: { bill_count: num(t.bill_count), subtotal: num(t.subtotal), tax: num(t.tax), total: num(t.total) },
          },
        }
      }),

  purchaseByVendor: (params: ReportParams) =>
    http
      .get<unknown, ApiResponse<unknown>>('/reports/purchase/by-vendor', { params })
      .then((res): ApiResponse<PurchaseByVendorReport> => {
        const raw = asRecord(res.data)
        const rows: PurchaseByVendorRow[] = asArray(raw.rows).map((r) => ({
          vendor_id: num(r.vendor_id),
          vendor_name: str(r.vendor_name),
          bill_count: num(r.bill_count),
          subtotal: num(r.subtotal),
          tax: num(r.tax),
          total: num(r.total),
        }))
        const t = asRecord(raw.totals)
        return {
          ...res,
          data: {
            rows,
            totals: { bill_count: num(t.bill_count), subtotal: num(t.subtotal), tax: num(t.tax), total: num(t.total) },
          },
        }
      }),

  purchaseByProduct: (params: ReportParams) =>
    http
      .get<unknown, ApiResponse<unknown>>('/reports/purchase/by-product', { params })
      .then((res): ApiResponse<PurchaseByProductReport> => {
        const raw = asRecord(res.data)
        const rows: PurchaseByProductRow[] = asArray(raw.rows).map((r) => ({
          product_id: num(r.product_id),
          product_code: str(r.product_code),
          product_name: str(r.product_name),
          qty: num(r.qty),
          subtotal: num(r.subtotal),
          total: num(r.total),
        }))
        const t = asRecord(raw.totals)
        return {
          ...res,
          data: {
            rows,
            totals: { qty: num(t.qty), subtotal: num(t.subtotal), total: num(t.total) },
          },
        }
      }),

  apVendorSummary: (params: { as_of_date?: string }) =>
    http
      .get<unknown, ApiResponse<unknown>>('/purchase/ap/vendor-summary', { params })
      .then((res): ApiResponse<ApVendorSummaryReport> => {
        const rows: ApVendorSummaryRow[] = asArray(res.data).map((r) => ({
          vendor_id: num(r.vendor_id),
          vendor_name: str(r.vendor_name),
          debit: num(r.debit),
          credit: num(r.credit),
          balance: num(r.balance),
          unapplied_deposit_total: num(r.unapplied_deposit_total),
          net_vendor_exposure: num(r.net_vendor_exposure),
        }))
        const totals = rows.reduce(
          (acc, r) => ({ balance: acc.balance + r.balance, net_vendor_exposure: acc.net_vendor_exposure + r.net_vendor_exposure }),
          { balance: 0, net_vendor_exposure: 0 },
        )
        return { ...res, data: { rows, totals } }
      }),
}
