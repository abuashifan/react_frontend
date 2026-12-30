import { useOpenPrimaryTab } from '@/hooks/useOpenPrimaryTab'
import { formatDate } from '@/lib/utils'
import { useTaxReminders } from '@/modules/tax/hooks/useTaxCalendar'
import { taskLabel, taskPeriod } from '@/modules/tax/lib/taxCalendar'
import { DashboardAlert } from './DashboardAlert'

const SHOWN = 4

/** Tenggat pajak yang sudah lewat atau tinggal dua minggu. Diam bila tidak ada. */
export function TaxReminderAlert() {
  const items = useTaxReminders().data?.data ?? []
  const openTab = useOpenPrimaryTab()
  if (items.length === 0) return null

  return (
    <DashboardAlert
      title={items.some((item) => item.is_late) ? 'Ada tenggat pajak yang sudah lewat' : 'Tenggat pajak sudah dekat'}
      actionLabel="Buka Kalender Pajak"
      onAction={() => openTab({ id: 'tax-tax-calendar', menuKey: 'tax-calendar', label: 'Kalender Pajak', module: 'tax', path: '/tax/calendar' })}
    >
      {items.slice(0, SHOWN).map((item) => (
        <li key={`${item.type}-${item.period}`} className="tabular-nums">
          {taskLabel(item.type)} {taskPeriod(item.period)}, tenggat {formatDate(item.due_date)}{item.is_late && ' (sudah lewat)'}
        </li>
      ))}
      {items.length > SHOWN && <li>dan {items.length - SHOWN} lainnya</li>}
    </DashboardAlert>
  )
}
