import axios from 'axios'
import { useAuthStore } from '@/stores/useAuthStore'
import { saveBlob } from './downloadText'

/**
 * Mengunduh berkas dari API. Interceptor `http` mengubah semua respons menjadi JSON, jadi berkas diambil lewat axios
 * langsung. `path` ditulis tanpa `/api`, sama seperti di `http`.
 */
export async function downloadApiFile(path: string, filename: string): Promise<void> {
  const { token, activeCompanyId } = useAuthStore.getState()
  const response = await axios.get<Blob>(`${import.meta.env.VITE_API_BASE_URL}/api${path}`, {
    responseType: 'blob',
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(activeCompanyId ? { 'X-Company-ID': String(activeCompanyId) } : {}),
    },
  })
  saveBlob(response.data, filename)
}
