#!/usr/bin/env node
// Takes a still of a page or one element of it, for a bento cell.
//   node shoot.mjs <url> --out file.webp|png [--selector css] [--theme light|dark]
//     [--width 1440] [--height 960] [--scale 2] [--wait 1200] [--quality 92]
//     [--click css]... [--hide css]... [--storage key=value]... [--full]
//     [--eval js]... [--wait-for css]   for a state no click can reach, and to wait for it
// --theme sets prefers-color-scheme and localStorage.theme. A site with another switch
// needs --storage, or --click on its toggle.
import { mkdirSync, writeFileSync } from "node:fs"
import { dirname, resolve } from "node:path"
import { capture, click, hide, launch, open, parseArgs, sleep } from "./cdp.mjs"

const args = parseArgs(process.argv.slice(2))
const one = (key, fallback) => args[key]?.at(-1) ?? fallback
const url = args._[0]
const out = one("out")
if (!url || !out) {
  console.error("Usage: node shoot.mjs <url> --out file.webp [--selector css] [--theme dark] [--click css] [--hide css]")
  process.exit(1)
}
const width = Number(one("width", 1440))
const height = Number(one("height", 960))
const scale = Number(one("scale", 2))
const format = /\.png$/i.test(out) ? "png" : "webp"

const page = await launch()
try {
  await open(page, url, { width, height, scale, theme: one("theme"), wait: Number(one("wait", 1200)), storage: args.storage ?? [], tall: Boolean(args.full) })
  for (const css of args.click ?? []) await click(page, css)
  for (const js of args.eval ?? []) { await page.evaluate(js); await sleep(700) }
  const until = one("wait-for")
  for (let i = 0; until && !(await page.evaluate(`!!document.querySelector(${JSON.stringify(until)})`)); i++) {
    if (i > 40) throw new Error(`--wait-for: ${until} never appeared`)
    await sleep(250)
  }
  for (const css of args.hide ?? []) await hide(page, css)
  const selector = one("selector")
  const measure = () => page.evaluate(`(() => {
    const sel = ${JSON.stringify(selector ?? null)}
    if (!sel) return { x: scrollX, y: scrollY, width: innerWidth, height: ${Boolean(args.full)} ? document.documentElement.scrollHeight : innerHeight }
    const el = document.querySelector(sel)
    if (!el) return null
    const r = el.getBoundingClientRect()
    return { x: r.x + scrollX, y: r.y + scrollY, width: r.width, height: r.height }
  })()`)
  const shot = await capture(page, measure, { width, height, scale, format, quality: format === "webp" ? Number(one("quality", 92)) : undefined })
  if (!shot) throw new Error(`--selector: nothing matches ${selector}`)
  const { box: clip, bytes } = shot
  const file = resolve(out)
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, bytes)
  const w = Math.round(clip.width * scale)
  if (bytes.length / (w * clip.height * scale) < 0.002) console.warn("This file is almost empty: probably a blank page. Look at it, and try --wait-for or a longer --wait.")
  console.log(`${out}  ${w}x${Math.round(clip.height * scale)}px  ${Math.round(bytes.length / 1024)} KB  show it at ${Math.round(w / 2)}px wide or less`)
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
} finally {
  await page.close()
}
