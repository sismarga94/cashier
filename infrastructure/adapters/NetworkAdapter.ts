// ============================================================
// NetworkAdapter — INetworkAdapter implementation
// Uses Capacitor Network plugin on Android; falls back to
// navigator.onLine in browser environments.
// ============================================================
import type { INetworkAdapter } from '~/domain/interfaces/index'

export class NetworkAdapter implements INetworkAdapter {
  async isConnected(): Promise<boolean> {
    // Try Capacitor Network plugin (Android / iOS)
    try {
      const { Network } = await import('@capacitor/network')
      const status = await Network.getStatus()
      return status.connected
    } catch {
      // Not available in browser — fall back to navigator.onLine
    }

    return typeof navigator !== 'undefined' ? navigator.onLine : true
  }

  onConnectionChange(callback: (connected: boolean) => void): () => void {
    // Capacitor plugin listener
    let capacitorHandle: { remove: () => void } | null = null

    // Try attaching native listener
    ;(async () => {
      try {
        const { Network } = await import('@capacitor/network')
        const handle = await Network.addListener('networkStatusChange', (status) => {
          callback(status.connected)
        })
        capacitorHandle = handle
      } catch {
        // Not available — use browser events instead
        const onOnline  = () => callback(true)
        const onOffline = () => callback(false)
        window.addEventListener('online',  onOnline)
        window.addEventListener('offline', onOffline)
        // Return cleanup via closures — see teardown below
        capacitorHandle = {
          remove: () => {
            window.removeEventListener('online',  onOnline)
            window.removeEventListener('offline', onOffline)
          },
        }
      }
    })()

    // Return teardown function
    return () => {
      capacitorHandle?.remove()
    }
  }
}
