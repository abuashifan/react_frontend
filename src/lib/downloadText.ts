/** Mengunduh berkas yang sudah ada di browser. */
export function saveBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

/** Mengunduh teks yang sudah ada di browser sebagai berkas. */
export function downloadText(content: string, filename: string, type: string): void {
  saveBlob(new Blob([content], { type }), filename)
}
