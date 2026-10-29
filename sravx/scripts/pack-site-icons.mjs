// Pack Photoshop-exported PNGs into a standard multi-resolution ICO container.
import { readFileSync, writeFileSync, copyFileSync } from 'node:fs'
import { resolve } from 'node:path'
const input = resolve(process.argv[2] || 'D:/ChatGPTData/Photoshop/outputs/site-icons')
const output = new URL('../public/', import.meta.url)
const sizes = [16, 32, 48]
const images = sizes.map(size => readFileSync(resolve(input, `sravx-icon-v1-${size}.png`)))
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
writeFileSync(new URL('favicon.ico', output), Buffer.concat([header, ...images]))
for (const size of [32, 180]) copyFileSync(resolve(input, `sravx-icon-v1-${size}.png`), new URL(`sravx-icon-v1-${size}.png`, output))
console.log('Company favicon (16/32/48 ICO, 32 PNG, 180 touch icon) prepared')
