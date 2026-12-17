import tailwindcss from 'tailwindcss'
import autoprefixer from 'autoprefixer'

/**
 * Semua `font-size` (px atau rem) dikalikan `--font-scale` supaya ukuran huruf
 * bisa diatur pengguna (menu pengguna > Tampilan) tanpa mengubah ribuan kelas
 * `text-[Npx]`. Selama variabel itu tidak diatur, nilainya tetap sama seperti semula.
 */
const scaleLength = (decl) => {
  const value = decl.value.trim()
  if (!/^\d*\.?\d+(px|rem)$/.test(value) || parseFloat(value) === 0) return
  decl.value = `calc(${value} * var(--font-scale, 1))`
}

// `line-height` dengan satuan tetap (mis. leading-[13px]) ikut dikalikan; kalau tidak,
// huruf yang membesar melewati tingginya dan terpotong. Nilai tanpa satuan tidak disentuh.
const fontScale = () => ({
  postcssPlugin: 'finlite-font-scale',
  Declaration: {
    'font-size': scaleLength,
    'line-height': scaleLength,
  },
})
fontScale.postcss = true

export default {
  plugins: [tailwindcss(), fontScale(), autoprefixer()],
}
