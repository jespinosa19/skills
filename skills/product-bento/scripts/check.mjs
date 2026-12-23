#!/usr/bin/env node
// Measures a bento in the browser and takes pictures of it.
//   node check.mjs <url> [--out .bento-check] [--theme light]... [--widths 1440,1024,768,390] [--root "[data-bento]"]
//     [--hide css]... [--click css]... [--storage key=value]... [--wait 1500]
// Exits 1 when something FAILs.
import { mkdirSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { capture, click, hide, launch, open, parseArgs } from "./cdp.mjs"

const args = parseArgs(process.argv.slice(2))
const url = args._[0]
if (!url) {
  console.error('Usage: node check.mjs <url> [--out dir] [--theme light --theme dark] [--widths 1440,1024,768,390] [--hide css] [--click css]')
  process.exit(1)
}
const out = args.out?.at(-1) ?? ".bento-check"
const root = args.root?.at(-1) ?? "[data-bento]"
const widths = String(args.widths?.at(-1) ?? "1440,1024,768,390").split(",").map(Number)
const themes = args.theme ?? [undefined]
mkdirSync(out, { recursive: true })

function measure(rootSelector) {
  const report = []
  const add = (level, cell, text, kind) => report.push({ level, cell, text, kind })
  const root = document.querySelector(rootSelector)
  if (!root) return { missing: true }
  const cells = [...root.querySelectorAll("[data-bento-cell]")]
  if (!cells.length) add("FAIL", "bento", "no [data-bento-cell] found")
  if (document.documentElement.scrollWidth > innerWidth + 1) add("FAIL", "bento", `the page scrolls sideways by ${document.documentElement.scrollWidth - innerWidth}px`)

  const columns = new Set(cells.map((c) => Math.round(c.getBoundingClientRect().left))).size
  if (innerWidth >= 1200 && cells.length > 2 && columns < 2) add("FAIL", "bento", "the cells are stacked in one column at a desktop width")

  const nameOf = (cell, i) => cell.querySelector("[data-bento-caption] :is(h2,h3,h4)")?.textContent.trim() ?? `cell ${i + 1}`
  const tops = []
  cells.forEach((cell, i) => {
    const name = nameOf(cell, i)
    const stage = cell.querySelector("[data-bento-stage]")
    const caption = cell.querySelector("[data-bento-caption]")
    if (!stage) return add("FAIL", name, "no [data-bento-stage]")
    if (!caption) add("FAIL", name, "no [data-bento-caption]")
    const s = stage.getBoundingClientRect()
    const c = cell.getBoundingClientRect()
    if (caption) {
      const title = caption.querySelector("h2,h3,h4") ?? caption
      tops.push({ name, row: Math.round(c.top), y: title.getBoundingClientRect().top })
    }
    // Solid area of the stage, from the band sizes in bento.css
    const fade = stage.dataset.fade ?? ""
    const css = getComputedStyle(stage)
    const masked = css.maskImage !== "none" && css.maskImage !== ""
    if (fade && !masked) add("FAIL", name, "data-fade is set but no mask applies: is bento.css loaded?")
    const band = (axis, size) => {
      const v = css.getPropertyValue(`--bento-fade-${axis}`).trim()
      return v.endsWith("%") ? (parseFloat(v) / 100) * size : parseFloat(v) || 0
    }
    const solid = {
      right: s.right - (fade.includes("r") ? band("r", s.width) : 0),
      bottom: s.bottom - (fade.includes("b") ? band("b", s.height) : 0),
    }
    const foreignMask = masked && !fade
    if (foreignMask) add("WARN", name, "fades with its own mask: check by eye that the focal point is in the solid part")

    const focals = [...cell.querySelectorAll("[data-bento-focal]")]
    if (!focals.length) add("FAIL", name, "no [data-bento-focal]: which element proves the claim?")
    for (const focal of focals) {
      const f = focal.getBoundingClientRect()
      if (!f.width || !f.height) { add("FAIL", name, "the focal point has no size"); continue }
      if (f.left < s.left - 1 || f.top < s.top - 1 || f.right > s.right + 1 || f.bottom > s.bottom + 1) add("FAIL", name, "the focal point is cut by the cell")
      else if (f.right > solid.right + 1 || f.bottom > solid.bottom + 1) add("FAIL", name, `the focal point goes ${Math.round(Math.max(f.right - solid.right, f.bottom - solid.bottom))}px into the fade`)
      const fields = [focal, ...focal.querySelectorAll("input,textarea,select")].filter((el) => "value" in el && (el.value || el.placeholder))
      const text = [focal, ...focal.querySelectorAll("*")].filter((el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())).concat(fields)
      const scale = focal.offsetWidth ? f.width / focal.offsetWidth : 1
      const biggest = Math.max(0, ...text.map((el) => parseFloat(getComputedStyle(el).fontSize) * scale))
      if (text.length && biggest < 13) add("WARN", name, `the focal point's largest text shows at ${biggest.toFixed(1)}px, under 13px`)
    }

    // Text sliced by the stage with no fade on that side
    const walker = document.createTreeWalker(stage, NodeFilter.SHOW_TEXT)
    const cut = new Set()
    const clipped = (el, r) => {
      // Already hidden by a scroller or a frame inside the stage: not on screen
      for (let p = el; p && p !== stage; p = p.parentElement) {
        const o = getComputedStyle(p)
        if (o.visibility === "hidden" || o.opacity === "0") return true
        // Screen-reader-only text: a 1px box, or clipped away
        const box = p.getBoundingClientRect()
        if ((box.width <= 2 || box.height <= 2) && o.overflow !== "visible") return true
        if (/^rect\(0/.test(o.clip) || /inset\((50|100)%/.test(o.clipPath)) return true
        if (o.overflow !== "visible") {
          const b = p.getBoundingClientRect()
          if (r.right <= b.left || r.left >= b.right || r.bottom <= b.top || r.top >= b.bottom) return true
        }
      }
      return false
    }
    while (walker.nextNode()) {
      const node = walker.currentNode
      if (!node.textContent.trim()) continue
      const range = document.createRange()
      range.selectNodeContents(node)
      for (const r of range.getClientRects()) {
        if (r.width < 2 || r.height < 2 || clipped(node.parentElement, r)) continue
        const seen = r.right > s.left && r.left < s.right && r.bottom > s.top && r.top < s.bottom
        if (!seen) continue
        if (!foreignMask && !fade.includes("r") && r.left < s.right - 1 && r.right > s.right + 1) cut.add(`right edge: "${node.textContent.trim().slice(0, 30)}"`)
        if (!foreignMask && !fade.includes("b") && r.top < s.bottom - 1 && r.bottom > s.bottom + 1) cut.add(`bottom edge: "${node.textContent.trim().slice(0, 30)}"`)
        if (r.left < s.left - 1) cut.add(`left edge: "${node.textContent.trim().slice(0, 30)}"`)
        if (r.top < s.top - 1) cut.add(`top edge: "${node.textContent.trim().slice(0, 30)}"`)
      }
    }
    if (cut.size) add("FAIL", name, `text cut with no fade, ${[...cut].slice(0, 3).join("; ")}`)

    // How far down the piece reaches: text, media and anything with a fill, a ring or a border
    let low = s.top
    for (const el of stage.querySelectorAll("*")) {
      const o = getComputedStyle(el)
      const painted = /^(IMG|SVG|CANVAS|VIDEO|INPUT|IFRAME)$/i.test(el.tagName) || o.backgroundImage !== "none" || !/(, 0\)|\/ 0\)|transparent)$/.test(o.backgroundColor) || parseFloat(o.borderTopWidth) > 0 || o.boxShadow !== "none" || [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())
      if (!painted || o.visibility === "hidden" || o.opacity === "0") continue
      const r = el.getBoundingClientRect()
      if (r.width > 2 && r.height > 2) low = Math.max(low, r.bottom)
    }
    const reach = (low - s.top) / s.height
    if (fade.includes("b") && low < s.bottom - 2) add("FAIL", name, `the bottom fade falls on nothing: the piece ends ${Math.round(s.bottom - low)}px above the edge`)
    else if (!fade.includes("b") && reach < 0.75) add("WARN", name, `the piece reaches ${Math.round(reach * 100)}% down its stage: half-empty cell`)

    // Stills
    for (const img of stage.querySelectorAll("img")) {
      const r = img.getBoundingClientRect()
      if (!r.width) continue
      if (!img.complete || !img.naturalWidth) { add("FAIL", name, `image did not load: ${img.getAttribute("src")?.slice(0, 80)}`); continue }
      // With srcset, naturalWidth is already divided by the density, so judge the file asked for on a 2x screen only roughly
      if (!img.srcset && !/\.svg/.test(img.currentSrc) && img.naturalWidth < r.width * 1.8) add("WARN", name, `soft image: ${img.naturalWidth}px file shown at ${Math.round(r.width)}px, needs ${Math.round(r.width * 2)}px`, "soft")
      if (!img.hasAttribute("alt") && !img.closest("[inert],[aria-hidden=true]")) add("FAIL", name, "image without alt")
    }

    // Controls the keyboard reaches but nobody sees
    const controls = [...stage.querySelectorAll('a[href],button,input,select,textarea,[tabindex]:not([tabindex="-1"])')].filter((el) => !el.closest("[inert]") && !el.disabled && el.tabIndex >= 0)
    const hidden = controls.filter((el) => {
      const r = el.getBoundingClientRect()
      if (!r.width || !r.height) return false
      const x = r.left + r.width / 2, y = r.top + r.height / 2
      return x > s.right || y > s.bottom || x > s.right - (s.right - solid.right) * 0.35 || y > s.bottom - (s.bottom - solid.bottom) * 0.35
    })
    if (hidden.length) add("WARN", name, `${hidden.length} of ${controls.length} controls take focus where they cannot be seen`)

    // Shared left edge
    if (caption && innerWidth >= 768) {
      const left = (caption.querySelector("h2,h3,h4") ?? caption).getBoundingClientRect().left - c.left
      if (left < 20) add("WARN", name, `caption sits ${Math.round(left)}px from the edge`)
    }
  })
  const rows = Map.groupBy ? Map.groupBy(tops, (t) => t.row) : new Map()
  for (const row of rows.values()) {
    const spread = Math.max(...row.map((t) => t.y)) - Math.min(...row.map((t) => t.y))
    if (row.length > 1 && spread > 1) add("FAIL", row.map((t) => t.name).join(" / "), `titles of one row are ${Math.round(spread)}px out of line`)
  }
  if (cells.length > 6) add("WARN", "bento", `${cells.length} cells, more than 6`)
  if (cells.length > 1 && cells.every((cell) => { const st = cell.querySelector("[data-bento-stage]"); return st && getComputedStyle(st).maskImage !== "none" })) add("WARN", "bento", "every cell fades: leave one whole")
  if (cells.length > 3 && cells.filter((cell) => cell.querySelector("[data-bento-stage][data-fade]")).length < cells.length / 2 - 0.5) add("WARN", "bento", "less than half the cells run off an edge: it may read as a dashboard")
  const r = root.getBoundingClientRect()
  return { report, box: { x: Math.max(0, r.x + scrollX - 24), y: Math.max(0, r.y + scrollY - 24), width: Math.min(innerWidth, r.width + 48), height: r.height + 48 } }
}

const page = await launch()
let failed = false
try {
  const soft = new Set()
  for (const theme of themes) {
    for (const width of widths) {
      const label = `${width}${theme ? `-${theme}` : ""}`
      page.errors.length = 0
      await open(page, url, { width, height: width < 600 ? 844 : 960, scale: width < 600 ? 2 : 1, theme, storage: args.storage ?? [], wait: Number(args.wait?.at(-1) ?? 1500), tall: true })
      for (const css of args.hide ?? []) await hide(page, css)
      for (const css of args.click ?? []) await click(page, css)
      const { missing, report, box } = await page.evaluate(`(${measure})(${JSON.stringify(root)})`)
      if (missing) throw new Error(`Nothing matches ${root} on ${url}`)
      const { bytes } = await capture(page, () => box, { width, height: 960, scale: width < 600 ? 2 : 1 })
      const file = join(out, `${label}.png`)
      writeFileSync(file, bytes)
      for (const text of new Set(page.errors)) report.push({ level: "FAIL", cell: "page", text: `error: ${text}` })
      console.log(`\n${label}  ${file}`)
      if (!report.length) console.log("  ok")
      for (const { level, cell, text, kind } of report) {
        // The same file is soft at every width: say it once
        if (kind === "soft") { if (soft.has(cell)) continue; soft.add(cell) }
        console.log(`  ${level}  ${cell}: ${text}`)
      }
      failed ||= report.some((r) => r.level === "FAIL")
    }
  }
} catch (error) {
  console.error(error.message)
  failed = true
} finally {
  await page.close()
}
process.exitCode = failed ? 1 : 0
