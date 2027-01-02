/** Rentang nominal di panel saringan daftar; 0 berarti tidak dibatasi. */
export interface AmountRange {
  min: number
  max: number
}

export const EMPTY_AMOUNT_RANGE: AmountRange = { min: 0, max: 0 }

/** Parameter daftar untuk backend (`AppliesListQuery`). */
export function amountRangeParams(range: AmountRange): { amount_min?: number; amount_max?: number } {
  return { amount_min: range.min || undefined, amount_max: range.max || undefined }
}
