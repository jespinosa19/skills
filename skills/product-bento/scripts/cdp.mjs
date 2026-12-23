// Drives a local Chrome over the DevTools protocol. Node 22+, no dependencies.
import { spawn } from "node:child_process"
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs"
import { homedir, tmpdir } from "node:os"
import { join } from "node:path"

function findChrome() {
  const env = process.env
  const list = [
    env.CHROME_PATH,
    env.PROGRAMFILES && join(env.PROGRAMFILES, "Google/Chrome/Application/chrome.exe"),
    env["PROGRAMFILES(X86)"] && join(env["PROGRAMFILES(X86)"], "Microsoft/Edge/Application/msedge.exe"),
    env.LOCALAPPDATA && join(env.LOCALAPPDATA, "Google/Chrome/Application/chrome.exe"),
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
  ]
  for (const root of [env.LOCALAPPDATA && join(env.LOCALAPPDATA, "ms-playwright"), join(homedir(), "Library/Caches/ms-playwright"), join(homedir(), ".cache/ms-playwright")]) {
    if (!root || !existsSync(root)) continue
    for (const dir of readdirSync(root).filter((d) => /^chromium-/.test(d)))
      list.push(join(root, dir, "chrome-win64/chrome.exe"), join(root, dir, "chrome-win/chrome.exe"), join(root, dir, "chrome-linux/chrome"), join(root, dir, "chrome-mac/Chromium.app/Contents/MacOS/Chromium"))
  }
  const found = list.find((p) => p && existsSync(p))
  if (!found) throw new Error("No Chrome found. Set CHROME_PATH.")
  return found
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

export function parseArgs(argv) {
  const args = { _: [] }
  for (let i = 0; i < argv.length; i++) {
    if (!argv[i].startsWith("--")) args._.push(argv[i])
    else {
      const key = argv[i].slice(2)
      const value = argv[i + 1] === undefined || argv[i + 1].startsWith("--") ? true : argv[++i]
      ;(args[key] ??= []).push(value)
    }
  }
  return args
}

/** One retry: on a busy machine Chrome sometimes takes too long to open its port. */
export async function launch() {
  try { return await start() } catch { return start() }
}

async function start() {
  const profile = mkdtempSync(join(tmpdir(), "product-bento-"))
  const flags = ["--headless=new", "--remote-debugging-port=0", "--hide-scrollbars", "--no-first-run", "--force-color-profile=srgb", `--user-data-dir=${profile}`]
  if (process.getuid?.() === 0) flags.push("--no-sandbox")
  const chrome = spawn(findChrome(), [...flags, "about:blank"], { stdio: "ignore" })
  const gone = new Promise((r) => chrome.once("exit", r))
  // Chrome's children hold the profile for a while after it exits, above all on Windows.
  const close = async () => {
    await Promise.race([gone, sleep(4000)])
    if (chrome.exitCode === null) { chrome.kill(); await Promise.race([gone, sleep(3000)]) }
    for (let i = 0; i < 20 && existsSync(profile); i++) {
      try { rmSync(profile, { recursive: true, force: true }) } catch { await sleep(400) }
    }
    if (existsSync(profile)) console.warn(`Could not delete ${profile}`)
  }
  try {
    let port
    for (let i = 0; i < 75 && !port; i++) {
      await sleep(200)
      try { port = readFileSync(join(profile, "DevToolsActivePort"), "utf8").split("\n")[0] } catch {}
    }
    if (!port) throw new Error("Chrome did not start.")
    const targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json()
    const ws = new WebSocket(targets.find((t) => t.type === "page").webSocketDebuggerUrl)
    await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject })
    let id = 0
    const pending = new Map()
    const errors = []
    ws.onmessage = ({ data }) => {
      const m = JSON.parse(data)
      if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.exception?.description?.split("\n")[0] ?? m.params.exceptionDetails.text)
      if (pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id) }
    }
    const send = async (method, params = {}) => {
      const m = await new Promise((resolve) => { pending.set(++id, resolve); ws.send(JSON.stringify({ id, method, params })) })
      if (m.error) throw new Error(`${method}: ${m.error.message}`)
      return m.result
    }
    const evaluate = async (expression) => {
      const r = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true })
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text)
      return r.result.value
    }
    await send("Page.enable")
    await send("Runtime.enable")
    return { send, evaluate, errors, close: async () => { await Promise.race([send("Browser.close").catch(() => {}), sleep(1000)]); ws.close(); await close() } }
  } catch (error) {
    chrome.kill()
    await close()
    throw error
  }
}

