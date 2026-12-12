import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { validateSubscription } from "@/lib/push-utils";
import { getServiceClient } from "@/lib/push-server";

export const dynamic = "force-dynamic";

// Store (or refresh) the signed-in user's push subscription. RLS on
// push_subscriptions only allows rows owned by auth.uid().
export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const subscription = validateSubscription(body);
  if (!subscription) {
    return NextResponse.json(
      { error: "Invalid push subscription." },
      { status: 400 }
    );
  }

  const { error } = await supabase.from("push_subscriptions").upsert(
    {
      user_id: user.id,
      endpoint: subscription.endpoint,
      p256dh: subscription.keys.p256dh,
      auth: subscription.keys.auth,
      user_agent: request.headers.get("user-agent")?.slice(0, 300) ?? null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "endpoint" }
  );

  if (error) {
    // Shared device where this endpoint still belongs to the previous
    // account: RLS blocks the reassignment, so retry with the service
    // client when available (possessing the endpoint proves the device).
    const service = getServiceClient();
    if (service) {
      const retry = await service.from("push_subscriptions").upsert(
        {
          user_id: user.id,
          endpoint: subscription.endpoint,
          p256dh: subscription.keys.p256dh,
          auth: subscription.keys.auth,
          user_agent:
            request.headers.get("user-agent")?.slice(0, 300) ?? null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "endpoint" }
      );
      if (!retry.error) return NextResponse.json({ ok: true });
    }
    const hint = /push_subscriptions|relation|does not exist/i.test(
      error.message
    )
      ? " Run supabase/migrations/015_push_subscriptions.sql in the Supabase SQL editor."
      : "";
    return NextResponse.json(
      { error: `Could not save subscription.${hint}` },
      { status: 500 }
    );
  }
  return NextResponse.json({ ok: true });
}

// Remove the signed-in user's subscription for this endpoint.
export async function DELETE(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }
  const body = await request.json().catch(() => null);
  const endpoint =
    body && typeof body.endpoint === "string" ? body.endpoint : null;
  if (!endpoint) {
    return NextResponse.json({ error: "Missing endpoint." }, { status: 400 });
  }
  const { error } = await supabase
    .from("push_subscriptions")
    .delete()
    .eq("user_id", user.id)
    .eq("endpoint", endpoint);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
