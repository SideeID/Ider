import tailwind from 'bun-plugin-tailwind'
import { cp, rm } from 'node:fs/promises'

await rm('./dist', { recursive: true, force: true })
const result = await Bun.build({ entrypoints: ['./index.html'], outdir: './dist', minify: true, plugins: [tailwind], env: 'PUBLIC_*' })
if (!result.success) {
  for (const log of result.logs) console.error(log)
  process.exit(1)
}
await cp('./public', './dist', { recursive: true })
console.log(result.outputs.map((o) => o.path.replace(`${process.cwd()}/`, '')).join('\n'))
