// Pure web-push helpers shared by the browser client, the API routes and
// the service-worker payload format. No env access and no I/O here so the
// logic can be unit-tested directly (see tests/push-utils.test.ts).

export interface PushSubscriptionKeys {
  p256dh: string;
  auth: string;
}

export interface PushSubscriptionInput {
  endpoint: string;
  keys: PushSubscriptionKeys;
}

export interface PushPayload {
  title: string;
  body: string;
  url: string;
  tag?: string;
}

export const DEFAULT_PUSH_TITLE = "OpenCircle";
export const DEFAULT_PUSH_URL = "/app";
const MAX_BODY_LENGTH = 180;
const MAX_TITLE_LENGTH = 80;

/** Convert a base64url VAPID public key to the Uint8Array PushManager wants. */
export function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding)
    .replace(/-/g, "+")
    .replace(/_/g, "/");
  const raw =
    typeof atob === "function"
      ? atob(base64)
      : Buffer.from(base64, "base64").toString("binary");
  const output = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) {
    output[i] = raw.charCodeAt(i);
  }
  return output;
}

function isBase64Url(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length >= 8 &&
    /^[A-Za-z0-9_-]+={0,2}$/.test(value)
  );
}

/**
 * Validate a subscription object coming from PushManager.toJSON().
 * Returns a normalised copy, or null when it is not usable.
 */
export function validateSubscription(
  input: unknown
): PushSubscriptionInput | null {
  if (!input || typeof input !== "object") return null;
  const sub = input as Record<string, unknown>;
  const endpoint = sub.endpoint;
  if (typeof endpoint !== "string" || endpoint.length > 2048) return null;
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    return null;
  }
  // Push endpoints are always HTTPS on a real push service.
  if (url.protocol !== "https:") return null;

  const keys = sub.keys as Record<string, unknown> | undefined;
  if (!keys || typeof keys !== "object") return null;
  if (!isBase64Url(keys.p256dh) || !isBase64Url(keys.auth)) return null;
  // p256dh is an uncompressed P-256 point: 65 bytes -> 87 base64url chars.
  // auth is a 16-byte secret -> 22 base64url chars. Accept small variance
  // for padding differences but reject obviously bogus keys.
  const p256dh = (keys.p256dh as string).replace(/=+$/, "");
  const auth = (keys.auth as string).replace(/=+$/, "");
  if (p256dh.length < 80 || p256dh.length > 100) return null;
  if (auth.length < 16 || auth.length > 32) return null;

  return { endpoint, keys: { p256dh, auth } };
}

export function truncate(text: string, max: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 1).trimEnd()}…`;
}

/** Build the JSON payload the service worker receives in its push event. */
export function buildPushPayload(input: {
  title?: string;
  body?: string;
  url?: string;
  tag?: string;
}): PushPayload {
  const url =
    typeof input.url === "string" && input.url.startsWith("/")
      ? input.url
      : DEFAULT_PUSH_URL;
  return {
    title: truncate(input.title || DEFAULT_PUSH_TITLE, MAX_TITLE_LENGTH),
    body: truncate(input.body || "You have a new message", MAX_BODY_LENGTH),
    url,
    ...(input.tag ? { tag: truncate(input.tag, 64) } : {}),
  };
}

/** Parse a push-event payload (service worker side); never throws. */
export function parsePushPayload(raw: unknown): PushPayload {
  if (typeof raw === "string") {
    try {
      return parsePushPayload(JSON.parse(raw));
    } catch {
      return buildPushPayload({ body: raw });
    }
  }
  if (raw && typeof raw === "object") {
    const data = raw as Record<string, unknown>;
    return buildPushPayload({
      title: typeof data.title === "string" ? data.title : undefined,
      body: typeof data.body === "string" ? data.body : undefined,
      url: typeof data.url === "string" ? data.url : undefined,
      tag: typeof data.tag === "string" ? data.tag : undefined,
    });
  }
  return buildPushPayload({});
}

/** Push services return 404/410 for subscriptions that are gone for good. */
export function isExpiredSubscriptionStatus(status: number): boolean {
  return status === 404 || status === 410;
}

/** Extract @usernames mentioned in a message (lower-cased, de-duplicated). */
export function extractMentions(content: string): string[] {
  const found = new Set<string>();
  const pattern = /(?:^|\s)@([A-Za-z0-9_.-]{2,32})/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(content)) !== null) {
    found.add(match[1].toLowerCase());
  }
  return [...found];
}
