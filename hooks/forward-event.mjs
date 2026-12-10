#!/usr/bin/env node
// AgentOffice hook forwarder for Claude Code.
//
// Claude Code runs this for every configured hook event and pipes the event JSON to stdin.
// It keeps only the fields the office needs, strips anything that could carry secrets or personal
// data (prompts, file contents, full commands, URLs with paths or queries, email bodies...) and
// POSTs the result to the AgentOffice backend.
//
// It must never get in Claude's way: no output, a short timeout, and always exit code 0.
// Configuration (environment variables):
//   AGENT_OFFICE_URL    default http://127.0.0.1:8080/api/hooks/claude-code
//   AGENT_OFFICE_TOKEN  shared secret, must match the backend's AGENT_OFFICE_HOOK_TOKEN
//   AGENT_OFFICE_HIDE_PROJECT=1  do not send the project folder name (e.g. when it names a client)

import { basename } from 'node:path'

// IPv4 on purpose: compose publishes on 127.0.0.1 and Node 18 may try ::1 for "localhost" without falling back.
const URL_DEFAULT = 'http://127.0.0.1:8080/api/hooks/claude-code'
const TIMEOUT_MS = 1500
const MAX_STDIN_BYTES = 1024 * 1024

const KEEP = ['hook_event_name', 'session_id', 'agent_id', 'agent_type', 'tool_name', 'notification_type', 'source', 'reason']

/**
 * Reduces a raw hook event to safe, low-cardinality fields. Exported for tests.
 * With `project` on, the name of the working folder (never its path) labels the session in the office.
 */
export function minimize(event, { project = true } = {}) {
  if (!event || typeof event !== 'object') return null
  const out = {}
  for (const key of KEEP) {
    if (typeof event[key] === 'string' && event[key].length <= 200) out[key] = event[key]
  }
  if (!out.hook_event_name) return null
  const name = project ? projectOf(event.cwd) : null
  if (name) out.project = name
  const input = event.tool_input
  if (input && typeof input === 'object') {
    const safe = {}
    if (typeof input.subagent_type === 'string') safe.subagent_type = input.subagent_type.slice(0, 80)
    for (const key of ['skill', 'command_name']) {
      if (typeof input[key] === 'string') safe[key] = input[key].slice(0, 80)
    }
    // Skill tool: "command" is the skill name, not a shell line.
    if (out.tool_name === 'Skill' && typeof input.command === 'string') safe.command = input.command.split(/\s+/)[0].slice(0, 80)
    // Shell: only the program name ("git", "npm"), never its arguments.
    else if (typeof input.command === 'string') safe.command = programOf(input.command)
    for (const key of ['file_path', 'notebook_path', 'path']) {
      if (typeof input[key] === 'string') safe[key] = basename(input[key].replace(/\\/g, '/')).slice(0, 80)
    }
    if (typeof input.url === 'string') {
      try {
        safe.url = new URL(input.url).origin // drop path, query and fragment
      } catch {
        /* not a URL: drop it */
      }
    }
    if (Object.keys(safe).length > 0) out.tool_input = safe
  }
  return out
}

/** "C:\\work\\shop-api\\" and "/home/me/shop-api" both become "shop-api". */
export function projectOf(cwd) {
  if (typeof cwd !== 'string') return null
  const name = basename(cwd.trim().replace(/\\/g, '/').replace(/\/+$/, ''))
  const safe = name.replace(/[\u0000-\u001f\u007f]/g, '').slice(0, 60)
  return safe || null
}

export function programOf(command) {
  const first = command.trim().split(/\s+/)[0] ?? ''
  // Skip leading VAR=value assignments, which may hold secrets.
  const tokens = command.trim().split(/\s+/)
  const program = tokens.find((t) => !/^[A-Za-z_][A-Za-z0-9_]*=/.test(t)) ?? first
  return basename(program.replace(/\\/g, '/')).replace(/[^\w.+-]/g, '').slice(0, 40)
}

async function readStdin() {
  const chunks = []
  let size = 0
  for await (const chunk of process.stdin) {
    size += chunk.length
    if (size > MAX_STDIN_BYTES) return null
    chunks.push(chunk)
  }
  return Buffer.concat(chunks).toString('utf8')
}

async function main() {
  const token = process.env.AGENT_OFFICE_TOKEN
  if (!token) return // not configured: stay silent
  const raw = await readStdin()
  if (!raw) return
  let body
  try {
    body = minimize(JSON.parse(raw), { project: process.env.AGENT_OFFICE_HIDE_PROJECT !== '1' })
  } catch {
    return
  }
  if (!body) return
  await fetch(process.env.AGENT_OFFICE_URL || URL_DEFAULT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Agent-Office-Token': token },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
}

const isMain = process.argv[1] && import.meta.url.endsWith(basename(process.argv[1]))
if (isMain) {
  main()
    .catch(() => {})
    .finally(() => process.exit(0))
}
