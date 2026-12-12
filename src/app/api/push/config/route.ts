import { NextResponse } from "next/server";
import { getVapidPublicKey } from "@/lib/push-server";

export const dynamic = "force-dynamic";

// Public: the VAPID public key is safe to expose (it is sent to every
// browser that subscribes). Reports configured=false when the server has
// no VAPID keys yet so the UI can say so honestly instead of failing.
export async function GET() {
  const publicKey = getVapidPublicKey();
  return NextResponse.json(
    { configured: Boolean(publicKey), publicKey },
    { headers: { "Cache-Control": "no-store" } }
  );
}
