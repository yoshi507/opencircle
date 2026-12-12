// Browser-side web-push subscription flow. Talks to /api/push/* so the
// VAPID public key comes from the server at runtime (no rebuild needed
// when keys are first added, just a redeploy for the env change itself).

import { urlBase64ToUint8Array } from "@/lib/push-utils";

export type PushState =
  | "unsupported"
  | "not-configured"
  | "denied"
  | "subscribed"
  | "unsubscribed"
  | "error";

export function isPushSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

async function getRegistration(): Promise<ServiceWorkerRegistration> {
  const existing = await navigator.serviceWorker.getRegistration("/");
  if (existing) return existing;
  return navigator.serviceWorker.register("/sw.js");
}

export async function fetchPushConfig(): Promise<{
  configured: boolean;
  publicKey: string | null;
}> {
  const res = await fetch("/api/push/config", { cache: "no-store" });
  if (!res.ok) return { configured: false, publicKey: null };
  return res.json();
}

export async function getPushState(): Promise<PushState> {
  if (!isPushSupported()) return "unsupported";
  if (Notification.permission === "denied") return "denied";
  try {
    const config = await fetchPushConfig();
    if (!config.configured || !config.publicKey) return "not-configured";
    const registration = await getRegistration();
    const subscription = await registration.pushManager.getSubscription();
    return subscription ? "subscribed" : "unsubscribed";
  } catch {
    return "error";
  }
}

/**
 * Ask for permission, subscribe with the server's VAPID key and store the
 * subscription server-side. Throws with a user-readable message on failure.
 */
export async function subscribeToPush(): Promise<void> {
  if (!isPushSupported()) {
    throw new Error("Push notifications are not supported in this browser.");
  }
  const config = await fetchPushConfig();
  if (!config.configured || !config.publicKey) {
    throw new Error(
      "Push is not configured on the server yet (VAPID keys missing)."
    );
  }
  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    throw new Error("Notification permission was not granted.");
  }
  const registration = await getRegistration();
  await navigator.serviceWorker.ready;
  let subscription = await registration.pushManager.getSubscription();
  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(
        config.publicKey
      ) as BufferSource,
    });
  }
  const res = await fetch("/api/push/subscribe", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(subscription.toJSON()),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(
      data.error || "Could not save the push subscription on the server."
    );
  }
}

export async function unsubscribeFromPush(): Promise<void> {
  if (!isPushSupported()) return;
  const registration = await getRegistration();
  const subscription = await registration.pushManager.getSubscription();
  if (subscription) {
    await fetch("/api/push/subscribe", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ endpoint: subscription.endpoint }),
    }).catch(() => {});
    await subscription.unsubscribe().catch(() => {});
  }
}

export async function sendTestPush(): Promise<{ sent: number }> {
  const res = await fetch("/api/push/test", { method: "POST" });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || "Test push failed.");
  }
  return data;
}
