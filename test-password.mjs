import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { request } from 'node:https'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { setTimeout as wait } from 'node:timers/promises'

const cwd = mkdtempSync(join(tmpdir(), 'drop-login-'))
const port = 20000 + Math.floor(Math.random() * 20000)
const original = 'first test password'
const next = '新的 password 12345'
const config = join(cwd, 'cfg')
const file = join(config, 'password')
const env = { ...process.env, PORT: String(port), HOST: '127.0.0.1', CONFIG_DIR: config,
  CREDENTIALS_DIRECTORY: '', MSYS2_ARG_CONV_EXCL: '/CN=' }
const bash = process.platform === 'win32' ? 'C:/Program Files/Git/bin/bash.exe' : 'bash'
function setup(input) {
  const result = spawnSync(bash, ['-c',
    'cfg="$1/cfg"; address=127.0.0.1; port=$PORT; source ./setup.sh; setup_password node',
    'test', cwd.replaceAll('\\', '/')], { env, input, encoding: 'utf8' })
  assert.equal(result.status, 0, result.stderr)
  assert.ok(!result.stdout.includes(original))
  return readFileSync(file, 'utf8').trim()
}
let child
function call(path, password, data, user = 'demo') {
  return new Promise((resolve, reject) => {
    const req = request({ host: env.HOST, port, path, rejectUnauthorized: false,
      auth: password && user + ':' + password, method: data ? 'POST' : 'GET',
      headers: { 'X-Sofia': '1' } }, res => {
      let text = ''
      res.on('data', chunk => text += chunk)
      res.on('end', () => resolve({ status: res.statusCode, text }))
    })
    req.on('error', reject)
    req.end(data && JSON.stringify(data))
  })
}
async function start() {
  child = spawn(process.execPath, [fileURLToPath(new URL('./server.mjs', import.meta.url))],
    { cwd, env, stdio: 'inherit' })
  for (let i = 0; i < 100 && child.exitCode === null; i++) {
    try { if ((await call('/health')).status === 204) return } catch {}
    await wait(100)
  }
  throw Error('service failed to start')
}
async function stop() {
  if (child && child.exitCode === null && !child.signalCode) {
    const exited = new Promise(resolve => child.once('exit', resolve))
    child.kill()
    await exited
  }
}
try {
  const hash = setup(['bad name', 'wrong', 'demo', 'demo', 'demo', '', 'short', original, 'mismatch', original, original, ''].join('\n'))
  assert.match(hash, /^scrypt-v1:[a-f0-9]{32}:[a-f0-9]{64}:demo$/)
  assert.equal(setup(''), hash)
  await start()
  assert.equal((await call('/settings', 'bad')).status, 401)
  assert.equal(JSON.parse((await call('/settings', original)).text).username, 'demo')
  const change = { username: 'demo', current: original, next, confirm: next }
  for (const bad of [{ username: 'bad:name' }, { current: 'bad' }, { confirm: 'bad' }, { next: 'short', confirm: 'short' },
                     { next: original, confirm: original }]) {
    assert.equal((await call('/account', original, { ...change, ...bad })).status, 400)
  }
  assert.equal((await call('/account', original, change)).status, 200)
  assert.equal((await call('/settings', original)).status, 401)
  assert.equal((await call('/settings', next)).status, 200)
  await stop()
  assert.equal(setup(''), hash)
  await start()
  assert.equal((await call('/settings', original)).status, 401)
  assert.equal((await call('/settings', next)).status, 200)
  const rename = { username: 'second', confirmUsername: 'second', current: next, next: '', confirm: '' }
  assert.equal((await call('/account', next, { ...rename, current: 'wrong' })).status, 400)
  for (const confirmUsername of [undefined, '', 'Second']) {
    assert.equal((await call('/account', next, { ...rename, confirmUsername })).status, 400)
  }
  assert.equal((await call('/account', next, rename)).status, 200)
  assert.equal((await call('/settings', next)).status, 401)
  assert.equal((await call('/settings', next, undefined, 'second')).status, 200)
  await stop()
  await start()
  assert.equal((await call('/settings', next)).status, 401)
  assert.equal((await call('/settings', next, undefined, 'second')).status, 200)
  await stop()
  writeFileSync(file, original + '\n')
  assert.match(setup(''), /:sofia$/)
  rmSync(join(cwd, 'data.db'))
  await start()
  assert.equal((await call('/settings', original, undefined, 'sofia')).status, 200)
  await stop()
  rmSync(file)
  assert.match(setup(['', '', original, original, ''].join('\n')), /:sofia$/)
  console.log('PASS: installer, HTTPS login, password change, persistence and migration')
} finally {
  await stop()
  rmSync(cwd, { recursive: true, force: true })
}
