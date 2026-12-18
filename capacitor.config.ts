import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.myrecipestogether.app',
  appName: 'My Recipes Together',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  plugins: {
    App: {
      // Enable back button handling
    },
  },
};

export default config;