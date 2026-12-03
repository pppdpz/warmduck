declare global {
  interface Window {
    umami?: {
      track: (event: string, data?: Record<string, string | number | boolean>) => void;
    };
    clarity?: (command: string, ...args: unknown[]) => void;
  }
}

export function trackEvent(
  event: string,
  data?: Record<string, string | number | boolean>
): void {
  if (typeof window === "undefined") return;
  try {
    if (window.umami && typeof window.umami.track === "function") {
      window.umami.track(event, data);
    }
    if (typeof window.clarity === "function") {
      window.clarity("event", event);
    }
  } catch {
    // Ignore analytics runtime errors
  }
}
