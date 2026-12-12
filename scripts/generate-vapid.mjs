#!/usr/bin/env node
// Generate a VAPID key pair for web push and print the exact environment
// variables to add in Vercel (Project → Settings → Environment Variables,
// Production + Preview, then redeploy).
//
//   npm install        (once, gets the web-push dependency)
//   npm run vapid
//
// The private key is a secret: paste it straight into Vercel, never commit
// it and never share it. Generating a new pair invalidates every existing
// push subscription, so only do this once.
import { generateVAPIDKeys } from "web-push";

const { publicKey, privateKey } = generateVAPIDKeys();

console.log("Add these in Vercel → Project → Settings → Environment Variables");
console.log("(Production and Preview), then redeploy:\n");
console.log(`VAPID_PUBLIC=${publicKey}`);
console.log(`VAPID_PRIVATE=${privateKey}`);
console.log("VAPID_SUBJECT=mailto:you@example.com");
console.log(
  "\nAlso add SB_SERVICE = your Supabase service-role key"
);
console.log(
  "(Supabase dashboard → Project Settings → API → service_role secret)."
);
console.log(
  "Then run supabase/migrations/015_push_subscriptions.sql in the Supabase SQL editor."
);
