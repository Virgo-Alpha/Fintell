# Continuous integration and image publishing

`.github/workflows/ci.yml` runs on pull requests targeting `main` and pushes to `main`.

The read-only `checks` job installs Node and Python dependencies from `frontend/package-lock.json`, `backend/requirements.lock` and `backend/requirements-ci.lock`. Both Python locks are generated with pip-tools and package hashes; refresh them from `requirements.txt` and `requirements-ci.txt` respectively. It runs frontend formatting, ESLint, TypeScript, production build, generated OpenAPI type comparison, `npm audit`, `pip-audit`, backend Ruff/mypy/migration checks, `./runtests`, and PostgreSQL-backed Schemathesis write checks. Schemathesis uses the isolated stack's seeded demo session and disposable database. Its `ignored_auth` check is excluded because it incorrectly expects public registration and logout operations to reject anonymous calls; all other Schemathesis checks remain enabled. It has no deployment credentials and uses only the read-scoped `GITHUB_TOKEN` permission.

The `build-and-scan` job builds the standalone frontend, backend, and combined production images. Trivy scans operating-system and library vulnerabilities at High and Critical severity. Its SARIF report is limited to those severities so lower-level findings cannot fail the gate. Findings with an available fix block the workflow; unfixed findings are reported but do not block it. On success, it uploads the exact image archive that was scanned. Test logs, coverage output and Schemathesis results are retained for 14 days when checks fail.

Only a successful push to `main` can start the `publish` job. That job has the sole `packages: write` permission, downloads the scanned image archive, and publishes `ghcr.io/<owner>/fintell-frontend`, `ghcr.io/<owner>/fintell-backend`, and `ghcr.io/<owner>/fintell`. Each gets a `sha-<full-commit>` tag and a moving `latest` tag; an existing commit tag is never overwritten. The Render service currently builds `Dockerfile.production` from the GitHub repository. CI image publishing is separate from Render deployment; the workflow does not deploy or configure Render.

## Vulnerability failure policy

- `npm audit --audit-level=high` fails on High and Critical dependency advisories. Moderate and Low findings are reported in the job log but do not block the build.
- `pip-audit` fails on any known vulnerability in the pinned application and CI Python requirements.
- Trivy fails on fixable High and Critical operating-system or library findings. Unfixed findings remain visible in scan output but do not block publication; exceptions for fixable findings must be documented with an owner and expiry.
- No findings are silently ignored. If an exception becomes necessary, record the affected package/image, reason, owner and expiry date in a reviewed change, and remove the exception when the underlying finding is fixed.

Every workflow `uses:` reference is pinned to a verified full commit SHA. The default token permission is read-only; only the main-branch publish job can write packages. Pull-request jobs do not receive deployment secrets.
