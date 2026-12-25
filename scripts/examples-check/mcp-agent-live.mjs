// End-to-end check of the one thing examples/mcp-agent exists to show: an
// agent's edit reaches the running page without a reload, every time, not
// only the first time. Called by run.sh from an installed copy of the example.
//
// It starts the example's Vite dev server and a headless Chrome, opens the
// rendered view, then makes three edits through the example's own gissen-mcp,
// speaking JSON-RPC over stdio the way an MCP client does. After each edit it
// checks that page.json really changed and waits for the edit to appear in
// the page, with no reload (a marker on `window` must survive).
//
// No fixed sleeps: every wait polls for its condition and fails after a
// timeout, so the check is as fast as the machine allows and is not flaky on a
// slow runner. No dependencies: Node's own WebSocket and child_process.
//
// Usage: node mcp-agent-live.mjs <installed-example-dir>
// Chrome is found on PATH (google-chrome, google-chrome-stable, chromium) or
// at the macOS default; set CHROME_PATH to override.
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import path from 'node:path'
import process from 'node:process'
import { setTimeout as sleep } from 'node:timers/promises'

const workDir = path.resolve(process.argv[2] ?? '')
const pagePath = path.join(workDir, 'page.json')
const configPath = path.join(workDir, 'gissen.config.ts')
const STEP_TIMEOUT = 30_000

const children = []
const tempDirs = []
function cleanup() {
  for (const child of children) {
    if (child.exitCode === null)
      child.kill('SIGKILL')
  }
  for (const dir of tempDirs)
    rmSync(dir, { recursive: true, force: true })
}
process.on('exit', cleanup)
for (const signal of ['SIGINT', 'SIGTERM'])
  process.on(signal, () => process.exit(1))

let viteLog = ''

function fail(message) {
  console.error(`FAIL: ${message}`)
  if (viteLog)
    console.error(`--- Vite output ---\n${viteLog.slice(-4000)}`)
  process.exit(1)
}

/** Polls `check` until it returns a truthy value or `timeout` passes. */
async function waitFor(what, check, timeout = STEP_TIMEOUT) {
  const deadline = Date.now() + timeout
  let lastError
  while (Date.now() < deadline) {
    try {
      const value = await check()
      if (value)
        return value
    }
    catch (error) {
      lastError = error
    }
    await sleep(100)
  }
  fail(`timed out after ${timeout} ms waiting for ${what}${lastError ? ` (${lastError.message})` : ''}`)
}

function freePort() {
  return new Promise((resolve, reject) => {
    const server = createServer()
    server.unref()
    server.on('error', reject)
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address()
      server.close(() => resolve(port))
    })
  })
}

function findChrome() {
  if (process.env.CHROME_PATH)
    return process.env.CHROME_PATH
  for (const name of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser']) {
    const found = spawnSync('which', [name], { encoding: 'utf8' })
    if (found.status === 0)
      return found.stdout.trim()
  }
  const mac = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  if (existsSync(mac))
    return mac
  fail('no Chrome found; set CHROME_PATH')
}

// --- 1. the example's own dev server -----------------------------------------
const vitePort = await freePort()
const vite = spawn(process.execPath, [path.join(workDir, 'node_modules', 'vite', 'bin', 'vite.js'), '--port', String(vitePort), '--strictPort', '--host', '127.0.0.1'], { cwd: workDir, stdio: ['ignore', 'pipe', 'pipe'] })
children.push(vite)
for (const stream of [vite.stdout, vite.stderr]) {
  stream.setEncoding('utf8')
  stream.on('data', (chunk) => {
    viteLog += chunk
  })
}
const appUrl = `http://127.0.0.1:${vitePort}/`
await waitFor('the Vite dev server', async () => (await fetch(appUrl)).ok)

