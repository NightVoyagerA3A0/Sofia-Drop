import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { spawn } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { setTimeout as wait } from 'node:timers/promises'
// Offline regression tests for the document shell and model discovery.
const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8')
const script = html.split('<script>')[1].split('</script>')[0]
new Function(script)
{
  const ui = script.slice(script.indexOf('    const actionIcons ='), script.indexOf("    document.addEventListener('visibilitychange'"))
  const writes = []
  const clipboard = { writeText: text => writes.push(text) }
  const win = { navigator: { clipboard } }
  const doc = { defaultView: win }
  const node = () => ({
    ownerDocument: doc, scrollTop: 0, scrollHeight: 500, clientHeight: 100,
    querySelector() { return this.children[2] },
    focus() {}, remove() { this.isConnected = false },
    children: [], hidden: false, isConnected: true, dataset: {},
    append(...items) { this.children.push(...items) },
    replaceChildren() { this.children = []; this.textContent = '' },
    setAttribute(key, value) { this[key] = value },
  })
  const list = node(), content = node(), close = node(), box = node()
  box.querySelector = key => key === '.content' ? content : node()
  box.querySelectorAll = () => [node(), close]
  box.classList = { add() {} }
  doc.createElement = tag => tag === 'section' ? box : node()
  doc.body = node()
  const rows = [
    { id: 1, t: 1, mode: 'plain', body: '  一行\n🔎 第二行  ' },
    { id: 2, t: 1, mode: 'summary', body: '摘要' },
    { id: 3, t: 1, mode: 'plain', attachment: true, body: 'file.txt' },
  ]
  const makeDraw = new Function('document', 'window', 'ClipboardItem', '$', 'list', 'rows', 'fetch', 'setTimeout',
    "const query={value:''}, note={}, ipad='', size=()=>'';\n" + ui + '\nreturn draw')
  const draw = makeDraw(doc, win, class { constructor(data) { this.data = data } },
    () => ({ cloneNode: node }),
    list, rows, async path => ({ ok: path === '/reveal/2', text: () => '原文' }), () => {})
  draw()
  const [plain, folded, file] = list.children
  const copy = el => el.children[3].children.find(b => b.dataset.action === '复制')
  const button = copy(plain), reveal = folded.children[1], original = copy(folded)
  assert.deepEqual(plain.children[3].children.map(b => b['aria-label']), ['复制完整原文', '小窗阅读', '删除'])
  for (const b of plain.children[3].children) assert.match(b.innerHTML, /^<svg .*<path .*<\/svg>$/)
  assert.equal(button.hidden, false)
  await button.onclick()
  assert.equal(button.dataset.action, '已复制')
  assert.equal(copy(file), undefined)
  assert.equal(original.hidden, false)
  clipboard.write = async ([item]) => writes.push(await (await item.data['text/plain']).text())
  await original.onclick()
  assert.equal(folded.children[2].hidden, true)
  assert.equal(folded.children[2].textContent, undefined)
  await reveal.onclick()
  await original.onclick()
  folded.children[2].scrollTop = 160
  folded.dataset.row = '2'
  draw(true)
  assert.equal(list.children[1].children[2].scrollTop, 160)
  const popup = folded.children[3].children.find(b => b.dataset.action === '小窗')
  await popup.onclick()
  assert.equal(content.textContent, '原文')
  assert.equal(content.scrollTop, 160)
  close.onclick()
  await reveal.onclick()
  delete clipboard.write
  await original.onclick()
  assert.equal(folded.children[2].hidden, true)
  assert.deepEqual(writes, [rows[0].body, '原文', '原文', '原文'])
  const pip = { document: { head: node(), body: node() }, addEventListener() {}, close() { this.closed = true } }
  win.documentPictureInPicture = { requestWindow: async () => pip }
  await popup.onclick()
  assert.equal(pip.document.body.children[0], box)
  assert.equal(content.textContent, '原文')
  assert.equal(folded.children[2].hidden, true)
  close.onclick()
  assert.equal(pip.closed, true)
}
for (const name of ['list', 'older', 'prefs', 'cards', 'settings', 'finder', 'save', 'passwordForm', 'passwordTab'])
  assert.ok(html.includes('id="' + name + '"'), name)
