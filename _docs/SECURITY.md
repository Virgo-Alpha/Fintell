# Security notes

This is a demo application. The hosted service uses HTTPS and an external Neon PostgreSQL database. Configure production secrets only in Render's environment settings; never commit `.env` files, database URLs, session cookies, or credentials.

## Application controls

- Django password hashers store passwords; session authentication uses HttpOnly cookies, with Secure cookies enabled in production.
- Unsafe session-authenticated requests require CSRF protection. `DJANGO_CSRF_TRUSTED_ORIGINS` lists trusted HTTPS origins.
- `DJANGO_ALLOWED_HOSTS` contains the service hostname without a scheme. `DEBUG` is off in production, and HTTPS redirect, secure cookies and HSTS are enabled.
- API permissions scope private posts to their owners. Public list/search endpoints exclude drafts.
- Serializers validate input; Markdown is rendered with raw HTML disabled. API errors are standardized and structured server logs carry request IDs.
- PostgreSQL connections use TLS (`sslmode=require`). The application uses Neon's pooled endpoint; startup migrations use the direct endpoint.
- Demo accounts and posts are synthetic, seeded for evaluation and not suitable as real user identities.

## Operational limits

Render Free instances can sleep and have ephemeral local storage. Durable application data belongs in Neon, not the container filesystem. Do not use the demo deployment for sensitive or mission-critical data. Free-tier quotas and policies can change; check provider dashboards. Current deployment settings and verified checks are recorded in [render-deployment.md](render-deployment.md).
