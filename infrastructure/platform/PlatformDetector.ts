// ============================================================
// Platform Detector
// Determines whether we are running inside Capacitor (Android)
// or a plain browser. All infrastructure adapters use this
// to select the correct implementation.
// ============================================================

export type Platform = 'android' | 'web'

class PlatformDetector {
  private _platform: Platform | null = null

  detect(): Platform {
    if (this._platform) return this._platform

    // Capacitor sets window.Capacitor when running as a native app
    if (typeof window !== 'undefined' && (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.()) {
      this._platform = 'android'
    } else {
      this._platform = 'web'
    }

    return this._platform
  }

  isAndroid(): boolean {
    return this.detect() === 'android'
  }

  isWeb(): boolean {
    return this.detect() === 'web'
  }
}

// Singleton — shared across the entire app
export const platformDetector = new PlatformDetector()
