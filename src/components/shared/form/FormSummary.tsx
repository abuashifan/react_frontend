import { formatCurrency } from '@/lib/utils'

interface FormSummaryProps {
  subtotal: number
  taxAmount?: number
  /** Pajak yang sudah ada di dalam subtotal; hanya ditampilkan, tidak menambah total. */
  includedTaxAmount?: number
  /** Harga di dokumen sudah termasuk PPN: rincian memperlihatkan harga sebelum PPN. */
  isTaxIncluded?: boolean
  discountAmount?: number
  dppAmount?: number
  grandTotal: number
  paidAmount?: number
  settlementDiscountAmount?: number
  /** PPh yang dipotong pelanggan saat membayar. */
  withheldAmount?: number
  balanceDue?: number
  currency?: string
}

function SummaryRow({
  label,
  value,
  currency,
  valueClassName,
}: {
  label: string
  value: number
  currency: string
  valueClassName?: string
}) {
  return (
    <div className="flex items-center justify-between gap-6 py-[3px] text-[13px]">
      <span className="text-[#64748b]">{label}</span>
      <span className={`text-right tabular-nums text-[#24323a] ${valueClassName ?? ''}`}>
        {formatCurrency(value, currency)}
      </span>
    </div>
  )
}

/** Right-aligned transaction totals summary. */
export function FormSummary({
  subtotal,
  taxAmount = 0,
  includedTaxAmount = 0,
  isTaxIncluded = false,
  discountAmount = 0,
  dppAmount,
  grandTotal,
  paidAmount,
  settlementDiscountAmount = 0,
  withheldAmount = 0,
  balanceDue,
  currency = 'IDR',
}: FormSummaryProps) {
  const hasDiscount = discountAmount > 0
  const hasTax = taxAmount > 0
  const hasPayment = paidAmount !== undefined
  const dpp = dppAmount ?? subtotal - discountAmount
  const priceBeforeTax = subtotal - discountAmount - includedTaxAmount
  const showPriceBeforeTax = isTaxIncluded && includedTaxAmount > 0
  // Berbeda hanya bila ada LPG 3 kg atau barang tanpa PPN di dokumen yang sama.
  const showDpp = (hasTax || includedTaxAmount > 0) && !(showPriceBeforeTax && Math.abs(dpp - priceBeforeTax) < 0.005)

  return (
    <div className="flex justify-end pt-3">
      <div className="w-full min-w-[280px] max-w-[360px]">
        <SummaryRow label="Subtotal" value={subtotal} currency={currency} />
        {hasDiscount && (
          <SummaryRow
            label="Diskon"
            value={-discountAmount}
            currency={currency}
            valueClassName="text-[#991B1B]"
          />
        )}
        {showPriceBeforeTax && <SummaryRow label="Harga sebelum PPN" value={priceBeforeTax} currency={currency} />}
        {showDpp && <SummaryRow label="DPP" value={dpp} currency={currency} />}
        {hasTax && <SummaryRow label="Pajak" value={taxAmount} currency={currency} />}
        {includedTaxAmount > 0 && <SummaryRow label="PPN di dalam harga" value={includedTaxAmount} currency={currency} />}

        <div className="mt-1 border-t border-[#d9e2e5] pt-2">
          <div className="flex items-center justify-between gap-6 text-[15px] font-bold text-[#24323a]">
            <span>Grand Total</span>
            <span className="text-right tabular-nums">{formatCurrency(grandTotal, currency)}</span>
          </div>
        </div>

        {hasPayment && (
          <div className="mt-2 border-t border-[#f1f5f9] pt-2">
            <SummaryRow
              label="Dibayar"
              value={paidAmount}
              currency={currency}
              valueClassName="text-[#065F46]"
            />
            {settlementDiscountAmount > 0 && (
              <SummaryRow label="Potongan pelunasan" value={settlementDiscountAmount} currency={currency} />
            )}
            {withheldAmount > 0 && (
              <SummaryRow label="PPh dipotong pelanggan" value={withheldAmount} currency={currency} />
            )}
            {balanceDue !== undefined && (
              <SummaryRow
                label="Sisa"
                value={balanceDue}
                currency={currency}
                valueClassName={balanceDue > 0 ? 'text-[#991B1B] font-medium' : 'text-[#065F46] font-medium'}
              />
            )}
          </div>
        )}
      </div>
    </div>
  )
}
