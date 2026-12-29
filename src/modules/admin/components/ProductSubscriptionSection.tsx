import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useToast } from '@/hooks/useToast'
import { getApiErrorMessage } from '@/lib/apiError'
import { cn } from '@/lib/utils'
import { useAdminPlans, useClientUserMutations } from '../hooks/useClientUsers'
import type { ClientProductSubscription, ClientUser } from '@/types/admin.types'

const STATE_LABELS: Record<ClientProductSubscription['state'], string> = {
  none: 'Belum berlangganan',
  active: 'Aktif',
  grace: 'Masa tenggang',
  expired: 'Habis (hanya-baca)',
  cancelled: 'Dibatalkan',
}

const STATE_BADGE_CLASS: Record<ClientProductSubscription['state'], string> = {
  none: 'bg-[#F1F5F9] text-[#64748b] hover:bg-[#F1F5F9]',
  active: 'bg-[#D1FAE5] text-[#065F46] hover:bg-[#D1FAE5]',
  grace: 'bg-[#FEF3C7] text-[#92400E] hover:bg-[#FEF3C7]',
  expired: 'bg-[#FEE2E2] text-[#991B1B] hover:bg-[#FEE2E2]',
  cancelled: 'bg-[#FEE2E2] text-[#991B1B] hover:bg-[#FEE2E2]',
}

const selectClass =
  'h-9 text-[13px] w-full rounded-md border border-[#d9e2e5] bg-white px-3 text-[#24323a] focus:outline-none focus:ring-2 focus:ring-[#5c9ead]/40'

const labelClass = 'text-[11px] font-semibold uppercase tracking-wide text-[#64748b]'
const statLabelClass = 'text-[#94a3b8] uppercase text-[10px] font-semibold tracking-wide'

function formatDate(value: string | null): string {
  if (!value) return '—'
  return new Date(value).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
}

function formatLimit(value: number | null | undefined): string {
  return value === null || value === undefined ? 'Tanpa batas' : String(value)
}

function formatPrice(value: string): string {
  const amount = Number(value)
  return amount > 0 ? `Rp ${amount.toLocaleString('id-ID')}` : 'Rp 0'
}

const PRODUCTS = {
  pos: {
    name: 'Kasir',
    title: 'Langganan Finlite Kasir',
    description:
      'Terpisah dari paket Finlite Accounting. Saat habis, toko jadi hanya-baca: data tetap bisa dilihat, transaksi baru tidak bisa disimpan. Login tidak dikunci.',
    unlockLabel: 'Buka Toko (7 hari)',
    unlocked: 'Toko Kasir dibuka kembali selama 7 hari.',
  },
  tax: {
    name: 'Add-on Pajak',
    title: 'Add-on Pajak',
    description:
      'Tambahan untuk Finlite Accounting, berlaku di semua perusahaan client ini dan di semua paket. Saat habis, data pajak tetap bisa dibaca tetapi tidak bisa ditambah. Login tidak dikunci.',
    unlockLabel: 'Buka Add-on (7 hari)',
    unlocked: 'Add-on Pajak dibuka kembali selama 7 hari.',
  },
} as const

/**
 * Langganan produk selain paket akuntansi (`users.plan_id`): Finlite Kasir atau
 * add-on Pajak. Pembayaran masih manual: admin memulai/memperpanjang setelah
 * uang diterima.
 */