/** Opens a url and waits until it has loaded, its fonts and images are in, and the page is still. */
export async function open(page, url, { width, height, scale = 1, theme, wait = 1200, storage = [], tall = false }) {
  const { send, evaluate } = page
  await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: scale, mobile: width < 600 })
  const features = [{ name: "prefers-reduced-motion", value: "reduce" }]
  if (theme) features.push({ name: "prefers-color-scheme", value: theme })
  await send("Emulation.setEmulatedMedia", { features })
  const pairs = [...(theme ? [["theme", theme]] : []), ...storage.map((s) => [s.slice(0, s.indexOf("=")), s.slice(s.indexOf("=") + 1)])]
  const { identifier } = await send("Page.addScriptToEvaluateOnNewDocument", {
    source: `try { for (const [k, v] of ${JSON.stringify(pairs)}) localStorage.setItem(k, v) } catch {}`,
  })
  const nav = await send("Page.navigate", { url })
  if (nav.errorText) throw new Error(`${url}: ${nav.errorText}`)
  // The old document can answer for a moment after navigate: wait for the new one.
  for (let i = 0; i < 150; i++) {
    await sleep(200)
    try { if (await evaluate(`location.href !== "about:blank" && document.readyState === "complete"`)) break } catch {}
  }
  await send("Page.removeScriptToEvaluateOnNewDocument", { identifier })
  // Lazy images only load when they come near: walk the page once.
  await evaluate(`(async () => {
    for (let y = 0; y < document.documentElement.scrollHeight && y < 20000; y += innerHeight) { scrollTo(0, y); await new Promise(r => setTimeout(r, 60)) }
    scrollTo(0, 0)
    await Promise.race([
      document.fonts.ready.then(() => Promise.all([...document.images].map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r })))),
      new Promise(r => setTimeout(r, 10000)),
    ])
    const s = document.createElement("style")
    s.textContent = "nextjs-portal, vite-error-overlay, [data-agentation-root] { display: none !important } * { caret-color: transparent !important }"
    document.head.append(s)
  })()`)
  // Charts and lazy cells often paint only when they are on screen: make all of it on screen.
  if (tall) {
    const full = await evaluate("document.documentElement.scrollHeight")
    await send("Emulation.setDeviceMetricsOverride", { width, height: Math.min(Math.max(full, height), 8000), deviceScaleFactor: scale, mobile: width < 600 })
  }
  await sleep(wait)
}

/** Clicks the first visible match of a selector with a real pointer. */
export async function click({ send, evaluate }, css) {
  const hit = await evaluate(`(() => { const el = [...document.querySelectorAll(${JSON.stringify(css)})].find(e => e.getClientRects().length); if (!el) return null; el.scrollIntoView({ block: "center" }); const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } })()`)
  if (!hit) throw new Error(`--click: nothing matches ${css}`)
  for (const type of ["mouseMoved", "mousePressed", "mouseReleased"])
    await send("Input.dispatchMouseEvent", { type, ...hit, button: type === "mouseMoved" ? "none" : "left", clickCount: type === "mouseMoved" ? 0 : 1 })
  await sleep(700)
}

export const hide = ({ evaluate }, css) => evaluate(`document.querySelectorAll(${JSON.stringify(css)}).forEach(el => el.style.setProperty("visibility", "hidden", "important"))`)

/**
 * Photographs a box of the page: { x, y, width, height } in page pixels.
 * The viewport grows to hold the box instead of using captureBeyondViewport, which
 * drops charts and other composited layers from the picture at random.
 */
export async function capture({ send, evaluate }, measure, { width, height, scale = 1, format = "png", quality }) {
  let box = await measure()
  if (!box) return null
  const need = Math.ceil(box.y + box.height)
  const view = await evaluate("innerHeight")
  if (need > view) {
    await send("Emulation.setDeviceMetricsOverride", { width, height: Math.max(need, height), deviceScaleFactor: scale, mobile: width < 600 })
    await sleep(1200)
    box = await measure()
  }
  await evaluate("scrollTo(0, 0)")
  const { data } = await send("Page.captureScreenshot", { format, ...(quality && { quality }), clip: { ...box, scale: 1 }, captureBeyondViewport: false })
  return { box, bytes: Buffer.from(data, "base64") }
}
