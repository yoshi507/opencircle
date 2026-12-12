// Server-only web-push sending. Import this only from server actions and
// route handlers — it reads the VAPID private key and the Supabase
// service-role key from the environment.
//
// Graceful degradation is deliberate: when VAPID keys or the service-role
// key are not configured, every function here reports "not configured"
// instead of throwing, so messaging keeps working without push.
//
// Env vars (short names match the existing SB_*/LK_* convention; the
// standard long names are accepted too):
//   VAPID_PUBLIC   / VAPID_PUBLIC_KEY    — public key, safe to expose
//   VAPID_PRIVATE  / VAPID_PRIVATE_KEY   — private key, server only
//   VAPID_SUBJECT                        — "mailto:you@example.com"
//   SB_SERVICE     / SUPABASE_SERVICE_ROLE_KEY — service-role key, server
//     only. Needed to read other users' push_subscriptions rows (RLS only
//     lets a user see their own) and to prune expired subscriptions.

import * as webpush from "web-push";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import {
  buildPushPayload,
  isExpiredSubscriptionStatus,
  type PushPayload,
} from "@/lib/push-utils";

export interface VapidConfig {
  publicKey: string;
  privateKey: string;
  subject: string;
}

export function getVapidConfig(
  env: Record<string, string | undefined> = process.env
): VapidConfig | null {
  const publicKey = env.VAPID_PUBLIC || env.VAPID_PUBLIC_KEY || "";
  const privateKey = env.VAPID_PRIVATE || env.VAPID_PRIVATE_KEY || "";
  if (!publicKey || !privateKey) return null;
  const subject = env.VAPID_SUBJECT || "mailto:admin@opencircle.app";
  return { publicKey, privateKey, subject };
}

export function getVapidPublicKey(): string | null {
  return getVapidConfig()?.publicKey ?? null;
}

export function getServiceClient() {
  const url = process.env.SB_URL || process.env.NEXT_PUBLIC_SB_URL;
  const serviceKey =
    process.env.SB_SERVICE || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;
  return createSupabaseClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export interface SendPushResult {
  sent: number;
  pruned: number;
  skipped: string | null;
}

const NOT_CONFIGURED: SendPushResult = {
  sent: 0,
  pruned: 0,
  skipped: "push-not-configured",
};

/**
 * Send a push notification to every subscription belonging to the given
 * users. Never throws; expired subscriptions (404/410) are deleted.
 */
export async function sendPushToUsers(
  userIds: string[],
  payloadInput: { title?: string; body?: string; url?: string; tag?: string }
): Promise<SendPushResult> {
  const recipients = [...new Set(userIds.filter(Boolean))];
  if (recipients.length === 0) return { sent: 0, pruned: 0, skipped: null };

  const vapid = getVapidConfig();
  const supabase = getServiceClient();
  if (!vapid || !supabase) return NOT_CONFIGURED;

  const payload: PushPayload = buildPushPayload(payloadInput);

  let rows: Array<{
    id: string;
    endpoint: string;
    p256dh: string;
    auth: string;
  }> | null = null;
  try {
    const { data, error } = await supabase
      .from("push_subscriptions")
      .select("id, endpoint, p256dh, auth")
      .in("user_id", recipients.slice(0, 500));
    if (error) {
      // Table missing (migration 015 not run yet) or similar: stay quiet
      // in the message path, the settings UI surfaces configuration state.
      console.error("push: subscription lookup failed", error.message);
      return { sent: 0, pruned: 0, skipped: "subscription-lookup-failed" };
    }
    rows = data;
  } catch (e) {
    console.error("push: subscription lookup threw", e);
    return { sent: 0, pruned: 0, skipped: "subscription-lookup-failed" };
  }

  if (!rows?.length) return { sent: 0, pruned: 0, skipped: null };

  webpush.setVapidDetails(vapid.subject, vapid.publicKey, vapid.privateKey);
  const body = JSON.stringify(payload);
  let sent = 0;
  const expiredIds: string[] = [];

  await Promise.allSettled(
    rows.map(async (row) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: row.endpoint,
            keys: { p256dh: row.p256dh, auth: row.auth },
          },
          body,
          { TTL: 60 * 60 * 24, urgency: "high" }
        );
        sent += 1;
      } catch (e) {
        const status = (e as { statusCode?: number })?.statusCode;
        if (status && isExpiredSubscriptionStatus(status)) {
          expiredIds.push(row.id);
        } else {
          console.error("push: send failed", status ?? e);
        }
      }
    })
  );

  let pruned = 0;
  if (expiredIds.length) {
    const { error } = await supabase
      .from("push_subscriptions")
      .delete()
      .in("id", expiredIds);
    if (!error) pruned = expiredIds.length;
  }

  return { sent, pruned, skipped: null };
}
