import { http } from '@/services/http'
import type { ApiResponse } from '@/types/api.types'
import type { ControlAccounts, ControlAccountType, OpenControlDocument } from '../types/controlAccount.types'

export const controlAccountApi = {
  list: () => http.get<unknown, ApiResponse<ControlAccounts>>('/accounting/control-accounts'),

  openDocuments: (params: { type: ControlAccountType; contact_id: number; account_id?: number }) =>
    http.get<unknown, ApiResponse<OpenControlDocument[]>>('/accounting/control-accounts/open-documents', { params }),
}
