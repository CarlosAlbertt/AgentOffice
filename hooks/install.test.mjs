// Run with: node --test hooks/install.test.mjs
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { EVENTS, addHooks, forwarderCommand, removeHooks } from './install.mjs'

const CMD = forwarderCommand('C:\\Users\\me\\agentoffice\\hooks\\forward-event.mjs')
const mine = { type: 'command', command: 'npx prettier --write', timeout: 30 }
const userSettings = () => ({
  model: 'opus',
  permissions: { allow: ['Bash(git status)'] },
  hooks: { PostToolUse: [{ matcher: 'Edit|Write', hooks: [mine] }] },
})

test('builds a slash-only quoted command', () => {
  assert.equal(CMD, 'node "C:/Users/me/agentoffice/hooks/forward-event.mjs"')
})

test('adds every event and keeps the user\'s own settings and hooks', () => {
  const out = addHooks(userSettings(), CMD)
  assert.equal(out.model, 'opus')
  assert.deepEqual(out.permissions, { allow: ['Bash(git status)'] })
  assert.deepEqual(Object.keys(out.hooks).sort(), [...EVENTS].sort())
  assert.deepEqual(out.hooks.PostToolUse[0], { matcher: 'Edit|Write', hooks: [mine] })
  assert.deepEqual(out.hooks.PreToolUse, [{ matcher: '*', hooks: [{ type: 'command', command: CMD, async: true, timeout: 5 }] }])
  assert.equal(out.hooks.Stop[0].matcher, undefined)
})

test('is idempotent and does not mutate its input', () => {
  const input = userSettings()
  const once = addHooks(input, CMD)
  assert.deepEqual(addHooks(once, CMD), once)
  assert.deepEqual(input, userSettings())
})

test('replaces an older install that pointed elsewhere', () => {
  const old = addHooks({}, 'node "/old/place/forward-event.mjs"')
  const out = addHooks(old, CMD)
  assert.equal(JSON.stringify(out).includes('/old/place'), false)
  assert.equal(out.hooks.Stop.length, 1)
})

test('uninstall removes only AgentOffice hooks, even inside shared groups', () => {
  const shared = addHooks(userSettings(), CMD)
  shared.hooks.PostToolUse[0].hooks.push({ type: 'command', command: CMD })
  assert.deepEqual(removeHooks(shared), userSettings())
  assert.deepEqual(removeHooks(addHooks({}, CMD)), {})
})

test('CLI backs up the file, aborts on invalid JSON and tolerates a BOM', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ao-install-'))
  const file = join(dir, 'settings.json')
  const run = (...args) => execFileSync(process.execPath, ['hooks/install.mjs', '--settings', file, ...args], { encoding: 'utf8', stdio: 'pipe' })

  writeFileSync(file, '\uFEFF' + JSON.stringify(userSettings()))
  run()
  const installed = JSON.parse(readFileSync(file, 'utf8'))
  assert.equal(installed.model, 'opus')
  assert.ok(installed.hooks.SubagentStart)
  assert.equal(readdirSync(dir).filter((f) => f.includes('.bak-')).length, 1)

  run('--uninstall')
  assert.deepEqual(JSON.parse(readFileSync(file, 'utf8')), userSettings())

  writeFileSync(file, '{ broken')
  assert.throws(() => run(), /not valid JSON/)
  assert.equal(readFileSync(file, 'utf8'), '{ broken')
})
