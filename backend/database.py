"""
FILE: backend/database.py
ORDER: Create this FIRST — everything else imports from here.

WHY THIS FILE EXISTS:
  Centralises all database connection logic so main.py never
  touches connection strings directly. Swap SQLite → PostgreSQL
  by changing DATABASE_URL in .env — zero other code changes.

WHAT CHANGED vs original:
  1. Reads DATABASE_URL from .env (was hardcoded sqlite path).
  2. Added pool_pre_ping=True  → detects stale connections after
     the database restarts without crashing the server.
  3. Added connect_args guard — SQLite needs check_same_thread=False
     but PostgreSQL does NOT accept that argument, so we detect
     the driver and pass the right args automatically.
  4. Exposed engine at module level so Alembic migrations can
     import it without re-creating a second connection.
"""

import os
from dotenv import load_dotenv
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker, DeclarativeBase

load_dotenv()

DATABASE_URL: str = os.getenv("DATABASE_URL", "sqlite:///./kalsekar.db")

# SQLite needs check_same_thread=False because FastAPI runs
# handlers on different threads. PostgreSQL must NOT receive
# this argument — it will raise TypeError.
_is_sqlite = DATABASE_URL.startswith("sqlite")
_connect_args = {"check_same_thread": False} if _is_sqlite else {}

engine = create_engine(
    DATABASE_URL,
    connect_args=_connect_args,
    # pool_pre_ping: before handing a connection from the pool,
    # SQLAlchemy sends a lightweight "SELECT 1" to verify it is
    # still alive. Prevents "server closed the connection" errors
    # after the DB restarts or a network hiccup.
    pool_pre_ping=True,
)

# SQLite WAL mode — allows one writer + multiple readers simultaneously.
# Without this, concurrent attendance submissions can hit "database locked".
# Has zero effect on PostgreSQL (engine ignores unknown PRAGMAs).
if _is_sqlite:
    @event.listens_for(engine, "connect")
    def _set_wal_mode(dbapi_conn, _):
        dbapi_conn.execute("PRAGMA journal_mode=WAL")
        dbapi_conn.execute("PRAGMA synchronous=NORMAL")

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    """
    All ORM models inherit from this single Base.
    Call Base.metadata.create_all(engine) once at startup
    to create missing tables without touching existing data.
    """
    pass


def get_db():
    """
    FastAPI dependency — yields a database session and guarantees
    it is closed even if the request raises an exception.

    Usage in route:
        @app.post("/attend")
        def mark(db: Session = Depends(get_db)):
            ...
    """
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
