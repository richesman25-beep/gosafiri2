import { useSyncExternalStore } from "react";

const query = "(max-width: 767px)";

export function useIsMobile() {
  return useSyncExternalStore((callback) => {
    const media = window.matchMedia(query);
    media.addEventListener("change", callback);
    return () => media.removeEventListener("change", callback);
  }, () => window.matchMedia(query).matches);
}
