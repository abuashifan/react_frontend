import { useQuery } from '@tanstack/react-query'
import { companySettingsApi } from '../services/companySettingsApi'
import { COMPANY_SETTINGS_KEY } from './useCompanySettings'

/** Apakah tanggal ini akan diterima saat dokumen diposting. Aturannya milik backend. */
export function useTransactionDateCheck(date: string | undefined, enabled = true) {
  // Selama tahun masih diketik, input tanggal mengirim nilai seperti 0002-01-05.
  const isComplete = /^[12]\d{3}-\d{2}-\d{2}$/.test(date ?? '')
  return useQuery({
    queryKey: [...COMPANY_SETTINGS_KEY, 'date-check', date],
    queryFn: () => companySettingsApi.checkDate(date ?? ''),
    enabled: enabled && isComplete,
  })
}
