"use client";

import { useEffect, useState } from "react";
import { Bell, BellOff, Loader2, Send } from "lucide-react";
import {
  getPushState,
  sendTestPush,
  subscribeToPush,
  unsubscribeFromPush,
  type PushState,
} from "@/lib/push-client";

const STATE_TEXT: Record<PushState, string> = {
  unsupported:
    "This browser does not support web push. On iPhone/iPad, add OpenCircle to the Home Screen first (iOS 16.4+).",
  "not-configured":
    "Push is not configured on the server yet (VAPID keys missing) — notifications cannot be enabled until the owner adds them.",
  denied:
    "Notifications are blocked for this site in your browser settings. Allow them there, then reload.",
  subscribed: "Push notifications are on for this device.",
  unsubscribed:
    "Get notified about DMs and @mentions even when OpenCircle is closed.",
  error: "Could not check notification status. Reload to try again.",
};

export function PushSettings() {
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getPushState().then(setState);
  }, []);

  async function run(action: () => Promise<void>, done: string) {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await action();
      setMessage(done);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setState(await getPushState());
      setBusy(false);
    }
  }

  return (
    <div className="p-4 rounded-xl border border-border bg-card space-y-3">
      <h3 className="font-medium flex items-center gap-2">
        {state === "subscribed" ? (
          <Bell className="w-4 h-4" />
        ) : (
          <BellOff className="w-4 h-4" />
        )}
        Push notifications
      </h3>
      <p className="text-sm text-muted-foreground">
        {state ? STATE_TEXT[state] : "Checking notification status…"}
      </p>
      {error && <p className="text-sm text-destructive">{error}</p>}
      {message && <p className="text-sm text-green-500">{message}</p>}
      <div className="flex flex-wrap gap-2">
        {state === "unsubscribed" && (
          <button
            onClick={() =>
              run(subscribeToPush, "Notifications enabled on this device.")
            }
            disabled={busy}
            className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium disabled:opacity-50"
          >
            {busy && <Loader2 className="w-4 h-4 animate-spin" />}
            Enable notifications
          </button>
        )}
        {state === "subscribed" && (
          <>
            <button
              onClick={() =>
                run(async () => {
                  const { sent } = await sendTestPush();
                  if (sent < 1) throw new Error("No device received it.");
                }, "Test notification sent.")
              }
              disabled={busy}
              className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium disabled:opacity-50"
            >
              {busy ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
              Send test
            </button>
            <button
              onClick={() =>
                run(unsubscribeFromPush, "Notifications off on this device.")
              }
              disabled={busy}
              className="px-4 py-2 text-sm font-medium rounded-lg bg-destructive/10 text-destructive hover:bg-destructive/20 disabled:opacity-50"
            >
              Disable on this device
            </button>
          </>
        )}
      </div>
    </div>
  );
}
