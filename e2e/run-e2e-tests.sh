#!/usr/bin/env bash
set -euo pipefail

# Usage: ./e2e/run-e2e-tests.sh [path/to/typescript-nedb-orm-<version>.tgz]
# Without a tarball argument the installed version of the package is used.

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TARBALL="${1:-}"
if [ -n "$TARBALL" ]; then
    TARBALL="$(cd "$(dirname "$TARBALL")" && pwd)/$(basename "$TARBALL")"
fi
cd "$DIR"

printf "Directory\tStatus\n" > e2e.out
for SUBDIR in "$DIR"/*; do
    [ -d "$SUBDIR" ] || continue
    NAME="$(basename "$SUBDIR")"
    [ "$NAME" = "umd" ] && continue

    echo "Testing $NAME"
    cd "$SUBDIR"
    rm -rf node_modules
    rm -f package-lock.json
    npm install
    if [ -n "$TARBALL" ]; then
        npm install "$TARBALL"
    fi
    npm list typescript-nedb-orm --depth=0

    STATUS=0
    npm start || STATUS=$?
    cd "$DIR"

    if [ "$STATUS" -eq 0 ]; then
        printf '%s\tOK\n' "$NAME" >> e2e.out
    else
        printf '%s\tKO\n' "$NAME" >> e2e.out
    fi
done
echo "End of script"

cat e2e.out
