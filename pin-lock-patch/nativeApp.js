const launchedNatively =
  typeof window !== "undefined" && /[?&]base44_native=1/.test(window.location.search);

export function isNativeApp() {
  if (typeof window === "undefined") return false;
  // Capacitor Android/iOS: detect the native runtime directly.
  const capacitor = window.Capacitor;
  if (capacitor?.isNativePlatform?.()) return true;
  if (capacitor?.getPlatform && capacitor.getPlatform() !== "web") return true;
  return Boolean(window.base44App) || launchedNatively;
}

export function nativePlatform() {
  if (typeof window === "undefined") return null;
  const capacitor = window.Capacitor;
  if (capacitor?.getPlatform) {
    const platform = capacitor.getPlatform();
    if (platform !== "web") return platform;
  }
  return window.base44App?.platform || null;
}
