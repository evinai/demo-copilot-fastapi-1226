import base64
import json
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from .database import (
    add_order,
    delete_order_by_id,
    find_order_by_id,
    get_daily_menu as fetch_daily_menu,
    init_db,
    list_orders as fetch_orders,
    update_order_by_id,
)
from .model import OrderItem

# Token payload: base64({"role":"admin"})
HARDCODED_TOKEN = "eyJyb2xlIjoiYWRtaW4ifQ=="

USERS = [{"username": "user", "password": "pass"}]

VALID_STATUSES = {"RECEIVED", "DELIVERING", "DELIVERED", "CANCELED"}

UI_DIR = Path(__file__).resolve().parents[2] / "ui" / "src" / "website"


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    yield


app = FastAPI(title="Awesome Pizza API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(HTTPException)
async def http_exception_handler(request: Request, exc: HTTPException) -> JSONResponse:
    return JSONResponse(status_code=exc.status_code, content=exc.detail)


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError) -> JSONResponse:
    first = exc.errors()[0] if exc.errors() else {}
    location = ".".join(str(part) for part in first.get("loc", []) if part != "body")
    detail = f"{location}: {first.get('msg')}" if location else first.get("msg", "Invalid request")
    return JSONResponse(status_code=400, content={"success": False, "error": "Bad request", "message": detail})


def extract_bearer_token(request: Request) -> str | None:
    auth_header = request.headers.get("authorization")
    if not auth_header or not auth_header.startswith("Bearer "):
        return None
    return auth_header[len("Bearer "):]


def has_valid_token(request: Request) -> bool:
    return extract_bearer_token(request) == HARDCODED_TOKEN


def require_token(request: Request) -> None:
    if not has_valid_token(request):
        raise HTTPException(401, {"success": False, "error": "Unauthorized", "message": "Valid token required"})


def validate_items(items: list[OrderItem]) -> None:
    if any(not item.name.strip() or item.quantity < 1 for item in items):
        raise HTTPException(400, {"success": False, "error": "Bad request", "message": "Each order item needs a non-empty name and a quantity of at least 1"})


class CreateOrderRequest(BaseModel):
    sender: str
    contents: list[OrderItem]


class UpdateOrderRequest(BaseModel):
    sender: str | None = None
    status: str | None = None
    contents: list[OrderItem] | None = None


class LoginRequest(BaseModel):
    username: str
    password: str


@app.get("/api/daily-menu")
def get_daily_menu():
    return {"success": True, "data": fetch_daily_menu(), "message": "Daily menu retrieved successfully"}


@app.get("/api/orders")
def list_orders():
    return {"success": True, "data": fetch_orders(), "message": "Orders retrieved successfully"}


@app.get("/api/orders/{order_id}")
def get_order(order_id: str):
    order = find_order_by_id(order_id)
    if order is None:
        raise HTTPException(404, {"success": False, "error": "Not found", "message": f"Order with ID '{order_id}' not found"})
    return {"success": True, "data": order, "message": "Order retrieved successfully"}


@app.post("/api/orders", status_code=201)
def create_order(payload: CreateOrderRequest):
    if not payload.sender.strip():
        raise HTTPException(400, {"success": False, "error": "Bad request", "message": "Order sender is required and must be a non-empty string"})
    if not payload.contents:
        raise HTTPException(400, {"success": False, "error": "Bad request", "message": "Order contents are required and must be a non-empty array"})

    validate_items(payload.contents)

    new_order = add_order(payload.sender.strip(), payload.contents)
    return {"success": True, "data": new_order, "message": "Order created successfully"}


@app.put("/api/orders/{order_id}")
def update_order(order_id: str, payload: UpdateOrderRequest, request: Request):
    # Anonymous customers may only edit contents or cancel; everything else needs the staff token
    is_staff = has_valid_token(request)
    if not is_staff and (payload.sender is not None or (payload.status is not None and payload.status != "CANCELED")):
        raise HTTPException(401, {"success": False, "error": "Unauthorized", "message": "Valid token required"})

    existing = find_order_by_id(order_id)
    if existing is None:
        raise HTTPException(404, {"success": False, "error": "Not found", "message": f"Order with ID '{order_id}' not found"})

    if not is_staff and existing.status != "RECEIVED":
        raise HTTPException(409, {"success": False, "error": "Conflict", "message": "Only orders in RECEIVED status can be changed"})

    updates = {}

    if payload.sender is not None:
        if not payload.sender.strip():
            raise HTTPException(400, {"success": False, "error": "Bad request", "message": "Order sender must be a non-empty string"})
        updates["sender"] = payload.sender.strip()

    if payload.status is not None:
        if payload.status not in VALID_STATUSES:
            raise HTTPException(400, {"success": False, "error": "Bad request", "message": f"Status must be one of: {', '.join(sorted(VALID_STATUSES))}"})
        updates["status"] = payload.status

    if payload.contents is not None:
        if not payload.contents:
            raise HTTPException(400, {"success": False, "error": "Bad request", "message": "Order contents must be a non-empty array"})
        validate_items(payload.contents)
        updates["contents"] = payload.contents

    updated_order = update_order_by_id(order_id, updates)
    return {"success": True, "data": updated_order, "message": "Order updated successfully"}


@app.delete("/api/orders/{order_id}")
def delete_order(order_id: str, request: Request):
    require_token(request)
    deleted = delete_order_by_id(order_id)
    if deleted is None:
        raise HTTPException(404, {"success": False, "error": "Not found", "message": f"Order with ID '{order_id}' not found"})
    return {"success": True, "data": deleted, "message": "Order deleted successfully"}


@app.post("/api/login")
def login(payload: LoginRequest):
    match = next((u for u in USERS if u["username"] == payload.username and u["password"] == payload.password), None)
    if match is None:
        raise HTTPException(401, {"success": False, "error": "Invalid credentials", "message": "Invalid username or password"})
    return {"success": True, "token": HARDCODED_TOKEN}


@app.get("/api/protected")
def protected(request: Request):
    require_token(request)
    return {
        "success": True,
        "message": "Access granted",
        "data": {
            "secretRecipes": ["Margherita Supreme", "Dragon Pepperoni", "Black Truffle Delight"],
            "staffDiscount": "50% off all pizzas",
            "vipCode": "PIZZA-VIP-2024",
            "deliveryNote": "Drivers use entrance B",
        },
    }


@app.get("/api/admin")
def admin(request: Request):
    token = extract_bearer_token(request)
    if not token:
        raise HTTPException(401, {"success": False, "error": "Unauthorized", "message": "Token required"})

    # Only tokens issued by /api/login are trusted; the role claim alone is forgeable
    if token != HARDCODED_TOKEN:
        raise HTTPException(401, {"success": False, "error": "Unauthorized", "message": "Invalid token"})

    try:
        payload = json.loads(base64.b64decode(token).decode("utf-8"))
    except Exception:
        raise HTTPException(401, {"success": False, "error": "Unauthorized", "message": "Invalid token format"})

    if payload.get("role") == "admin":
        return {"success": True, "message": "Welcome, admin!"}
    raise HTTPException(403, {"success": False, "error": "Forbidden", "message": "Not authorised"})


# Mounted last so the /api routes take precedence
if UI_DIR.is_dir():
    app.mount("/", StaticFiles(directory=UI_DIR, html=True), name="ui")
