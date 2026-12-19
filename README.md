# 🍕 Togays Awesome Pizza

A pizza ordering app: a **FastAPI** backend with a MySQL database and a lightweight vanilla-JS web UI, served from a single origin.

![Python](https://img.shields.io/badge/Python-3.12+-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?logo=fastapi&logoColor=white)
![Pydantic](https://img.shields.io/badge/Pydantic-E92063?logo=pydantic&logoColor=white)
![SQLAlchemy](https://img.shields.io/badge/SQLAlchemy-2.0-D71F00?logo=sqlalchemy&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-4479A1?logo=mysql&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-vanilla-F7DF1E?logo=javascript&logoColor=black)
![OpenAPI](https://img.shields.io/badge/OpenAPI-3.0.3-6BA539?logo=openapiinitiative&logoColor=white)
![Uvicorn](https://img.shields.io/badge/Uvicorn-ASGI-4051B5)

## ✨ Features

**Customers**
- Browse the daily menu with photos and descriptions
- Build a cart and place an order
- Look up an order by ID, with recent order IDs remembered in the browser
- Edit items or cancel an order while it is still `RECEIVED`
- Light and dark themes, responsive layout

**Staff** (login required)
- Orders dashboard with a status filter
- Change order status (`RECEIVED` → `DELIVERING` → `DELIVERED` / `CANCELED`) or delete orders
- Admin role badge and protected staff info (recipes, discount, VIP code)

## 🧱 Tech stack

| Layer    | Technology                                           |
| -------- | ---------------------------------------------------- |
| Backend  | FastAPI, Pydantic, Uvicorn                           |
| Database | MySQL via SQLAlchemy 2 + PyMySQL                     |
| Frontend | HTML, CSS, vanilla JavaScript (no build step)        |
| Contract | OpenAPI 3.0.3 ([`py/docs/openapi.yaml`](py/docs/openapi.yaml)) |

## 📁 Project structure

```
.
├── py/
│   ├── app/
│   │   ├── main.py        # FastAPI app, routes, auth, static UI mount
│   │   ├── database.py    # SQLAlchemy access + seed data
│   │   ├── db_models.py   # ORM tables
│   │   └── model.py       # Pydantic models
│   ├── docs/openapi.yaml  # API contract
│   ├── run.sh             # Loads .env and starts the server
│   ├── README.md          # Backend-specific setup notes
│   └── .env.example
├── ui/src/website/        # Web UI (served by FastAPI at /)
├── src/demo_copilot_fastapi_1226/  # Placeholder package (greeting only, not the API)
├── requirements.txt       # Runtime dependencies
├── pyproject.toml         # Project metadata (uv) and dependencies
├── .python-version        # Python 3.12
└── uv.lock
```

## 🚀 Getting started

### Prerequisites
- Python 3.12+
- A running MySQL server

### 1. Install dependencies

```bash
python -m venv .venv
source .venv/bin/activate        # Windows: .\.venv\Scripts\activate
pip install -r requirements.txt
```

### 2. Create the database

```sql
CREATE DATABASE awesome_pizza CHARACTER SET utf8mb4;
```

### 3. Configure the connection

```bash
cp py/.env.example py/.env
# edit py/.env and set DATABASE_URL
```

Default if unset: `mysql+pymysql://root:@localhost:3306/awesome_pizza?charset=utf8mb4`.
Tables are created and seeded with a sample menu and orders on first start.

### 4. Run

```bash
./py/run.sh
```

(`run.sh` listens on port 3000 unless the `PORT` environment variable is set.)
or, from `py/`:

```bash
uvicorn app.main:app --reload --port 3000
```

Open:
- Web UI: http://localhost:3000/
- Staff login: http://localhost:3000/login.html (`user` / `pass`)
- Interactive API docs: http://localhost:3000/docs

## 🔌 API overview

All responses use the envelope `{ "success": true, "data": ..., "message": "..." }` (except `POST /api/login`, which returns `{ "success": true, "token": ... }`, and `GET /api/admin`, which has no `data`); errors return `{ "success": false, "error": ..., "message": ... }`.

| Method | Endpoint             | Auth                                   | Description                |
| ------ | -------------------- | -------------------------------------- | -------------------------- |
| GET    | `/api/daily-menu`    | –                                      | Today's menu               |
| GET    | `/api/orders`        | –                                      | List orders                |
| POST   | `/api/orders`        | –                                      | Create an order (`201`)    |
| GET    | `/api/orders/{id}`   | –                                      | Get an order               |
| PUT    | `/api/orders/{id}`   | Token, or customer edit/cancel of `RECEIVED` orders | Update an order |
| DELETE | `/api/orders/{id}`   | Bearer token                           | Delete an order            |
| POST   | `/api/login`         | –                                      | Obtain a bearer token      |
| GET    | `/api/protected`     | Bearer token                           | Staff-only data            |
| GET    | `/api/admin`         | Bearer token (admin role)              | Admin check                |

Full details: [`py/docs/openapi.yaml`](py/docs/openapi.yaml).

## 🧪 Quick try with curl

```bash
curl http://localhost:3000/api/daily-menu

curl -X POST http://localhost:3000/api/orders \
  -H 'Content-Type: application/json' \
  -d '{"sender":"Togay","contents":[{"name":"Margherita Pizza","quantity":2}]}'

TOKEN=$(curl -s -X POST http://localhost:3000/api/login \
  -H 'Content-Type: application/json' \
  -d '{"username":"user","password":"pass"}' | python -c 'import sys,json;print(json.load(sys.stdin)["token"])')

curl -X DELETE http://localhost:3000/api/orders/order-001 -H "Authorization: Bearer $TOKEN"
```

## ⚠️ Demo notice

Authentication is intentionally simple: one hardcoded user and a static token stored in `localStorage`. This project is a demo and is **not** production-ready.
