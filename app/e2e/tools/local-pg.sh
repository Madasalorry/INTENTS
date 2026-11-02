#!/usr/bin/env bash
# Throwaway local Postgres for the end-to-end suite.
#   e2e/tools/local-pg.sh start | stop | status
# Uses the Postgres binaries already installed on the machine. Data lives in $E2E_PG_DIR (default
# /tmp/intents-e2e-pg) and is disposable. Skip this script by setting E2E_DATABASE_URL yourself.
set -euo pipefail
PORT="${E2E_PG_PORT:-54329}"
DIR="${E2E_PG_DIR:-/tmp/intents-e2e-pg}"
BIN="$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1 || true)"
[ -n "$BIN" ] || BIN="$(dirname "$(command -v pg_ctl)")"
run() { if [ "$(id -u)" = 0 ]; then su postgres -c "$*"; else bash -c "$*"; fi; }
case "${1:-status}" in
  start)
    if "$BIN/pg_isready" -h 127.0.0.1 -p "$PORT" >/dev/null 2>&1; then echo "postgres already running on $PORT"; exit 0; fi
    mkdir -p "$DIR"; [ "$(id -u)" = 0 ] && chown postgres "$DIR" && chmod 755 "$DIR"
    d="$DIR"; while [ "$d" != "/" ]; do chmod o+x "$d" 2>/dev/null || true; d="$(dirname "$d")"; done
    [ -d "$DIR/data" ] || run "$BIN/initdb -D $DIR/data -A trust -U e2e >/dev/null"
    run "$BIN/pg_ctl -D $DIR/data -o '-p $PORT -k /tmp -c listen_addresses=127.0.0.1' -l $DIR/log -w start >/dev/null"
    "$BIN/psql" -h 127.0.0.1 -p "$PORT" -U e2e postgres -tc "select 1 from pg_database where datname='intents_e2e_test'" | grep -q 1 \
      || "$BIN/psql" -h 127.0.0.1 -p "$PORT" -U e2e postgres -c "create database intents_e2e_test" >/dev/null
    echo "postgres ready on 127.0.0.1:$PORT (database intents_e2e_test)";;
  stop) run "$BIN/pg_ctl -D $DIR/data -m fast stop" || true;;
  status) "$BIN/pg_isready" -h 127.0.0.1 -p "$PORT";;
esac
