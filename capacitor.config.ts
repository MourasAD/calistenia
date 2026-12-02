import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.ducks.calistenia',
  appName: 'Calistenia',
  webDir: 'dist',
  backgroundColor: '#0b0b0c',
  android: {
    // Los datos viven en el almacenamiento privado de la app (SQLite nativo).
    allowMixedContent: false,
  },
  plugins: {
    // Barras del sistema con íconos claros sobre fondo oscuro.
    SystemBars: {
      style: 'DARK',
    },
    CapacitorSQLite: {
      androidIsEncryption: false,
      androidBiometric: { biometricAuth: false },
    },
  },
};

export default config;
