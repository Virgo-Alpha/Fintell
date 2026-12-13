#!/bin/sh
set -eu
: "${DJANGO_SECRET_KEY:?DJANGO_SECRET_KEY must be set}"
export PORT="${PORT:-8080}"
export GUNICORN_WORKERS="${GUNICORN_WORKERS:-1}"
if [ -n "${POSTGRES_MIGRATION_HOST:-}" ]; then
  POSTGRES_HOST="$POSTGRES_MIGRATION_HOST" python manage.py migrate --noinput
else
  python manage.py migrate --noinput
fi
python manage.py collectstatic --noinput
python manage.py seed_demo
mkdir -p /tmp/nginx/client_body /tmp/nginx/proxy_temp /tmp/nginx/fastcgi_temp /tmp/nginx/uwsgi_temp /tmp/nginx/scgi_temp
envsubst '${PORT}' < /app/nginx-production.conf.template > /tmp/nginx.conf
exec /usr/bin/supervisord -n -c /app/supervisord.conf
