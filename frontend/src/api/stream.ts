import type { Activity, Agent, ConnectionState } from '../types'

export interface StreamHandlers {
  onAgent: (agent: Agent) => void
  onActivity: (activity: Activity) => void
  onState: (state: ConnectionState) => void
  /** Called after every (re)connection so the caller can resync what it missed while offline. */
  onReady: () => void
}

const MAX_BACKOFF_MS = 30_000

/**
 * Live office updates over Server-Sent Events. EventSource reconnects by itself on a dropped
 * connection, but gives up for good on an HTTP error (e.g. 503 when the server is full or the
 * backend is down), so we add our own backoff on top. Returns a function that closes the stream.
 */
export function openStream(handlers: StreamHandlers, url = '/api/stream'): () => void {
  let source: EventSource | null = null
  let retry: ReturnType<typeof setTimeout> | undefined
  let attempt = 0
  let closed = false

  const parse = <T>(event: MessageEvent<string>): T | null => {
    try {
      return JSON.parse(event.data) as T
    } catch {
      return null
    }
  }

  const connect = () => {
    if (closed) return
    handlers.onState(attempt === 0 ? 'connecting' : 'reconnecting')
    source = new EventSource(url)
    source.addEventListener('ready', () => {
      attempt = 0
      handlers.onState('live')
      handlers.onReady()
    })
    source.addEventListener('agent', (e) => {
      const agent = parse<Agent>(e as MessageEvent<string>)
      if (agent) handlers.onAgent(agent)
    })
    source.addEventListener('activity', (e) => {
      const activity = parse<Activity>(e as MessageEvent<string>)
      if (activity) handlers.onActivity(activity)
    })
    source.onerror = () => {
      if (closed) return
      if (source?.readyState === EventSource.CONNECTING) {
        handlers.onState('reconnecting') // the browser is already retrying
        return
      }
      source?.close()
      attempt += 1
      handlers.onState('offline')
      retry = setTimeout(connect, backoff(attempt))
    }
  }

  connect()
  return () => {
    closed = true
    clearTimeout(retry)
    source?.close()
  }
}

/** Exponential backoff with jitter so many open tabs do not hammer a restarting server together. */
export function backoff(attempt: number, random: () => number = Math.random): number {
  const base = Math.min(MAX_BACKOFF_MS, 1000 * 2 ** Math.max(0, attempt - 1))
  return Math.round(base / 2 + random() * (base / 2))
}
