// ============================================================
// RemoteApiAdapter — ISyncAdapter implementation
// Communicates with an optional remote REST API for sync.
// All calls are guarded so a missing/slow server never
// crashes the local application.
// ============================================================
import type {
  ISyncAdapter,
  SyncRecord,
  SyncBatchResult,
  SyncDownloadResult,
} from '~/domain/interfaces/index'

export interface RemoteApiConfig {
  baseUrl: string
  /** Request timeout in milliseconds (default: 10 000) */
  timeoutMs?: number
  /** Optional bearer token for API authentication */
  apiKey?: string
}

export class RemoteApiAdapter implements ISyncAdapter {
  private readonly baseUrl: string
  private readonly timeoutMs: number
  private readonly apiKey: string

  constructor(config: RemoteApiConfig) {
    // Normalize — strip trailing slash
    this.baseUrl   = config.baseUrl.replace(/\/$/, '')
    this.timeoutMs = config.timeoutMs ?? 10_000
    this.apiKey    = config.apiKey ?? ''
  }

  // ----------------------------------------------------------
  // ISyncAdapter implementation
  // ----------------------------------------------------------

  async uploadBatch(records: SyncRecord[]): Promise<SyncBatchResult> {
    const response = await this.post<SyncBatchResult>('/sync/upload', { records })
    return response
  }

  async downloadUpdates(since: string): Promise<SyncDownloadResult> {
    const response = await this.get<SyncDownloadResult>(`/sync/download?since=${encodeURIComponent(since)}`)
    return response
  }

  async testConnection(): Promise<boolean> {
    try {
      await this.get<{ ok: boolean }>('/sync/ping')
      return true
    } catch {
      return false
    }
  }

  // ----------------------------------------------------------
  // HTTP helpers
  // ----------------------------------------------------------

  private buildHeaders(): HeadersInit {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'Accept':       'application/json',
    }
    if (this.apiKey) {
      headers['Authorization'] = `Bearer ${this.apiKey}`
    }
    return headers
  }

  private async get<T>(path: string): Promise<T> {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), this.timeoutMs)

    try {
      const response = await fetch(`${this.baseUrl}${path}`, {
        method:  'GET',
        headers: this.buildHeaders(),
        signal:  controller.signal,
      })

      if (!response.ok) {
        throw new Error(`[RemoteApi] GET ${path} failed: ${response.status} ${response.statusText}`)
      }

      return (await response.json()) as T
    } finally {
      clearTimeout(timer)
    }
  }

  private async post<T>(path: string, body: unknown): Promise<T> {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), this.timeoutMs)

    try {
      const response = await fetch(`${this.baseUrl}${path}`, {
        method:  'POST',
        headers: this.buildHeaders(),
        body:    JSON.stringify(body),
        signal:  controller.signal,
      })

      if (!response.ok) {
        const text = await response.text().catch(() => '')
        throw new Error(`[RemoteApi] POST ${path} failed: ${response.status} ${response.statusText} — ${text}`)
      }

      return (await response.json()) as T
    } finally {
      clearTimeout(timer)
    }
  }
}