// --- 2. headless Chrome over the DevTools protocol ---------------------------
const profile = mkdtempSync(path.join(tmpdir(), 'gissen-mcp-agent-chrome-'))
tempDirs.push(profile)
const chrome = spawn(findChrome(), ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' })
children.push(chrome)
const devtoolsPort = await waitFor('Chrome to open its DevTools port', () => {
  const file = path.join(profile, 'DevToolsActivePort')
  return existsSync(file) && readFileSync(file, 'utf8').split('\n')[0]
})
const target = await waitFor('a Chrome page target', async () => {
  const targets = await (await fetch(`http://127.0.0.1:${devtoolsPort}/json`)).json()
  return targets.find(candidate => candidate.type === 'page')
})
const socket = new WebSocket(target.webSocketDebuggerUrl)
await new Promise((resolve, reject) => {
  socket.addEventListener('open', resolve, { once: true })
  socket.addEventListener('error', reject, { once: true })
})
let cdpId = 0
const cdpPending = new Map()
socket.addEventListener('message', (event) => {
  const message = JSON.parse(event.data)
  if (message.id && cdpPending.has(message.id)) {
    cdpPending.get(message.id)(message)
    cdpPending.delete(message.id)
  }
})
// Rejects instead of failing the run: inside waitFor a lost answer (a busy
// runner, an evaluation that raced a navigation) is retried until the step's
// own deadline. Outside waitFor the caller turns the rejection into a failure.
function cdp(method, params = {}, timeout = 5000) {
  return new Promise((resolve, reject) => {
    const id = ++cdpId
    const timer = setTimeout(() => {
      cdpPending.delete(id)
      reject(new Error(`Chrome did not answer ${method} within ${timeout} ms`))
    }, timeout)
    cdpPending.set(id, (message) => {
      clearTimeout(timer)
      resolve(message)
    })
    socket.send(JSON.stringify({ id, method, params }))
  })
}
async function inPage(expression) {
  const reply = await cdp('Runtime.evaluate', { expression, returnByValue: true })
  return reply.result?.result?.value
}

await cdp('Page.enable', {}, STEP_TIMEOUT).catch(error => fail(error.message))
await cdp('Page.navigate', { url: `${appUrl}#/render` }, STEP_TIMEOUT).catch(error => fail(error.message))
await waitFor('the rendered page', () => inPage(`document.querySelector('h1')?.textContent.trim()`))
await waitFor('the reload marker to be set', () => inPage(`(window.__noReloadMarker = 'still here')`))

// --- 3. the agent: the example's own gissen-mcp over stdio -------------------
const mcp = spawn(process.execPath, [path.join(workDir, 'node_modules', 'gissen-mcp', 'dist', 'cli.js'), '--config', configPath, '--data', pagePath], { stdio: ['pipe', 'pipe', 'ignore'] })
children.push(mcp)
let rpcBuffer = ''
let rpcId = 0
const rpcPending = new Map()
mcp.stdout.setEncoding('utf8')
mcp.stdout.on('data', (chunk) => {
  rpcBuffer += chunk
  let newline = rpcBuffer.indexOf('\n')
  while (newline !== -1) {
    const line = rpcBuffer.slice(0, newline).trim()
    rpcBuffer = rpcBuffer.slice(newline + 1)
    if (line) {
      const message = JSON.parse(line)
      if (message.id && rpcPending.has(message.id)) {
        rpcPending.get(message.id)(message)
        rpcPending.delete(message.id)
      }
    }
    newline = rpcBuffer.indexOf('\n')
  }
})
function rpc(method, params) {
  const id = ++rpcId
  return new Promise((resolve) => {
    // Cleared as soon as the reply arrives: a timer left running would fire
    // later and fail a check that had in fact passed.
    const timer = setTimeout(() => fail(`no reply to ${method} within ${STEP_TIMEOUT} ms`), STEP_TIMEOUT)
    rpcPending.set(id, (message) => {
      clearTimeout(timer)
      resolve(message)
    })
    mcp.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`)
  })
}
async function callTool(name, args) {
  const reply = await rpc('tools/call', { name, arguments: args })
  const text = reply.result?.content?.[0]?.text ?? JSON.stringify(reply)
  if (reply.result?.isError || reply.error)
    fail(`${name} was refused: ${text}`)
  return text
}

await rpc('initialize', { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'examples-check', version: '0.0.0' } })
mcp.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' })}\n`)

const tools = (await rpc('tools/list', {})).result?.tools?.map(tool => tool.name).sort() ?? []
const expectedTools = ['add_component', 'delete_component', 'move_component', 'read_page', 'update_component']
if (JSON.stringify(tools) !== JSON.stringify(expectedTools))
  fail(`tools/list returned ${JSON.stringify(tools)}`)

const heroId = JSON.parse(readFileSync(pagePath, 'utf8')).content.find(node => node.type === 'Hero')?.props.id
if (!heroId)
  fail('page.json has no Hero to edit')

/** One agent edit: it must land in page.json, then in the page, with no reload. */
async function edit(label, run, fileCheck, pageCheck) {
  await run()
  if (!fileCheck(JSON.parse(readFileSync(pagePath, 'utf8'))))
    fail(`${label}: gissen-mcp answered, but page.json does not contain the edit`)
  await waitFor(`${label} to appear in the page`, () => inPage(pageCheck))
  const marker = await waitFor(`${label}: reading the reload marker`, async () => ({ value: await inPage(`window.__noReloadMarker ?? null`) }))
  if (marker.value !== 'still here')
    fail(`${label}: the page reloaded instead of updating in place`)
  console.log(`    OK: ${label}`)
}

// Each edit is exactly one tool call, so one write to page.json and one HMR
// update. Two writes in quick succession can be coalesced by the file watcher
// into one update, which is how a bug that only appears from the second update
// on once went unnoticed.
const titles = ['First agent edit', 'Second agent edit']
for (const [index, title] of titles.entries()) {
  await edit(
    `edit ${index + 1} (update_component)`,
    () => callTool('update_component', { id: heroId, props: { title } }),
    page => page.content.find(node => node.props.id === heroId)?.props.title === title,
    `document.querySelector('h1')?.textContent.trim() === ${JSON.stringify(title)}`,
  )
}
const textBlocksBefore = JSON.parse(readFileSync(pagePath, 'utf8')).content.filter(node => node.type === 'TextBlock').length
await edit(
  'edit 3 (add_component)',
  () => callTool('add_component', { type: 'TextBlock' }),
  page => page.content.filter(node => node.type === 'TextBlock').length === textBlocksBefore + 1,
  `document.querySelectorAll('.text-block').length === ${textBlocksBefore + 1}`,
)

socket.close()
console.log('    OK: three agent edits reached the running page, none needed a reload')
process.exit(0)
