from sqlalchemy import Enum, ForeignKey, Integer, String
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship

ORDER_STATUSES = ("RECEIVED", "DELIVERING", "DELIVERED", "CANCELED")


class Base(DeclarativeBase):
    pass


class MenuEntryRow(Base):
    __tablename__ = "menu_entries"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(255))
    description: Mapped[str] = mapped_column(String(1024))
    image_url: Mapped[str] = mapped_column(String(512))


class OrderRow(Base):
    __tablename__ = "orders"

    # seq preserves insertion order; id is the public "order-..." identifier
    seq: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    id: Mapped[str] = mapped_column(String(64), unique=True)
    sender: Mapped[str] = mapped_column(String(255))
    status: Mapped[str] = mapped_column(Enum(*ORDER_STATUSES, name="order_status"))
    items: Mapped[list["OrderItemRow"]] = relationship(
        back_populates="order",
        cascade="all, delete-orphan",
        order_by="OrderItemRow.position",
    )


class OrderItemRow(Base):
    __tablename__ = "order_items"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    order_seq: Mapped[int] = mapped_column(ForeignKey("orders.seq", ondelete="CASCADE"))
    position: Mapped[int] = mapped_column(Integer)
    name: Mapped[str] = mapped_column(String(255))
    quantity: Mapped[int] = mapped_column(Integer)
    order: Mapped[OrderRow] = relationship(back_populates="items")
