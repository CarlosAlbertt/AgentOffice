import { STATUS_COLOR, STATUS_LABEL } from '../domain/status'
import type { AgentStatus } from '../types'

export function StatusDot({ status, withLabel = false }: { status: AgentStatus; withLabel?: boolean }) {
  return (
    <span className="status" style={{ ['--s' as string]: STATUS_COLOR[status] }}>
      <i className={status === 'WORKING' || status === 'WAITING' ? 'pulse' : undefined} />
      {withLabel ? STATUS_LABEL[status] : <span className="sr-only">{STATUS_LABEL[status]}</span>}
    </span>
  )
}
