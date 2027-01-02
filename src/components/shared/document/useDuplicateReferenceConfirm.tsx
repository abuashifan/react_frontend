import { useCallback, useState } from 'react'
import { ConfirmDialog } from '@/components/shared/document/ConfirmDialog'
import { FormValidationAbort } from '@/hooks/useRecordFormNavigation'
import { getApiErrorCode, getApiErrorMessage } from '@/lib/apiError'

interface ReferenceConfirmation {
  confirm_duplicate_reference?: true
}

/**
 * Nomor bukti yang sudah dipakai untuk kontak yang sama hanya diperingatkan.
 *
 * Bungkus pengiriman form dengan `submit`; bila server meminta konfirmasi,
 * pengguna ditanya dulu lalu isian yang sama dikirim ulang dengan tandanya.
 * Memilih Batal menghentikan simpan dan membiarkan form terbuka.
 */
export function useDuplicateReferenceConfirm() {
  const [pending, setPending] = useState<{ message: string; answer: (confirmed: boolean) => void } | null>(null)

  const submit = useCallback(async (send: (confirmation: ReferenceConfirmation) => Promise<unknown>) => {
    try {
      await send({})
    } catch (error) {
      if (getApiErrorCode(error) !== 'EXTERNAL_REFERENCE_DUPLICATE') throw error

      const confirmed = await new Promise<boolean>((answer) => setPending({ message: getApiErrorMessage(error), answer }))
      setPending(null)
      if (!confirmed) throw new FormValidationAbort()
      await send({ confirm_duplicate_reference: true })
    }
  }, [])

  const dialog = (
    <ConfirmDialog
      isOpen={pending !== null}
      onClose={() => pending?.answer(false)}
      onConfirm={() => pending?.answer(true)}
      title="Nomor bukti sudah dipakai"
      description={pending?.message}
      confirmLabel="Tetap Simpan"
    />
  )

  return { submit, dialog }
}
