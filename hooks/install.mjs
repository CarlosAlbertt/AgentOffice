#!/usr/bin/env node
// Registers (or removes) the AgentOffice forwarder in a Claude Code settings.json.
//
//   node hooks/install.mjs                     install into ~/.claude/settings.json
//   node hooks/install.mjs --settings <file>   install into another settings file (e.g. a project's)
//   node hooks/install.mjs --dry-run           print the result without writing
//   node hooks/install.mjs --uninstall         remove only the AgentOffice hooks
//
// Safe to run repeatedly: previous AgentOffice entries are replaced, everything else is kept
// untouched, and the original file is backed up before any change. Invalid JSON aborts.

import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const MARKER = 'forward-event.mjs'

// Events that carry a tool name accept a matcher; the rest are registered without one.
const TOOL_EVENTS = ['PreToolUse', 'PostToolUse', 'PostToolUseFailure', 'PermissionRequest']
const OTHER_EVENTS = ['SessionStart', 'UserPromptSubmit', 'Notification', 'SubagentStart', 'SubagentStop', 'Stop', 'StopFailure', 'SessionEnd']
export const EVENTS = [...OTHER_EVENTS.slice(0, 2), ...TOOL_EVENTS, ...OTHER_EVENTS.slice(2)]

/** The command Claude Code runs. Forward slashes work in cmd, PowerShell and sh alike. */
export function forwarderCommand(scriptPath) {
  return `node "${scriptPath.replace(/\\/g, '/')}"`
}

const isOurs = (hook) => typeof hook?.command === 'string' && hook.command.includes(MARKER)

/** Removes AgentOffice hooks, dropping groups and events left empty. Pure: returns a new object. */
export function removeHooks(settings) {
  const next = structuredClone(settings ?? {})
  if (!next.hooks || typeof next.hooks !== 'object') return next
  for (const [event, groups] of Object.entries(next.hooks)) {
    if (!Array.isArray(groups)) continue
    const kept = groups
      .map((g) => (Array.isArray(g?.hooks) ? { ...g, hooks: g.hooks.filter((h) => !isOurs(h)) } : g))
      .filter((g) => !Array.isArray(g?.hooks) || g.hooks.length > 0)
    if (kept.length > 0) next.hooks[event] = kept
    else delete next.hooks[event]
  }
  if (Object.keys(next.hooks).length === 0) delete next.hooks
  return next
}

/** Adds the AgentOffice hooks for every event, replacing any earlier copy. Pure. */
export function addHooks(settings, command) {
  const next = removeHooks(settings)
  next.hooks ??= {}
  const hook = { type: 'command', command, async: true, timeout: 5 }
  for (const event of EVENTS) {
    const group = TOOL_EVENTS.includes(event) ? { matcher: '*', hooks: [hook] } : { hooks: [hook] }
    next.hooks[event] = [...(next.hooks[event] ?? []), group]
  }
  return next
}

function parseArgs(argv) {
  const args = { settings: join(homedir(), '.claude', 'settings.json'), dryRun: false, uninstall: false }
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--settings') args.settings = resolve(argv[++i] ?? '')
    else if (argv[i] === '--dry-run') args.dryRun = true
    else if (argv[i] === '--uninstall') args.uninstall = true
    else throw new Error(`Unknown option: ${argv[i]}`)
  }
  return args
}

function main() {
  const args = parseArgs(process.argv.slice(2))
  const script = join(dirname(fileURLToPath(import.meta.url)), 'forward-event.mjs')
  if (!existsSync(script)) throw new Error(`Forwarder not found next to the installer: ${script}`)

  let current = {}
  const exists = existsSync(args.settings)
  if (exists) {
    const raw = readFileSync(args.settings, 'utf8').replace(/^﻿/, '') // tolerate a BOM from Windows editors
    try {
      current = raw.trim() ? JSON.parse(raw) : {}
    } catch (e) {
      throw new Error(`${args.settings} is not valid JSON, nothing changed (${e.message})`)
    }
  }

  const next = args.uninstall ? removeHooks(current) : addHooks(current, forwarderCommand(script))
  const text = `${JSON.stringify(next, null, 2)}\n`
  if (args.dryRun) {
    process.stdout.write(text)
    return
  }
  mkdirSync(dirname(args.settings), { recursive: true })
  if (exists) {
    const backup = `${args.settings}.bak-${new Date().toISOString().replace(/[:.]/g, '-')}`
    copyFileSync(args.settings, backup)
    console.log(`Backup: ${backup}`)
  }
  writeFileSync(args.settings, text, 'utf8')
  console.log(`${args.uninstall ? 'Removed AgentOffice hooks from' : `Registered ${EVENTS.length} AgentOffice hooks in`} ${args.settings}`)
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main()
  } catch (e) {
    console.error(`install.mjs: ${e.message}`)
    process.exit(1)
  }
}
