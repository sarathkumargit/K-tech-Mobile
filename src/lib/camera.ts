// True when the browser can show a live camera (getUserMedia, HTTPS or localhost).
export function cameraSupported(): boolean {
  return (
    typeof navigator !== "undefined" &&
    typeof navigator.mediaDevices?.getUserMedia === "function" &&
    window.isSecureContext
  );
}
