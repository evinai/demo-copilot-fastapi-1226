---
description: Guidelines for defining Pydantic models in py/app/model.py.
applyTo: "**/app/model.py"

---

# Model Type Guidelines

- Define every model as a class that inherits from `pydantic.BaseModel`.
- Keep only shared models (`MenuEntry`, `OrderItem`, `Order`) in this file; request-only models belong in `py/app/main.py`.
- Use modern Python type hints (`str | None`, `list[OrderItem]`), not `Optional`/`List`.
- Use `Literal[...]` for fixed sets of values (e.g. order `status`: `'RECEIVED'`, `'DELIVERING'`, `'DELIVERED'`, `'CANCELED'`).
- Keep field names identical to the JSON names in `py/docs/openapi.yaml` (camelCase such as `imageUrl` is intentional), so the API mirrors the TypeScript original.
- Give optional fields an explicit default (`field: str | None = None`).
- Define a model before any model that references it (e.g. `OrderItem` before `Order`).
- Do not add business logic, storage, or route code here; models describe data shapes only.
- start model names with Togay when creating new models (e.g., `Togay`).
