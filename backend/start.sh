#!/bin/sh
set -eu
NOOK_BACKEND_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
NOOK_PB_BIN=${POCKETBASE_BIN:-"$NOOK_BACKEND_DIR/bin/pocketbase"}
if [ ! -x "$NOOK_PB_BIN" ]; then
  echo 'Missing PocketBase executable: put the binary for this platform in backend/bin/pocketbase or set POCKETBASE_BIN.' >&2
  exit 1
fi
exec "$NOOK_PB_BIN" serve \
  --http=127.0.0.1:8090 \
  --dir="$NOOK_BACKEND_DIR/pb_data" \
  --migrationsDir="$NOOK_BACKEND_DIR/pb_migrations" \
  --hooksDir="$NOOK_BACKEND_DIR/pb_hooks" \
  --publicDir="$NOOK_BACKEND_DIR/pb_public" \
  "$@"
