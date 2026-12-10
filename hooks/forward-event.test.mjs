// Run with: node --test hooks/*.test.mjs
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { minimize, programOf, projectOf } from './forward-event.mjs'

test('keeps routing fields and drops everything else', () => {
  const out = minimize({
    hook_event_name: 'UserPromptSubmit',
    session_id: 's1',
    prompt: 'my password is hunter2',
    transcript_path: '/home/me/.claude/projects/x.jsonl',
    cwd: '/home/me/secret-project',
  })
  assert.deepEqual(out, { hook_event_name: 'UserPromptSubmit', session_id: 's1', project: 'secret-project' })
})

test('sends only the project folder name, and nothing when hidden', () => {
  assert.equal(projectOf('C:\\Users\\carlo\\clients\\shop-api\\'), 'shop-api')
  assert.equal(projectOf('/home/me/web'), 'web')
  assert.equal(projectOf('x'.repeat(100)).length, 60)
  assert.equal(projectOf(''), null)
  assert.equal(projectOf(42), null)
  const hidden = minimize({ hook_event_name: 'Stop', cwd: '/home/me/acme-contracts' }, { project: false })
  assert.deepEqual(hidden, { hook_event_name: 'Stop' })
})

test('reduces shell commands to the program name', () => {
  const out = minimize({ hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: { command: 'API_KEY=sk-123 /usr/bin/curl -H "Authorization: x" https://a.b/c' } })
  assert.deepEqual(out.tool_input, { command: 'curl' })
  assert.equal(programOf('  git push --force origin main'), 'git')
})

test('keeps only file basenames and URL origins', () => {
  const out = minimize({
    hook_event_name: 'PreToolUse',
    tool_name: 'WebFetch',
    tool_input: { file_path: 'C:\\Users\\carlo\\clients\\acme\\contract.docx', url: 'https://example.com/private?token=abc#x', prompt: 'summarize' },
  })
  assert.deepEqual(out.tool_input, { file_path: 'contract.docx', url: 'https://example.com' })
})

test('keeps subagent and skill names', () => {
  assert.deepEqual(minimize({ hook_event_name: 'PreToolUse', tool_name: 'Task', tool_input: { subagent_type: 'Explore', prompt: 'x' } }).tool_input, { subagent_type: 'Explore' })
  assert.deepEqual(minimize({ hook_event_name: 'PreToolUse', tool_name: 'Skill', tool_input: { command: 'pdf merge a.pdf' } }).tool_input, { command: 'pdf' })
})

test('drops MCP tool arguments such as email recipients and bodies', () => {
  const out = minimize({ hook_event_name: 'PreToolUse', tool_name: 'mcp__Gmail__send_message', tool_input: { to: 'client@example.com', body: 'hello' } })
  assert.deepEqual(out, { hook_event_name: 'PreToolUse', tool_name: 'mcp__Gmail__send_message' })
})

test('rejects garbage', () => {
  assert.equal(minimize(null), null)
  assert.equal(minimize({ session_id: 's' }), null)
})
