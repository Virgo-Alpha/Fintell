FROM python:3.12-slim AS dependencies
WORKDIR /install
COPY requirements.lock .
RUN pip install --require-hashes --no-cache-dir -r requirements.lock \
    && pip install --no-cache-dir --upgrade "pip==26.3.1" \
    && pip uninstall -y setuptools \
    && rm -f /usr/local/lib/python3.12/site-packages/pip/_vendor/bom.cdx.json

FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app
RUN apt-get update \
    && apt-get upgrade -y --no-install-recommends \
    && apt-get install -y --no-install-recommends libpq5 \
    && rm -rf /var/lib/apt/lists/*
COPY --from=dependencies /usr/local/lib/python3.12/site-packages/ /usr/local/lib/python3.12/site-packages/
COPY --from=dependencies /usr/local/bin/gunicorn /usr/local/bin/gunicorn
COPY --from=dependencies /usr/local/bin/pip /usr/local/bin/pip
COPY --from=dependencies /usr/local/bin/pip3 /usr/local/bin/pip3
COPY --from=dependencies /usr/local/bin/pip3.12 /usr/local/bin/pip3.12
COPY . .
RUN useradd --create-home --uid 10001 app && chown -R app:app /app
USER app
EXPOSE 8000
CMD ["gunicorn", "config.wsgi:application", "--bind", "0.0.0.0:8000", "--workers", "3", "--access-logfile", "-", "--error-logfile", "-"]
