import type { ReactNode } from 'react'
import { AlertTriangle, ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface DashboardAlertProps {
  title: string
  actionLabel: string
  onAction: () => void
  /** Butir `<li>`. */
  children: ReactNode
}

/** Kotak peringatan kuning di Dashboard dengan satu tombol tujuan. */
export function DashboardAlert({ title, actionLabel, onAction, children }: DashboardAlertProps) {
  return (
    <section className="rounded-lg border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex gap-2">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#92400E]" />
          <div className="text-[13px] text-[#92400E]">
            <p className="font-semibold">{title}</p>
            <ul className="mt-1 list-inside list-disc space-y-0.5">{children}</ul>
          </div>
        </div>
        <Button type="button" variant="outline" className="h-8 gap-1.5 border-[#FCD34D] text-[12px] text-[#92400E] hover:bg-[#FEF3C7]" onClick={onAction}>
          {actionLabel} <ArrowRight className="h-3.5 w-3.5" />
        </Button>
      </div>
    </section>
  )
}
