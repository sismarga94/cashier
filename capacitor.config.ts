import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.restaurant.pos',
  appName: 'Restaurant POS',
  webDir: '.output/public',
  bundledWebRuntime: false,
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
  plugins: {
    CapacitorSQLite: {
      iosDatabaseLocation: 'Library/CapacitorDatabase',
      iosIsEncryption: false,
      iosKeychainPrefix: 'restaurant-pos',
      androidIsEncryption: false,
    },
    Preferences: {
      group: 'RestaurantPOS',
    },
  },
  server: {
    // For local development only — remove for production build
    // androidScheme: 'https',
  },
}

export default config
