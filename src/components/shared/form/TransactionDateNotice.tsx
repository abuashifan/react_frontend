import { useWatch, type Control, type FieldPath, type FieldValues } from 'react-hook-form'
import { useTransactionDateCheck } from '@/modules/settings/hooks/useTransactionDateCheck'
import { localizedApiMessage } from '@/lib/apiError'

interface TransactionDateNoticeProps<TValues extends FieldValues> {
  control: Control<TValues>
  /** Field tanggal dokumen di form. */
  name: FieldPath<TValues>
  /** Hanya untuk dokumen yang masih bisa diubah. */
  enabled: boolean
}

/** Peringatan di bawah tanggal dokumen bila tanggal itu akan ditolak saat diposting. Tidak menghalangi simpan. */
export function TransactionDateNotice<TValues extends FieldValues>({ control, name, enabled }: TransactionDateNoticeProps<TValues>) {
  const date: unknown = useWatch({ control, name })
  const { data } = useTransactionDateCheck(typeof date === 'string' ? date : undefined, enabled)
  const check = data?.data
  if (!enabled || !check || check.status === 'allowed') return null

  const reason = localizedApiMessage(check.code) ?? check.message
  return (
    <p role="status" className="text-[11px] text-amber-700">
      {check.status === 'denied' ? `Tanggal ini akan ditolak saat diposting. ${reason}` : reason}
    </p>
  )
}
