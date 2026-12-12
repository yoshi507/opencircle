import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildPushPayload,
  extractMentions,
  isExpiredSubscriptionStatus,
  parsePushPayload,
  truncate,
  urlBase64ToUint8Array,
  validateSubscription,
} from "../src/lib/push-utils.ts";

// A real-shaped subscription (keys generated for this test only).
const VALID = {
  endpoint: "https://fcm.googleapis.com/fcm/send/abc123",
  expirationTime: null,
  keys: {
    p256dh:
      "BExampleP256dhKeyThatIsEightySevenCharsLongForTestingPurposesOnly0123456789abcdefg",
    auth: "dGVzdEF1dGhLZXkxMjM0NQ",
  },
};

test("urlBase64ToUint8Array decodes base64url without padding", () => {
  // "hello?" in base64url is aGVsbG8_ (contains the url-safe underscore)
  assert.deepEqual([...urlBase64ToUint8Array("aGVsbG8_")], [
    104, 101, 108, 108, 111, 63,
  ]);
  // A VAPID public key decodes to a 65-byte uncompressed P-256 point.
  const key =
    "BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U";
  const bytes = urlBase64ToUint8Array(key);
  assert.equal(bytes.length, 65);
  assert.equal(bytes[0], 0x04);
});

test("validateSubscription accepts a well-formed subscription", () => {
  const result = validateSubscription(VALID);
  assert.ok(result);
  assert.equal(result.endpoint, VALID.endpoint);
  assert.equal(result.keys.auth, VALID.keys.auth);
});

test("validateSubscription rejects junk", () => {
  assert.equal(validateSubscription(null), null);
  assert.equal(validateSubscription("nope"), null);
  assert.equal(validateSubscription({}), null);
  assert.equal(
    validateSubscription({ ...VALID, endpoint: "http://example.com/x" }),
    null
  );
  assert.equal(
    validateSubscription({ ...VALID, endpoint: "not a url" }),
    null
  );
  assert.equal(
    validateSubscription({ endpoint: VALID.endpoint, keys: {} }),
    null
  );
  assert.equal(
    validateSubscription({
      endpoint: VALID.endpoint,
      keys: { p256dh: "short", auth: VALID.keys.auth },
    }),
    null
  );
  assert.equal(
    validateSubscription({
      endpoint: VALID.endpoint,
      keys: { p256dh: VALID.keys.p256dh, auth: "!!not-base64!!" },
    }),
    null
  );
});

test("buildPushPayload applies defaults and only allows local urls", () => {
  assert.deepEqual(buildPushPayload({}), {
    title: "OpenCircle",
    body: "You have a new message",
    url: "/app",
  });
  assert.equal(
    buildPushPayload({ url: "https://evil.example/phish" }).url,
    "/app"
  );
  assert.equal(buildPushPayload({ url: "/app/dms/1" }).url, "/app/dms/1");
});

test("truncate caps long bodies with an ellipsis", () => {
  const long = "word ".repeat(100);
  const out = truncate(long, 180);
  assert.ok(out.length <= 180);
  assert.ok(out.endsWith("…"));
  assert.equal(truncate("  hi   there ", 180), "hi there");
});

test("parsePushPayload never throws and fills defaults", () => {
  assert.equal(parsePushPayload(null).title, "OpenCircle");
  assert.equal(parsePushPayload("plain text").body, "plain text");
  const parsed = parsePushPayload(
    JSON.stringify({ title: "Sam", body: "yo", url: "/app/dms/9" })
  );
  assert.deepEqual(parsed, { title: "Sam", body: "yo", url: "/app/dms/9" });
});

test("isExpiredSubscriptionStatus matches 404/410 only", () => {
  assert.equal(isExpiredSubscriptionStatus(404), true);
  assert.equal(isExpiredSubscriptionStatus(410), true);
  assert.equal(isExpiredSubscriptionStatus(201), false);
  assert.equal(isExpiredSubscriptionStatus(429), false);
  assert.equal(isExpiredSubscriptionStatus(500), false);
});

test("extractMentions finds, lower-cases and de-duplicates", () => {
  assert.deepEqual(extractMentions("hi @Sam and @sam, cc @alex_1!"), [
    "sam",
    "alex_1",
  ]);
  assert.deepEqual(extractMentions("email me at a@b.com"), []);
  assert.deepEqual(extractMentions("no mentions here"), []);
});
