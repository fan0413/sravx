// Package the small Photoshop exports only, never the supplied full-size source.
import { readFileSync, writeFileSync, copyFileSync } from 'node:fs'
import { resolve } from 'node:path'
const input = resolve(process.argv[2] || 'D:/ChatGPTData/Photoshop/outputs/site-brand-20261018')
const output = new URL('../public/', import.meta.url)
const sizes = [16, 32, 48]
const images = sizes.map(size => readFileSync(resolve(input, `sravx-icon-v2-${size}.png`)))
const header = Buffer.alloc(6 + sizes.length * 16)
header.writeUInt16LE(1, 2); header.writeUInt16LE(sizes.length, 4)
let offset = header.length
images.forEach((image, index) => {
  const entry = 6 + index * 16
  header[entry] = sizes[index]; header[entry + 1] = sizes[index]
  header.writeUInt16LE(1, entry + 4); header.writeUInt16LE(32, entry + 6)
  header.writeUInt32LE(image.length, entry + 8); header.writeUInt32LE(offset, entry + 12)
  offset += image.length
})
// Version the filename as well as the link to avoid a stale browser tab icon.
writeFileSync(new URL('sravx-icon-v2.ico', output), Buffer.concat([header, ...images]))
copyFileSync(new URL('sravx-icon-v2.ico', output), new URL('favicon.ico', output))
for (const size of [32, 180]) copyFileSync(resolve(input, `sravx-icon-v2-${size}.png`), new URL(`sravx-icon-v2-${size}.png`, output))
copyFileSync(resolve(input, 'sravx-loading-v2.png'), new URL('sravx-loading-v2.png', output))
console.log('Brand loading PNG and versioned symbol-only tab icons prepared')
