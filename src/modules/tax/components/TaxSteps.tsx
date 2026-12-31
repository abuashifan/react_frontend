import { cn, formatDate } from '@/lib/utils'
import { formatRuleValue } from '../lib/taxFormat'
import type { TaxRule } from '../types/tax.types'
import type { UmkmCheck } from '../types/umkmTax.types'

export interface TaxStep {
  label: string
  detail?: string
  amount: string
  strong?: boolean
}

/** Rumus langkah demi langkah: nama, penjelasan singkat, dan angkanya. */
export function TaxStepList({ steps }: { steps: TaxStep[] }) {
  return (
    <dl className="divide-y divide-[#f1f5f9] text-[13px]">
      {steps.map((step) => (
        <div key={step.label} className="flex justify-between gap-4 py-2">
          <dt className={cn('text-[#475569]', step.strong && 'font-semibold text-[#24323a]')}>
            {step.label}
            {step.detail && <span className="block text-[12px] font-normal text-[#64748b]">{step.detail}</span>}
          </dt>
          <dd className={cn('shrink-0 tabular-nums text-[#475569]', step.strong && 'font-semibold text-[#24323a]')}>{step.amount}</dd>
        </div>
      ))}
    </dl>
  )
}

type RuleSummary = Pick<TaxRule, 'name' | 'value' | 'unit' | 'source' | 'effective_from' | 'reviewed_at'>

/** Peraturan yang dipakai sebuah hitungan, dengan peringatan bila belum diperiksa konsultan. */
export function TaxRuleList({ rules }: { rules: RuleSummary[] }) {
  return (
    <div>
      <p className="mb-1 text-[12px] font-semibold text-[#24323a]">Peraturan yang dipakai</p>
      <ul className="space-y-1 text-[12px] text-[#64748b]">
        {rules.map((rule) => (
          <li key={rule.name}>
            {rule.name}: <span className="tabular-nums text-[#24323a]">{formatRuleValue(rule)}</span>. {rule.source}, berlaku {formatDate(rule.effective_from)}.
          </li>
        ))}
      </ul>
      {rules.some((rule) => rule.reviewed_at === null) && (
        <p className="mt-1 text-[12px] text-amber-800">Angka peraturan ini belum diperiksa konsultan pajak. Cocokkan dulu sebelum dipakai melapor.</p>
      )}
    </div>
  )
}

const CHECK_LABELS: Record<UmkmCheck['level'], { label: string; className: string }> = {
  warning: { label: 'Perhatian', className: 'text-red-700' },
  check: { label: 'Perlu dicek', className: 'text-amber-700' },
  info: { label: 'Info', className: 'text-[#5c9ead]' },
}

export function TaxCheckList({ checks }: { checks: UmkmCheck[] }) {
  return (
    <ul className="space-y-3 text-[13px] text-[#24323a]">
      {checks.map((check) => (
        <li key={check.text}>
          <span className={cn('font-semibold', CHECK_LABELS[check.level].className)}>{CHECK_LABELS[check.level].label}.</span> {check.text}
          {check.source && <span className="block text-[12px] text-[#64748b]">{check.source}</span>}
        </li>
      ))}
    </ul>
  )
}
