import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.pacefern.app",
  appName: "Pacefern",
  webDir: "public",
  server: {
    // Load the live Next.js app. Server routes, middleware and Supabase
    // cookie sessions stay on pacefern.vercel.app.
    url: "https://pacefern.vercel.app",
    cleartext: false,
    androidScheme: "https",
    allowNavigation: ["pacefern.vercel.app"],
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 900,
      launchAutoHide: true,
      backgroundColor: "#08090d",
      androidScaleType: "CENTER_CROP",
      showSpinner: false,
      splashFullScreen: false,
      splashImmersive: false,
    },
  },
};

export default config;
