import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getVapidConfig, sendPushToUsers } from "@/lib/push-server";

export const dynamic = "force-dynamic";

// Send a test notification to the signed-in user's own devices.
export async function POST() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }
  if (!getVapidConfig()) {
    return NextResponse.json(
      {
        error:
          "Push is not configured on the server (VAPID_PUBLIC / VAPID_PRIVATE missing).",
      },
      { status: 503 }
    );
  }
  const result = await sendPushToUsers([user.id], {
    title: "OpenCircle test",
    body: "Push notifications are working on this device.",
    url: "/app/settings",
    tag: "opencircle-test",
  });
  if (result.skipped === "push-not-configured") {
    return NextResponse.json(
      {
        error:
          "Push sending is not configured (SB_SERVICE service-role key missing).",
      },
      { status: 503 }
    );
  }
  if (result.sent === 0) {
    return NextResponse.json(
      {
        error:
          "No active subscription found for your account. Enable notifications first.",
      },
      { status: 404 }
    );
  }
  return NextResponse.json({ ok: true, sent: result.sent });
}
