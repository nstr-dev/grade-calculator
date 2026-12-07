#!/bin/bash
set -euo pipefail

INFISICAL_TOKEN=$(infisical login --method=universal-auth --client-id="$INFISICAL_MACHINE_CLIENT_ID" --client-secret="$INFISICAL_MACHINE_CLIENT_SECRET" --domain "$INFISICAL_API_URL" --plain --silent)
unset INFISICAL_MACHINE_CLIENT_ID
unset INFISICAL_MACHINE_CLIENT_SECRET
NEXTAUTH_URL_VALUE=$(infisical secrets get NEXTAUTH_URL --token "$INFISICAL_TOKEN" --projectId "$PROJECT_ID" --env "$INFISICAL_SECRET_ENV" --domain "$INFISICAL_API_URL" --plain --silent 2>/dev/null || true)
if [ -z "$NEXTAUTH_URL_VALUE" ]; then
  NEXTAUTH_URL_VALUE="${COOLIFY_URL:-${COOLIFY_FQDN:-}}"
  NEXTAUTH_URL_VALUE="${NEXTAUTH_URL_VALUE%%,*}"
fi
if [ -n "$NEXTAUTH_URL_VALUE" ]; then
  export NEXTAUTH_URL="$NEXTAUTH_URL_VALUE"
else
  unset NEXTAUTH_URL
fi
exec infisical run --token "$INFISICAL_TOKEN" --projectId "$PROJECT_ID" --env "$INFISICAL_SECRET_ENV" --domain "$INFISICAL_API_URL" -- npm start
