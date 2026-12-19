import os
import random
import time

from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session, sessionmaker

from .db_models import Base, MenuEntryRow, OrderItemRow, OrderRow
from .model import MenuEntry, Order, OrderItem

DATABASE_URL = os.environ.get(
    "DATABASE_URL",
    "mysql+pymysql://root:@localhost:3306/awesome_pizza?charset=utf8mb4",
)

engine = create_engine(DATABASE_URL, pool_pre_ping=True)
SessionLocal = sessionmaker(engine, expire_on_commit=False)

# Seed data, inserted on startup when the tables are empty
SEED_MENU: list[MenuEntry] = [
    MenuEntry(
        name="Margherita Pizza",
        description="Classic pizza with fresh tomatoes, mozzarella cheese, and basil",
        imageUrl="assets/origs/margherita.png",
    ),
    MenuEntry(
        name="Pepperoni Pizza",
        description="Traditional pizza topped with pepperoni and mozzarella cheese",
        imageUrl="assets/origs/pepperoni.png",
    ),
    MenuEntry(
        name="Quattro Stagioni",
        description="Four seasons pizza with artichokes, ham, mushrooms, and olives",
        imageUrl="assets/origs/quattro.png",
    ),
    MenuEntry(
        name="Vegetarian Delight",
        description="Fresh vegetables including bell peppers, onions, mushrooms, and tomatoes",
        imageUrl="assets/origs/vegetarian.png",
    ),
    MenuEntry(
        name="BBQ Chicken Pizza",
        description="Grilled chicken with BBQ sauce, red onions, and cilantro",
        imageUrl="assets/origs/bbq-chicken.png",
    ),
]

SEED_ORDERS: list[Order] = [
    Order(
        id="order-001",
        sender="John Doe",
        status="RECEIVED",
        contents=[
            OrderItem(name="Margherita Pizza", quantity=2),
            OrderItem(name="Pepperoni Pizza", quantity=1),
        ],
    ),
    Order(
        id="order-002",
        sender="Jane Smith",
        status="DELIVERING",
        contents=[
            OrderItem(name="Vegetarian Delight", quantity=1),
            OrderItem(name="BBQ Chicken Pizza", quantity=1),
        ],
    ),
    Order(
        id="order-003",
        sender="Mike Johnson",
        status="DELIVERED",
        contents=[OrderItem(name="Quattro Stagioni", quantity=3)],
    ),
]


def generate_order_id() -> str:
    timestamp = int(time.time() * 1000)
    return f"order-{timestamp}-{random.randint(0, 999)}"


def find_order_by_id(order_id: str) -> Order | None:
    with SessionLocal() as session:
        row = _get_order_row(session, order_id)
        return _to_order(row) if row else None


def list_orders() -> list[Order]:
    with SessionLocal() as session:
        rows = session.scalars(select(OrderRow).order_by(OrderRow.seq)).all()
        return [_to_order(row) for row in rows]


def get_daily_menu() -> list[MenuEntry]:
    with SessionLocal() as session:
        rows = session.scalars(select(MenuEntryRow).order_by(MenuEntryRow.id)).all()
        return [MenuEntry(name=r.name, description=r.description, imageUrl=r.image_url) for r in rows]


def update_order_by_id(order_id: str, updates: dict) -> Order | None:
    with SessionLocal.begin() as session:
        row = _get_order_row(session, order_id)
        if row is None:
            return None
        if "sender" in updates:
            row.sender = updates["sender"]
        if "status" in updates:
            row.status = updates["status"]
        if "contents" in updates:
            row.items = _to_item_rows(updates["contents"])
        session.flush()
        return _to_order(row)


def add_order(sender: str, contents: list[OrderItem]) -> Order:
    new_order = Order(id=generate_order_id(), sender=sender, status="RECEIVED", contents=contents)
    with SessionLocal.begin() as session:
        session.add(_to_order_row(new_order))
    return new_order


def delete_order_by_id(order_id: str) -> Order | None:
    with SessionLocal.begin() as session:
        row = _get_order_row(session, order_id)
        if row is None:
            return None
        deleted = _to_order(row)
        session.delete(row)
        return deleted


def init_db() -> None:
    Base.metadata.create_all(engine)
    with SessionLocal.begin() as session:
        if session.scalar(select(MenuEntryRow.id).limit(1)) is None:
            session.add_all(
                MenuEntryRow(name=m.name, description=m.description, image_url=m.imageUrl) for m in SEED_MENU
            )
        if session.scalar(select(OrderRow.seq).limit(1)) is None:
            session.add_all(_to_order_row(o) for o in SEED_ORDERS)


def _get_order_row(session: Session, order_id: str) -> OrderRow | None:
    return session.scalar(select(OrderRow).where(OrderRow.id == order_id))


def _to_item_rows(contents: list[OrderItem]) -> list[OrderItemRow]:
    return [OrderItemRow(position=i, name=item.name, quantity=item.quantity) for i, item in enumerate(contents)]


def _to_order_row(order: Order) -> OrderRow:
    return OrderRow(id=order.id, sender=order.sender, status=order.status, items=_to_item_rows(order.contents))


def _to_order(row: OrderRow) -> Order:
    return Order(
        id=row.id,
        sender=row.sender,
        status=row.status,
        contents=[OrderItem(name=i.name, quantity=i.quantity) for i in row.items],
    )
