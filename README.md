# OpenCircle

A free, modern community platform (Discord alternative) built with Next.js, Supabase, LiveKit and Vercel.

## Status

| Milestone | Focus | Status |
|-----------|--------|--------|
| 0 | Foundation, auth, shell | ✅ |
| 1 | Servers, channels, messages, DMs | ✅ |
| 2 | Invites, moderation, audit | ✅ |
| 3 | Voice / video (LiveKit) | ✅ |
| 4 | Search, threads, AI summaries | ✅ |
| 5 | Webhooks, security, launch | ✅ |

## Stack

- **Frontend**: Next.js 15 + TypeScript + Tailwind
- **Auth / DB / Realtime**: Supabase
- **Voice / video**: LiveKit
- **Hosting**: Vercel

## Environment variables (Vercel)

Use short names (one underscore) so mobile Vercel UI works:

| Key | Purpose |
|-----|----------|
| `SB_URL` | Supabase project URL |
| `SB_KEY` | Supabase anon key |
| `LK_URL` | LiveKit `wss://…` URL |
| `LK_KEY` | LiveKit API key |
| `LK_SECRET` | LiveKit API secret |
| `AI_KEY` | Optional OpenAI key for better channel summaries |
| `VAPID_PUBLIC` | Web push public key (see Push notifications below) |
| `VAPID_PRIVATE` | Web push private key — server secret, never commit |
| `VAPID_SUBJECT` | `mailto:you@example.com` contact for push services |
| `SB_SERVICE` | Supabase service-role key — server secret, used to send push |

## SQL migrations

Run in order in the Supabase SQL editor:

1. `001_initial_schema.sql`
2. `003_fix_rls_recursion.sql`
3. `004_invites_rls.sql`
4. `005_m1_m2_complete_rls.sql`
5. `006_dms_roles_rls.sql`
6. `007_discovery_rls.sql`
7. `008_threads_search.sql` (or just `parent_id` on messages)
8. `009_webhooks.sql`
9. `010_bots.sql` … `014_dm_messages_realtime.sql`
10. `015_push_subscriptions.sql` (web push)

## Security (launch checklist)

- RLS on all user data tables; membership checked before messages / voice tokens
- Secrets only in env vars (`LK_*`, `SB_*`) — never in client bundles except public URL/key
- Webhooks owner-only; secret returned once on create
- Voice tokens issued server-side after membership check
- Soft-delete messages; rate limit on client composer

## License

Built for real communities. Ship fewer features that work.

## Push notifications

Web push (DMs + @mentions) works once configured; without keys the app
runs normally and Settings → Push notifications honestly reports
"not configured". One-time setup:

1. Generate a VAPID key pair locally: `npm install && npm run vapid`
2. In Vercel → Project → Settings → Environment Variables (Production +
   Preview) add `VAPID_PUBLIC`, `VAPID_PRIVATE`, `VAPID_SUBJECT`
   (`mailto:you@example.com`) from step 1, plus `SB_SERVICE` = the
   Supabase **service-role** key (Supabase dashboard → Project Settings →
   API). Redeploy.
3. Run `supabase/migrations/015_push_subscriptions.sql` in the Supabase
   SQL editor.
4. Open the app → Settings → Push notifications → Enable, then Send test.

Notes: iPhone/iPad need the PWA added to the Home Screen (iOS 16.4+).
Regenerating VAPID keys invalidates every existing subscription — only
generate once. The private key and `SB_SERVICE` are secrets: Vercel env
vars only, never in git or chat.

## Downloads

Native installers live on the
[GitHub Releases page](https://github.com/yoshi507/opencircle/releases/latest)
(and the in-app `/download` page links straight to them): Windows x64 +
ARM64, macOS Apple Silicon + Intel, Linux x64 + arm64 AppImage/.deb/.tar.gz
(arm64 for 64-bit Raspberry Pi OS, candidate — Pi test pending), Android APK, unsigned
iOS IPA. Builds are unsigned — macOS: right-click → Open (Gatekeeper);
Windows: More info → Run anyway (SmartScreen). Pushing a `v*` tag builds
every platform in CI and publishes the release with checksums.
