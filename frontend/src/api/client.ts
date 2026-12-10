import type { Activity, Department } from '../types'

export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

async function getJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(path, { headers: { Accept: 'application/json' }, signal })
  if (!res.ok) throw new ApiError(res.status, `${path} → HTTP ${res.status}`)
  return (await res.json()) as T
}

export const fetchDepartments = (signal?: AbortSignal) => getJson<Department[]>('/api/departments', signal)

export const fetchActivity = (limit = 40, signal?: AbortSignal) =>
  getJson<Activity[]>(`/api/activity?limit=${limit}`, signal)
