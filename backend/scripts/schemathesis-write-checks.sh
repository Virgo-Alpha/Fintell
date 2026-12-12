#!/bin/sh
set -eu

ROOT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)
PROJECT="fintell-schemathesis-$$"
PORT=$((40000 + $$ % 20000))
API_BASE="http://localhost:$PORT/api/v1"
HEALTH_URL="http://localhost:$PORT/health/"
COOKIE_JAR=$(mktemp)
CSRF_JSON=$(mktemp)
REPORT_PATH=${SCHEMATHESIS_REPORT_PATH:-"/tmp/$PROJECT-junit.xml"}
SCHEMATHESIS_PASSED=0

export PRODUCTION_PORT="$PORT"
export LOGIN_THROTTLE_RATE=${LOGIN_THROTTLE_RATE:-60/hour}
export REGISTER_THROTTLE_RATE=${REGISTER_THROTTLE_RATE:-60/hour}
export PYTHONPATH="$ROOT_DIR/backend/scripts${PYTHONPATH:+:$PYTHONPATH}"
export SCHEMATHESIS_HOOKS=schemathesis_hooks

compose() {
  docker compose -p "$PROJECT" --profile production "$@"
}

cleanup() {
  if [ "$SCHEMATHESIS_PASSED" -ne 1 ]; then
    compose logs --no-color production-web >&2 || true
  fi
  compose down --volumes --remove-orphans >/dev/null 2>&1 || true
  rm -f "$COOKIE_JAR" "$CSRF_JSON"
}

trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

command -v docker >/dev/null 2>&1 || {
  echo "Docker is required for the Schemathesis PostgreSQL-backed API checks." >&2
  exit 1
}
run_schemathesis() {
  if command -v schemathesis >/dev/null 2>&1; then
    schemathesis "$@"
  elif command -v uvx >/dev/null 2>&1; then
    uvx --from schemathesis==4.35.3 schemathesis "$@"
  else
    echo "Install the hash-pinned CI dependencies from backend/requirements-ci.lock first." >&2
    return 1
  fi
}

compose up -d --build production-web

attempt=0
until curl --fail --silent "$HEALTH_URL" >/dev/null 2>&1; do
  attempt=$((attempt + 1))
  if [ "$attempt" -ge 60 ]; then
    echo "The isolated API did not become healthy." >&2
    exit 1
  fi
  sleep 1
done

curl --fail --silent --show-error --cookie-jar "$COOKIE_JAR" \
  "$API_BASE/auth/csrf/" >"$CSRF_JSON"
CSRF_TOKEN=$(python3 -c 'import json, sys; print(json.load(open(sys.argv[1]))["csrfToken"])' "$CSRF_JSON")
CSRF_COOKIE=$(awk '$6 == "csrftoken" { print $7; exit }' "$COOKIE_JAR")

if [ -z "$CSRF_TOKEN" ] || [ -z "$CSRF_COOKIE" ]; then
  echo "The API did not provide a usable CSRF cookie and token." >&2
  exit 1
fi

curl --fail --silent --show-error --cookie "$COOKIE_JAR" --cookie-jar "$COOKIE_JAR" \
  --header "X-CSRFToken: $CSRF_TOKEN" \
  --header 'Content-Type: application/json' \
  --data '{"username":"elena_vance","password":"DemoPass123!"}' \
  "$API_BASE/auth/login/" >/dev/null

curl --fail --silent --show-error --cookie "$COOKIE_JAR" --cookie-jar "$COOKIE_JAR" \
  "$API_BASE/auth/csrf/" >"$CSRF_JSON"
CSRF_TOKEN=$(python3 -c 'import json, sys; print(json.load(open(sys.argv[1]))["csrfToken"])' "$CSRF_JSON")
CSRF_COOKIE=$(awk '$6 == "csrftoken" { print $7; exit }' "$COOKIE_JAR")
SESSION_COOKIE=$(awk '$6 == "sessionid" { print $7; exit }' "$COOKIE_JAR")

if [ -z "$SESSION_COOKIE" ]; then
  echo "The demo account login did not establish a session." >&2
  exit 1
fi

AUTH_STATUS=$(curl --silent --output /dev/null --write-out '%{http_code}' \
  --header "Cookie: sessionid=$SESSION_COOKIE; csrftoken=$CSRF_COOKIE" \
  "$API_BASE/auth/me/")
if [ "$AUTH_STATUS" != "200" ]; then
  echo "The seeded demo account session probe returned HTTP $AUTH_STATUS." >&2
  exit 1
fi
export SCHEMATHESIS_COOKIE="sessionid=$SESSION_COOKIE; csrftoken=$CSRF_COOKIE"
export SCHEMATHESIS_CSRF_TOKEN="$CSRF_TOKEN"

run_schemathesis run "$ROOT_DIR/openapi.yaml" \
  --url "$API_BASE" \
  --include-method POST \
  --include-method PATCH \
  --include-method DELETE \
  --mode positive \
  --phases coverage \
  --seed 21021 \
  --workers 1 \
  --checks all \
  --exclude-checks ignored_auth \
  --report junit \
  --report-junit-path "$REPORT_PATH"
SCHEMATHESIS_PASSED=1
