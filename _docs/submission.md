# Submission details

**Project:** Fintell Blog Post Manager  
**Repository:** <https://github.com/Virgo-Alpha/Fintell>  
**Live demo:** <https://fintell-1zd3.onrender.com/>  
**API contract:** [`openapi.yaml`](../openapi.yaml)

## Summary

Fintell is a React/TypeScript single-page blog manager backed by Django REST Framework and PostgreSQL. Visitors can discover published posts; registered users can manage posts through a session-authenticated API. The project includes synthetic demo data, PostgreSQL full-text search, Docker Compose, a combined production image, CI security scans and browser/API tests.

## Verification

The recorded full suite is `./runtests`; see [acceptance.md](acceptance.md) for exact coverage and suite results. GitHub Actions run [49125505955](https://github.com/Virgo-Alpha/Fintell/actions/runs/49125505955) passed validation, image scans and GHCR publishing. The live `/health/` check and deployed read/write browser workflows are recorded in [render-deployment.md](render-deployment.md) and [acceptance.md](acceptance.md).

## Limitations to disclose

The demo uses free Render and Neon services and can experience cold starts and quota limits. The explicit Render restart/redeploy persistence comparison and timed cold-start check remain outstanding. No claim of production-grade backup or monitoring is made.

This file prepares the submission details. Send them only through the assignment's authorized/manual process.
