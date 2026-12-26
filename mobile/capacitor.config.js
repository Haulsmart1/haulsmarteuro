const productionUrl = "https://www.haulsmart-europe.com/exchange/";
const serverUrl = (process.env.CAPACITOR_SERVER_URL || process.env.HAULSMART_MOBILE_URL || productionUrl).trim();

/** @type {import('@capacitor/cli').CapacitorConfig} */
const config = {
  appId: "com.silverlady.haulsmart",
  appName: "HaulSmart",
  webDir: "www",
  backgroundColor: "#101e35",
  server: {
    url: serverUrl,
    errorPath: "index.html",
    cleartext: serverUrl.startsWith("http://"),
    androidScheme: "https",
    allowNavigation: [
      "www.haulsmart-europe.com",
      "haulsmart-europe.com",
      "*.haulsmart-europe.com",
      "*.vercel.app",
      "localhost",
      "10.0.2.2",
    ],
  },
  plugins: {
    SplashScreen: {
      launchAutoHide: true,
      backgroundColor: "#101e35",
      showSpinner: false,
    },
    PushNotifications: {
      presentationOptions: ["badge", "sound", "alert"],
    },
  },
  ios: {
    contentInset: "automatic",
    scheme: "HaulSmart",
  },
  android: {
    allowMixedContent: serverUrl.startsWith("http://"),
  },
};

module.exports = config;