const source = readFileSync(new URL('./server.mjs', import.meta.url), 'utf8')
const discover = new Function(
  source.slice(source.indexOf('async function discover('), source.indexOf('async function testRole(')) +
    ';return discover',
)()
const google = { kind: 'google', base: 'https://example.invalid/v1beta', key: 'dummy' }
async function fixture(url, headers) {
  assert.equal(headers['x-goog-api-key'], 'dummy')
  return url.searchParams.has('pageToken')
    ? { models: [{ name: 'models/demo-writer', supportedGenerationMethods: ['generateContent'] }] }
    : { models: [{ name: 'models/demo-decision-test' }], nextPageToken: 'more' }
}
assert.deepEqual(await discover(google, 'decision', fixture), ['demo-decision-test'])
assert.deepEqual(await discover(google, 'summary', fixture), ['demo-writer'])
const cwd = mkdtempSync(join(tmpdir(), 'drop-test-')),
  token = randomUUID()
const port = 20000 + Math.floor(Math.random() * 20000)
writeFileSync(join(cwd, 'proxy'), token)
const proc = spawn(process.execPath, [fileURLToPath(new URL('server.mjs', import.meta.url))], {
  cwd,
  env: {
    ...process.env,
    PORT: String(port),
    CREDENTIALS_DIRECTORY: cwd,
    OPENAI_API_KEY: '',
    GEMINI_API_KEY: '',
  },
  stdio: 'inherit',
})
const url = 'http://127.0.0.1:' + port
async function req(path, body, expect = 200, extra = {}) {
  const r = await fetch(url + '/' + path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'X-Sofia': '1', 'X-Drop-Proxy': token, ...extra },
    body,
  })
  const result = await r.text()
  assert.equal(r.status, expect, path + ' ' + result.slice(0, 60))
  return result
}
const search = async (term) => JSON.parse(await req('search', JSON.stringify({ term })))
try {
  for (let i = 0; i < 100; i++) {
    if (proc.exitCode !== null) throw Error('startup failed')
    try {
      if (JSON.parse(await req('status')).small === 'ready') break
    } catch {}
    await wait(100)
  }
  assert.equal(JSON.parse(await req('status')).small, 'ready')
  assert.equal((await fetch(url + '/list')).status, 401)
  assert.equal(JSON.parse(await req('settings')).username, null)
  await req('account', '{}', 403)
  await req('text', '周末去公园散步', 201, { 'user-agent': 'iPhone Safari/' })
  await req('text', '我叫李晓雨，手机号是13800001234。', 201)
  await req('text', '验证码是 735194', 201)
  for (let i = 0; i < 100 && (await search('')).some((x) => x.mode === 'pending'); i++) await wait(80)
  assert.equal((await search('公园')).length, 1)
  assert.equal((await search('iPhone')).length, 1)
  assert.equal((await search('李晓雨')).length, 0)
  assert.equal((await search('735194')).length, 0)
  assert.deepEqual(
    (await search('')).map((x) => x.mode),
    ['plain', 'hidden', 'hidden'],
  )
  assert.match(await req('reveal/2', ''), /李晓雨/)
  const config = JSON.parse(await req('settings'))
  await req('settings', JSON.stringify({ ...config, single: 3, capacity: 1 }), 400)
  await req('settings', JSON.stringify({ ...config, single: 1, capacity: 1 }))
  for (const f of ['old', 'new'])
    await req('upload', Buffer.alloc(600000), 201, { 'x-filename': f + '.txt' })
  await req('file/4', undefined, 404)
  assert.equal((await req('file/5')).length, 600000)
  await req('remove/5', '', 204)
  assert.equal((await search('')).length, 3)
  const c = JSON.parse(await req('settings'))
  const dummy = 'test-key-not-for-network'
  const external = {
    ...c,
    provider: 'openai',
    decision: { ...c.decision, model: 'test-only', key: dummy },
    summary: {
      kind: 'google',
      base: 'https://generativelanguage.googleapis.com/v1beta',
      model: 'gemini-3.5-flash-lite',
      key: dummy,
    },
  }
  const saved = await req('settings', JSON.stringify(external))
  assert(!saved.includes(dummy))
  assert.equal(JSON.parse(saved).summary.model, 'gemini-3.5-flash-lite')
  assert.equal(JSON.parse(saved).small, 'off')
  const changed = JSON.parse(saved)
  changed.summary.base = 'https://example.org/v1beta'
  await req('settings', JSON.stringify(changed), 400)
  await req('settings', JSON.stringify(c))
  assert.equal(JSON.parse(await req('settings')).provider, 'local')
  console.log('PASS: Small, auth, privacy, search, settings, rolling cleanup and deletion')
} finally {
  proc.kill()
  if (proc.exitCode === null && proc.signalCode === null)
    await new Promise((resolve) => proc.once('exit', resolve))
  rmSync(cwd, { recursive: true, force: true })
}
