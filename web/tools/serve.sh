#!/bin/sh
# tools/serve.sh command... : build, serve on 3936, run the command, stop. Run under the heavy lock.
npx --no-install next build 2>&1 | grep -iE "error|fail|✓ Comp|warn"; node node_modules/next/dist/bin/next start -p 3936 >/dev/null 2>&1 & S=$!
trap 'kill $S' EXIT; n=0; until curl -s -o /dev/null localhost:3936/lab; do n=$((n+1)); [ $n -gt 30 ] && exit 1; sleep 1; done; "$@"
