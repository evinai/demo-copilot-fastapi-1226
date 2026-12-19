# Awesome Pizza API (Python)

FastAPI replica of the `jsts` API.

## Setup

Create a virtual environment (from the repository root, or inside `py/`; `run.sh` finds either):

```
python -m venv .venv
```

Activate it:

Windows (PowerShell):
```
.\.venv\Scripts\activate
```

Linux/macOS:
```
source .venv/bin/activate
```

Install the dependencies (`requirements.txt` is in the repository root):

```
pip install -r ../requirements.txt
```

## Database

The API stores data in MySQL (SQLAlchemy + PyMySQL). Create the database once:

```
CREATE DATABASE awesome_pizza CHARACTER SET utf8mb4;
```

Configure the connection with the `DATABASE_URL` environment variable
(default: `mysql+pymysql://root:@localhost:3306/awesome_pizza?charset=utf8mb4`):

```
export DATABASE_URL='mysql+pymysql://<user>:<password>@localhost:3306/awesome_pizza?charset=utf8mb4'
```

To avoid exporting it every time, copy `.env.example` to `.env` (git-ignored), fill in your credentials, and start the app with `./run.sh` (port 3000 by default; override with `PORT`).

Tables are created on startup and seeded with the sample menu and orders when empty.

## Run

```
uvicorn app.main:app --reload --port 3000
```

The API will be available at http://127.0.0.1:3000/api and the web UI (served from `../ui/src/website`) at http://127.0.0.1:3000/.

Staff login for the UI: `user` / `pass`. `DELETE /api/orders/{id}` and staff changes to `PUT /api/orders/{id}` require the bearer token returned by `/api/login`; customers can still edit or cancel `RECEIVED` orders without one.

See [docs/openapi.yaml](docs/openapi.yaml) for the full API contract.
