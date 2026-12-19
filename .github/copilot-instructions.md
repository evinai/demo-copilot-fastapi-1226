# Copilot Instructions

## Project Overview

This workspace contains **Awesome Pizza API**, a demo FastAPI backend that is a Python replica of a TypeScript (`jsts`) API. The backend lives under `py/` and the web UI under `ui/`; `src/demo_copilot_fastapi_1226/` is only a placeholder package.

## Repository Layout

- `py/app/main.py` — FastAPI application and all route handlers
- `py/app/database.py` — MySQL data access via SQLAlchemy (accessor functions, `init_db`, seed data `SEED_MENU` / `SEED_ORDERS`)
- `py/app/db_models.py` — SQLAlchemy ORM tables (`MenuEntryRow`, `OrderRow`, `OrderItemRow`)
- `py/app/model.py` — Pydantic models (`MenuEntry`, `OrderItem`, `Order`)
- `py/docs/openapi.yaml` — the authoritative API contract
- `py/.env.example` — template for `py/.env` (`DATABASE_URL`)
- `requirements.txt` (repo root) — dependencies (`fastapi`, `uvicorn[standard]`, `sqlalchemy`, `pymysql`, `cryptography`)
- `ui/src/website/` — vanilla-JS web UI (HTML/CSS/JS), served by FastAPI at `/` (mounted last in `main.py`); it calls the API via relative `/api` URLs through `common.js`

## Environment

- Python backend serving the UI; run the server with `uvicorn app.main:app --reload --port 3000` from the `py/` directory, or `./py/run.sh` (loads `py/.env` and activates the venv).
- Requires a running MySQL server; the connection comes from the `DATABASE_URL` environment variable (see `py/.env.example`). Tables are created and seeded on startup when empty.
- Use the virtual environment at `py/.venv` or the repo-root `.venv` when it exists.

## Code Conventions

- Use relative imports within the `app` package (e.g., `from .model import OrderItem`).
- Define request/response shapes with Pydantic models; keep shared models in `py/app/model.py` and request-only models in `main.py`.
- Use modern Python type hints (`str | None`, `list[str]`) consistent with existing code.
- Response envelope: endpoints return `{ "success": true, "data": ..., "message": "..." }` (exceptions: `/api/login` returns `{ "success": true, "token": ... }` and `/api/admin` has no `data`); errors raise `HTTPException` with a `{ "success": false, "error": ..., "message": ... }` body. Preserve this envelope in any new endpoints.
- Status codes follow REST conventions used in existing routes: `201` on create, `400` for validation errors, `401`/`403` for auth failures, `404` for missing resources, `409` when a non-staff caller changes an order that is no longer `RECEIVED`.
- Keep database access inside `py/app/database.py` accessor functions (`find_order_by_id`, etc.); routes never touch SQLAlchemy sessions directly. Table definitions live in `py/app/db_models.py`, seed data in `database.py`, and rows are converted to the Pydantic models in `model.py` before being returned.
- Authentication is demo-only: one hardcoded user and a static bearer token. Do not treat it as production-ready or build further security on top of it.

## API Compatibility

- This API intentionally mirrors an existing TypeScript API. Before changing routes, response shapes, status codes, or validation behavior, check `py/docs/openapi.yaml` and keep the two in sync (update the OpenAPI spec when endpoints change).

## Validation

- There are no automated tests in this repo. Validate changes by starting the server (`uvicorn app.main:app --port 3000`, with MySQL running and `DATABASE_URL` set) and exercising endpoints with `curl`.