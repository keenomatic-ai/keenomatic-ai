#!/usr/bin/env bash
# =============================================================================
# Provider boundary check — fail if @clerk/ imports exist outside allowed files
#
# Allowed locations:
#   - src/auth/*          (adapter + client wrappers)
#   - src/proxy.ts        (Next.js proxy must use Clerk SDK directly)
#
# Run in CI: bash scripts/check-provider-boundary.sh
# =============================================================================

set -euo pipefail

VIOLATIONS=$(grep -rn "@clerk/" src/ \
  --include="*.ts" --include="*.tsx" \
  | grep -v "^src/auth/" \
  | grep -v "^src/proxy.ts" \
  || true)

if [ -n "$VIOLATIONS" ]; then
  echo "❌ Provider boundary violation: @clerk/ imports found outside /src/auth/ and /src/proxy.ts"
  echo ""
  echo "$VIOLATIONS"
  echo ""
  echo "Move these imports into /src/auth/client.ts or /src/auth/provider.tsx"
  exit 1
fi

echo "✅ Provider boundary check passed — no @clerk/ imports outside auth boundary"
