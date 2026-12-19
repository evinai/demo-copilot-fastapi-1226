---
name: docs-sync-check
description: Check that the Awesome Pizza code (routes, models, database layer, dependencies) is in sync with the docs (openapi.yaml, README.md, py/README.md, copilot-instructions.md). Use when asked to verify docs against code, audit API/database consistency, or after changing endpoints, models, storage or setup steps.
---

# Docs ↔ Code Sync Check

Read-only audit by default: report findings first, change files only when the user asks.

## Sources of truth

| Area | Code (truth) | Docs to compare |
| --- | --- | --- |
| Routes, status codes, auth, error bodies | `py/app/main.py` | `py/docs/openapi.yaml`, API table in `README.md`, notes in `py/README.md`, conventions in `.github/copilot-instructions.md` |
| Data shapes | `py/app/model.py`, request models in `main.py` | `components/schemas` in `openapi.yaml`, `.github/instructions/model.instructions.md` |
| Storage | `py/app/database.py`, `py/app/db_models.py` | "Database" sections of both READMEs, `copilot-instructions.md` (layout + conventions) |
| Setup / run | `py/run.sh`, `requirements.txt`, `pyproject.toml`, `py/.env.example` | Getting-started steps in both READMEs, `copilot-instructions.md` Environment/Validation |
| Project layout | `git ls-files` | Layout list in `copilot-instructions.md`, tree in `README.md` |

`openapi.yaml` is the authoritative API contract; when code and spec differ, ask which side is wrong before editing.

## Procedure

1. Read all files above (use `git ls-files` and `git status --short` to spot deleted or untracked files that docs still reference).
2. **Endpoints**: list every `@app.<method>("/api/...")` route; for each compare with `openapi.yaml` and the README table:
   - method + path, auth requirement (`require_token`, `has_valid_token`, anonymous rules)
   - every status code raised in code (`HTTPException(...)`) vs. documented responses, in both directions (documented but never returned, returned but undocumented, e.g. `409`)
   - request/response schema fields, required fields, enums (`VALID_STATUSES` vs `OrderStatus`), constraints (`quantity >= 1`)
   - error envelope `{success:false, error, message}`; flag any error body that omits `message`
3. **Models**: field names/types in Pydantic models vs. OpenAPI schemas; flag unused or empty models and violations of `model.instructions.md` (e.g. only shared models in `model.py`, `Togay` prefix for new models).
4. **Database**: confirm docs describe the actual storage (MySQL via SQLAlchemy, `DATABASE_URL`, seed on startup) and not an outdated one; check every ORM table/accessor is mentioned where docs list the layout; confirm layout files (`db_models.py`, `.env.example`) exist.
5. **Setup docs**: verify each command and path works from the directory it is documented for (e.g. `pip install -r ../requirements.txt` from `py/`), that referenced files exist, Python version matches `pyproject.toml`, and dependency lists agree between `requirements.txt`, `pyproject.toml` and docs.
6. **Optional runtime check**: if MySQL and `py/.env` are available, start the server on a spare port with the venv Python (`.venv/bin/python -m uvicorn app.main:app --port 3999` from `py/` after loading `.env`), `curl` a few endpoints to confirm documented status codes, then stop it with `kill <PID>`.

## Report format

Group findings by priority and cite files as links:

- **High** – docs state something false (wrong storage, missing/nonexistent files, broken commands)
- **Medium** – incomplete or inconsistent (undocumented status codes, envelope gaps, dependency drift)
- **Low** – cleanup (unused models, stale scaffolding, untracked notes)

For each finding give: what differs, which file is wrong, and the suggested fix. End by offering to apply the fixes; if the user agrees, update docs (and `openapi.yaml` together with code changes), then re-run the checks above.
