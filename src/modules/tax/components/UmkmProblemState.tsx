import type { UmkmProblem } from '../types/umkmTax.types'
import { TaxProblemState } from './TaxProblemState'

/** Layar sebelum profil pajak siap: PPh final belum bisa dihitung untuk perusahaan ini. */
export function UmkmProblemState({ problem }: { problem: Exclude<UmkmProblem, null> }) {
  return problem === 'general_scheme'
    ? <TaxProblemState title="Perusahaan ini memakai tarif umum" description="Skema PPh di Profil Pajak adalah tarif umum, yang dihitung dari laba. Halaman ini hanya untuk PPh final UMKM 0,5% dari omzet. Untuk badan usaha, buka halaman PPh Badan." />
    : <TaxProblemState title="Isi profil pajak dulu" description="Bentuk usaha dan skema PPh menentukan cara menghitung pajaknya." />
}
