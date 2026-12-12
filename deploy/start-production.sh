#!/bin/sh
set -eu
: "${DJANGO_SECRET_KEY:?DJANGO_SECRET_KEY must be set}"
export PORT="${PORT:-8080}"
export GUNICORN_WORKERS="${GUNICORN_WORKERS:-3}"
python manage.py migrate --noinput
python manage.py collectstatic --noinput
python manage.py seed_demo
envsubst '${PORT}' < /app/nginx-production.conf.template > /tmp/nginx.conf
exec /usr/bin/supervisord -n -c /app/supervisord.conf
