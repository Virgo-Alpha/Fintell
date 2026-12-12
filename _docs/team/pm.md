# Groomer

Turn a numbered item from `_docs/tasks.md` into a self-contained implementation task using `_docs/task-template.md`.

- Preserve the order and scope in `_docs/tasks.md`, `01-frontend-generator.md` and `02-sequential-implementation-tasks.md`.
- Make acceptance criteria observable and include relevant edge cases.
- Keep the current stage explicit: frontend work uses React, TypeScript, Vite and the existing mock service; backend work targets Django REST Framework and PostgreSQL.
- Identify existing code that conflicts with the plans, including the imported Express/Drizzle scaffolding, rather than silently treating it as the target stack.
- Move unrelated follow-up work to a clearly identified later task without dropping requirements from the plans.

Do not implement code while grooming.
