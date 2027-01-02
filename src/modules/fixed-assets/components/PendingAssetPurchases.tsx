import { Button } from '@/components/ui/button'
import { usePermission } from '@/hooks/usePermission'
import { useRecordTab } from '@/hooks/useRecordTab'
import { formatCurrency } from '@/lib/utils'
import { usePendingAssetPurchases } from '../hooks/usePendingAssetPurchases'

interface PendingAssetPurchasesProps {
  /** Hanya pembelian dari faktur ini; kosong = semua faktur. */
  billId?: number
}

/**
 * Pengingat pembelian aset yang belum menjadi kartu aset, lengkap dengan jalan
 * lanjutannya. Dipakai di Faktur Pembelian dan di Daftar Aset.
 */
export function PendingAssetPurchases({ billId }: PendingAssetPurchasesProps) {
  const { can } = usePermission()
  const { openRecordTab } = useRecordTab()
  const { data: purchases = [] } = usePendingAssetPurchases({ billId })

  if (!can('fixed_assets.assets.view')) {
    return billId ? (
      <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-[12px] text-amber-800">
        Faktur ini berisi pembelian aset. Kartu asetnya dibuat oleh pengguna yang punya akses Aset Tetap.
      </p>
    ) : null
  }
  if (purchases.length === 0) return null

  const total = purchases.reduce((sum, purchase) => sum + purchase.remaining_amount, 0)

  return (
    <section aria-label="Belum menjadi kartu aset" className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-amber-800">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-[13px] font-semibold">Belum menjadi kartu aset</p>
        <p className="text-[13px] font-semibold tabular-nums">{formatCurrency(total)}</p>
      </div>
      <p className="mt-0.5 text-[12px]">
        Nilai pembelian ini masih menunggu di akun perantara. Buat kartu asetnya lalu kapitalisasi, supaya tercatat
        sebagai aset dan mulai disusutkan.
      </p>
      <ul className="mt-2 max-h-48 divide-y divide-amber-200 overflow-auto">
        {purchases.map((purchase) => (
          <li key={purchase.line_id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-[12px]">
            <div className="min-w-0">
              <p className="font-medium">{purchase.description || purchase.category?.name || 'Aset tanpa nama'}</p>
              {!billId && <p className="tabular-nums">{purchase.bill_number} · {purchase.vendor_name ?? '-'}</p>}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="tabular-nums">{formatCurrency(purchase.remaining_amount)}</span>
              {purchase.draft_assets.map((card) => (
                <Button key={card.id} type="button" variant="outline" className="h-7 px-2 text-[12px]" onClick={() => openRecordTab({ label: card.name, path: `/fixed-assets/${card.id}` })}>
                  Lanjutkan kartu {card.name}
                </Button>
              ))}
              {purchase.available_amount > 0 && can('fixed_assets.assets.create') && (
                <Button type="button" className="h-7 bg-[#e39774] px-2 text-[12px] hover:bg-[#d4845e]" onClick={() => openRecordTab({ label: 'Aset Baru', path: `/fixed-assets/create?line=${purchase.line_id}` })}>
                  Buat Kartu Aset
                </Button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
