/**
 * Native device helpers with web fallbacks.
 * Uses the Capacitor bridge when the hosted exchange is opened inside the HaulSmart app.
 */

function plugins() {
  if (typeof window === "undefined") return {};
  return window.Capacitor?.Plugins || {};
}

export function isNativeApp() {
  if (typeof window === "undefined") return false;
  return Boolean(window.Capacitor?.isNativePlatform?.()) || String(window.navigator?.userAgent || "").includes("HaulSmartNative");
}

export function nativePlatform() {
  if (typeof window === "undefined") return "web";
  return window.Capacitor?.getPlatform?.() || "web";
}

function pickFile({ capture = false, accept = "image/*" } = {}) {
  return new Promise((resolve, reject) => {
    if (typeof document === "undefined") {
      reject(new Error("Camera capture is only available in the browser."));
      return;
    }
    const input = document.createElement("input");
    input.type = "file";
    input.accept = accept;
    if (capture) input.setAttribute("capture", "environment");
    input.onchange = () => {
      const file = input.files && input.files[0];
      if (!file) {
        reject(new Error("No photo selected."));
        return;
      }
      const reader = new FileReader();
      reader.onload = () =>
        resolve({
          source: "web",
          filename: file.name,
          mimeType: file.type || "image/jpeg",
          dataUrl: String(reader.result || ""),
          webPath: String(reader.result || ""),
        });
      reader.onerror = () => reject(new Error("Could not read the selected photo."));
      reader.readAsDataURL(file);
    };
    input.click();
  });
}

/**
 * Snap a compliance or CMR/POD photo. Capacitor Camera on device, HTML capture on web.
 * @param {{ source?: "camera"|"photos"|"prompt" }} [options]
 */
export async function captureDocumentPhoto(options = {}) {
  const Camera = plugins().Camera;
  if (Camera?.getPhoto) {
    const source = options.source === "photos" ? "PHOTOS" : options.source === "prompt" ? "PROMPT" : "CAMERA";
    const photo = await Camera.getPhoto({
      quality: 82,
      allowEditing: false,
      resultType: "dataUrl",
      source,
      saveToGallery: false,
      correctOrientation: true,
    });
    return {
      source: "capacitor",
      filename: `haulsmart-${Date.now()}.${photo.format || "jpeg"}`,
      mimeType: `image/${photo.format || "jpeg"}`,
      dataUrl: photo.dataUrl || photo.webPath || "",
      webPath: photo.webPath || photo.dataUrl || "",
    };
  }
  return pickFile({ capture: options.source !== "photos" });
}

/**
 * Current GPS fix. Capacitor Geolocation on device, browser Geolocation on web.
 * @param {{ timeoutMs?: number }} [options]
 */
export async function readCurrentPosition(options = {}) {
  const Geolocation = plugins().Geolocation;
  if (Geolocation?.getCurrentPosition) {
    const position = await Geolocation.getCurrentPosition({
      enableHighAccuracy: true,
      timeout: options.timeoutMs || 15000,
    });
    return normalizePosition(position, "capacitor");
  }
  if (typeof navigator === "undefined" || !navigator.geolocation) {
    throw new Error("Location is not available on this device.");
  }
  const position = await new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      timeout: options.timeoutMs || 15000,
      maximumAge: 5000,
    });
  });
  return normalizePosition(position, "web");
}

function normalizePosition(position, source) {
  const coords = position?.coords || {};
  return {
    source,
    lat: Number(coords.latitude),
    lon: Number(coords.longitude),
    accuracy: coords.accuracy == null ? null : Number(coords.accuracy),
    heading: coords.heading == null || Number.isNaN(coords.heading) ? null : Number(coords.heading),
    speed: coords.speed == null || Number.isNaN(coords.speed) ? null : Number(coords.speed),
    recordedAt: new Date(position?.timestamp || Date.now()).toISOString(),
  };
}

/**
 * Register for push notifications when the native plugin is present.
 * @param {{ onToken?: (token: string) => void, onNotification?: (payload: object) => void }} [handlers]
 */
export async function registerPushNotifications(handlers = {}) {
  const Push = plugins().PushNotifications;
  if (!Push?.requestPermissions) {
    if (typeof Notification !== "undefined" && Notification.requestPermission) {
      const permission = await Notification.requestPermission();
      return { source: "web", permission, token: permission === "granted" ? `web-${Date.now()}` : "" };
    }
    return { source: "web", permission: "unsupported", token: "" };
  }
  const permission = await Push.requestPermissions();
  if (permission.receive !== "granted") {
    return { source: "capacitor", permission: permission.receive, token: "" };
  }
  await Push.register();
  return await new Promise((resolve) => {
    let settled = false;
    const finish = (result) => {
      if (settled) return;
      settled = true;
      resolve(result);
    };
    Push.addListener("registration", (token) => {
      const value = token?.value || "";
      handlers.onToken?.(value);
      finish({ source: "capacitor", permission: "granted", token: value });
    });
    Push.addListener("registrationError", () => {
      finish({ source: "capacitor", permission: "granted", token: "" });
    });
    Push.addListener("pushNotificationReceived", (notification) => {
      handlers.onNotification?.(notification);
    });
    setTimeout(() => finish({ source: "capacitor", permission: "granted", token: "" }), 8000);
  });
}

/**
 * Listen for haulsmart:// and https app links.
 * @param {(url: string) => void} onOpen
 */
export async function listenForDeepLinks(onOpen) {
  const App = plugins().App;
  if (!App?.addListener) return () => {};
  const handle = await App.addListener("appUrlOpen", (event) => {
    if (event?.url) onOpen(event.url);
  });
  return () => handle?.remove?.();
}
