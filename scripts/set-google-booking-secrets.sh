#!/bin/sh
# Run this yourself: copies the three Google booking keys from .env.development
# into Cloudflare without showing them. It does NOT switch Google booking on.
set -eu
cd "$(dirname "$0")/.."
for name in GOOGLE_CLIENT_ID GOOGLE_CLIENT_SECRET GOOGLE_REFRESH_TOKEN; do
  value=$(sed -n "s/^$name=//p" .env.development | head -1 | sed "s/^[\"']//; s/[\"']$//")
  [ -n "$value" ] || { echo "$name is missing from .env.development"; exit 1; }
  printf '%s' "$value" | npx wrangler secret put "$name"
done
echo "Done. Google booking is still off."
