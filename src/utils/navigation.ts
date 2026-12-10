import type { Router } from "expo-router";

export function safeGoBack(router: Router, fallbackHref: string = "/"): void {
  if (router.canGoBack()) {
    router.back();
    return;
  }
  router.replace(fallbackHref as never);
}
