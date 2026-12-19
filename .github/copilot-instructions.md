# Copilot Instructions

## Project Overview

This workspace contains **Awesome Pizza API**, a demo FastAPI backend that is a Python replica of a TypeScript (`jsts`) API. All source code lives under `py/`.

## Repository Layout

- `py/app/main.py` — FastAPI application and all route handlers
- `py/app/database.py` — in-memory "database" (module-level Python lists with seed data)
- `py/app/model.py` — Pydantic models (`MenuEntry`, `OrderItem`, `Order`)
- `py/docs/openapi.yaml` — the authoritative API contract
- `py/requirements.txt` — dependencies (`fastapi`, `uvicorn[standard]`)
- `ui/src/website/` — vanilla-JS web UI (HTML/CSS/JS), served by FastAPI at `/` (mounted last in `main.py`); it calls the API via relative `/api` URLs through `common.js`

## Environment

- Python backend serving the UI; run the server with `uvicorn app.main:app --reload --port 3000` from the `py/` directory.
- Use the virtual environment at `py/.venv` when it exists.

## Code Conventions

- Use relative imports within the `app` package (e.g., `from .model import OrderItem`).
- Define request/response shapes with Pydantic models; keep shared models in `py/app/model.py` and request-only models in `main.py`.
- Use modern Python type hints (`str | None`, `list[str]`) consistent with existing code.
- Response envelope: all endpoints return `{ "success": true, "data": ..., "message": "..." }`; errors raise `HTTPException` with a `{ "success": false, "error": ..., "message": ... }` body. Preserve this envelope in any new endpoints.
- Status codes follow REST conventions used in existing routes: `201` on create, `400` for validation errors, `401`/`403` for auth failures, `404` for missing resources.
- Keep the in-memory storage pattern: seed data in `py/app/database.py`, accessor functions (`find_order_by_id`, etc.) rather than ad-hoc list manipulation inside routes.

## API Compatibility

- This API intentionally mirrors an existing TypeScript API. Before changing routes, response shapes, status codes, or validation behavior, check `py/docs/openapi.yaml` and keep the two in sync (update the OpenAPI spec when endpoints change).

## Validation

- There are no automated tests in this repo. Validate changes by starting the server (`uvicorn app.main:app --port 3000`) and exercising endpoints with `curl`.