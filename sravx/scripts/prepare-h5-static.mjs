// Preserve existing public demo assets and dynamic /static image fallbacks.
import { cpSync, existsSync, readdirSync, unlinkSync } from 'node:fs'
import { showcaseScissors } from '../common/scissor-orbit.mjs'
const output = new URL('../dist/build/h5/', import.meta.url)
if (!existsSync(new URL('index.html', output))) throw new Error('先完成网页生产构建')
cpSync(new URL('../static/', import.meta.url), new URL('static/', output), { recursive: true })
// Old source pictures stay locally intact. Only strip unused copies from this
// generated showcase folder, so they do not inflate the next website release.
const orbitOutput = new URL('official/orbit/', output)
const used = new Set(showcaseScissors.flatMap(item => [item.image, item.mobileImage]).map(path => path.split('/').pop()))
if (existsSync(orbitOutput)) {
  for (const entry of readdirSync(orbitOutput, { withFileTypes: true })) {
    if (entry.isFile() && /\.(png|webp)$/i.test(entry.name) && !used.has(entry.name)) unlinkSync(new URL(entry.name, orbitOutput))
  }
}
console.log('网页演示资源与/static图片已保留在构建目录')