export function ProductSubscriptionSection({ client, product }: { client: ClientUser; product: keyof typeof PRODUCTS }) {
  const text = PRODUCTS[product]
  const { toast } = useToast()
  const { subscribe, startTrial, renew, unlock } = useClientUserMutations()
  const { data: plansResponse } = useAdminPlans(product)
  const plans = plansResponse?.data ?? []

  const sub = product === 'pos' ? client.pos_subscription : client.tax_subscription
  const state = sub?.state ?? 'none'
  const currentPlanId = plans.find((plan) => plan.code === sub?.plan_code)?.id
  const [planId, setPlanId] = useState<number | null>(null)
  const [trialDays, setTrialDays] = useState('14')
  const [cycle, setCycle] = useState<'monthly' | 'yearly'>('monthly')

  const selectedPlanId = planId ?? currentPlanId ?? plans.find((plan) => plan.code === product)?.id ?? null
  const selectedPlan = plans.find((plan) => plan.id === selectedPlanId) ?? null
  const locked = state === 'expired' || state === 'cancelled'
  const busy = subscribe.isPending || startTrial.isPending || renew.isPending || unlock.isPending
  const history = client.subscription.history.filter((row) => row.product === product)

  const handleSave = async () => {
    if (!selectedPlanId) {
      toast.error(`Pilih paket ${text.name} dulu.`)
      return
    }
    try {
      if (state === 'none') {
        await subscribe.mutateAsync({ id: client.id, payload: { plan_id: selectedPlanId, billing_cycle: cycle } })
        toast.success(`Langganan ${text.name} dimulai.`)
      } else {
        await renew.mutateAsync({
          id: client.id,
          payload: { plan_id: selectedPlanId, billing_cycle: cycle, product },
        })
        toast.success(`Langganan ${text.name} diperpanjang.`)
      }
    } catch (error) {
      toast.error(getApiErrorMessage(error, `Gagal menyimpan langganan ${text.name}.`))
    }
  }

  const handleTrial = async () => {
    try {
      await startTrial.mutateAsync({ id: client.id, payload: { product, days: Number(trialDays) } })
      toast.success(`Masa coba ${text.name} dimulai.`)
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Gagal memulai masa coba.'))
    }
  }

  const handleUnlock = async () => {
    try {
      await unlock.mutateAsync({ id: client.id, product })
      toast.success(text.unlocked)
    } catch (error) {
      toast.error(getApiErrorMessage(error, `Gagal membuka ${text.name}.`))
    }
  }

  return (
    <section className="bg-white border border-[#d9e2e5] rounded-lg p-5 mt-3 flex flex-col gap-5">
      <div>
        <div className="flex flex-wrap items-center gap-2 mb-1">
          <h2 className="text-[14px] font-semibold text-[#24323a]">{text.title}</h2>
          <Badge className={cn('text-[10px] px-1.5 py-0', STATE_BADGE_CLASS[state])}>{STATE_LABELS[state]}</Badge>
          {sub?.is_trial && (
            <Badge className="text-[10px] px-1.5 py-0 bg-[#EFF9FB] text-[#326273] hover:bg-[#EFF9FB]">
              Masa coba
            </Badge>
          )}
          {!client.email_verified && (
            <Badge className="text-[10px] px-1.5 py-0 bg-[#FEF3C7] text-[#92400E] hover:bg-[#FEF3C7]">
              Email belum diverifikasi
            </Badge>
          )}
        </div>
        <p className="text-[12px] text-[#64748b]">
          {text.description}
        </p>
      </div>

      {sub && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-[12px]">
          <div>
            <p className={statLabelClass}>Paket</p>
            <p className="text-[#24323a] mt-0.5">{sub.plan_name ?? '—'}</p>
          </div>
          <div>
            <p className={statLabelClass}>Berakhir</p>
            <p className="text-[#24323a] mt-0.5 tabular-nums">{formatDate(sub.ends_at)}</p>
          </div>
          <div>
            <p className={statLabelClass}>Sisa Hari</p>
            <p className={cn('mt-0.5 tabular-nums font-semibold', locked ? 'text-[#991B1B]' : 'text-[#24323a]')}>
              {sub.days_remaining ?? '—'}
            </p>
          </div>
          {product === 'pos' && (
            <div>
              <p className={statLabelClass}>Batas</p>
              <p className="text-[#24323a] mt-0.5 tabular-nums">
                {formatLimit(sub.limits?.users)} pengguna · {formatLimit(sub.limits?.products)} produk
              </p>
            </div>
          )}
        </div>
      )}

      <div className="border-t border-[#f1f5f9] pt-4">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-[#94a3b8] mb-2">
          {state === 'none' ? `Mulai Langganan ${text.name}` : `Perpanjang / Ganti Paket ${text.name}`}
        </p>
        <div className="flex flex-col sm:flex-row gap-3 sm:items-end">
          <div className="flex flex-col gap-1 flex-1">
            <Label className={labelClass}>Paket</Label>
            <select
              className={selectClass}
              value={selectedPlanId ?? ''}
              onChange={(e) => setPlanId(e.target.value ? Number(e.target.value) : null)}
            >
              {plans.map((plan) => (
                <option key={plan.id} value={plan.id}>
                  {plan.name}{product === 'pos' && ` — ${plan.max_users} pengguna, ${formatLimit(plan.max_products).toLowerCase()} produk`}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1 sm:w-40">
            <Label className={labelClass}>Siklus</Label>
            <select
              className={selectClass}
              value={cycle}
              onChange={(e) => setCycle(e.target.value as 'monthly' | 'yearly')}
            >
              <option value="monthly">Bulanan</option>
              <option value="yearly">Tahunan</option>
            </select>
          </div>
          <Button
            type="button"
            onClick={() => void handleSave()}
            disabled={busy || !selectedPlanId}
            className="h-9 bg-[#5c9ead] text-[13px] hover:bg-[#4a8a9b]"
          >
            {busy ? 'Menyimpan...' : state === 'none' ? 'Mulai Langganan' : 'Perpanjang'}
          </Button>
        </div>
        {selectedPlan && (
          <p className="text-[11px] text-[#64748b] mt-2 tabular-nums">
            Harga tercatat: {formatPrice(cycle === 'yearly' ? selectedPlan.yearly_price : selectedPlan.monthly_price)}
            {cycle === 'yearly' ? ' / tahun' : ' / bulan'}. Perpanjangan dimulai tepat saat periode
            sebelumnya berakhir.
          </p>
        )}
      </div>

      {product === 'tax' && state === 'none' && (
        <div className="border-t border-[#f1f5f9] pt-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#94a3b8] mb-2">Masa Coba</p>
          <p className="text-[12px] text-[#64748b] mb-2">Gratis, sekali per client. Setelah itu pakai Perpanjang.</p>
          <div className="flex items-end gap-3">
            <div className="flex flex-col gap-1 w-28">
              <Label htmlFor="trial-days" className={labelClass}>Lama (hari)</Label>
              <Input
                id="trial-days"
                type="number"
                min={1}
                max={365}
                value={trialDays}
                onChange={(e) => setTrialDays(e.target.value)}
                className="h-9 text-[13px] tabular-nums"
              />
            </div>
            <Button
              type="button"
              variant="outline"
              onClick={() => void handleTrial()}
              disabled={busy || Number(trialDays) < 1}
              className="h-9 text-[13px]"
            >
              {startTrial.isPending ? 'Memulai...' : 'Mulai Masa Coba'}
            </Button>
          </div>
        </div>
      )}

      {locked && (
        <div className="border-t border-[#f1f5f9] pt-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#94a3b8] mb-2">Jalur Pemulihan</p>
          <p className="text-[12px] text-[#64748b] mb-2">
            Membuka kembali selama masa tenggang 7 hari tanpa mencatat pembayaran.
          </p>
          <Button
            type="button"
            variant="outline"
            onClick={() => void handleUnlock()}
            disabled={busy}
            className="h-9 text-[13px]"
          >
            {unlock.isPending ? 'Membuka...' : text.unlockLabel}
          </Button>
        </div>
      )}

      {history.length > 0 && (
        <div className="border-t border-[#f1f5f9] pt-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#94a3b8] mb-2">Riwayat {text.name}</p>
          <div className="overflow-x-auto">
            <table className="w-full text-[12px]">
              <thead>
                <tr className="text-left text-[#94a3b8] border-b border-[#f1f5f9]">
                  <th className="py-1.5 font-medium">Paket</th>
                  <th className="py-1.5 font-medium">Siklus</th>
                  <th className="py-1.5 font-medium">Harga</th>
                  <th className="py-1.5 font-medium">Mulai</th>
                  <th className="py-1.5 font-medium">Berakhir</th>
                </tr>
              </thead>
              <tbody>
                {history.map((row) => (
                  <tr key={row.id} className="border-b border-[#f8fafc] last:border-0">
                    <td className="py-1.5 text-[#24323a]">{row.plan_name ?? '—'}</td>
                    <td className="py-1.5 text-[#24323a]">{row.billing_cycle === 'yearly' ? 'Tahunan' : 'Bulanan'}</td>
                    <td className="py-1.5 text-[#24323a] tabular-nums">{row.price}</td>
                    <td className="py-1.5 text-[#24323a] tabular-nums">{formatDate(row.starts_at)}</td>
                    <td className="py-1.5 text-[#24323a] tabular-nums">{formatDate(row.ends_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  )
}
