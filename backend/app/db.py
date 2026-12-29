"""Centralized SQLite database connection and non-destructive schema migrations."""
from contextlib import closing
from datetime import datetime, timezone
import os
from pathlib import Path
import sqlite3
import sys

DB = Path(os.getenv("MUDICHIDU_DB_PATH") or (Path(__file__).resolve().parents[1] / "mudichidu.db"))


def utc_now() -> str:
    """Return current UTC ISO timestamp without microseconds."""
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat()


def resolve_db_path(db_path: Path | None = None) -> Path:
    """Resolve DB path while honoring test monkeypatches on app.routes.tasks.DB."""
    if db_path is not None:
        return Path(db_path)
    tasks_mod = sys.modules.get("app.routes.tasks")
    if tasks_mod is not None and hasattr(tasks_mod, "DB"):
        return Path(tasks_mod.DB)
    return DB


def _ensure_column(con: sqlite3.Connection, table: str, column: str, ddl: str) -> None:
    existing = {r["name"] for r in con.execute(f"pragma table_info({table})")}
    if column not in existing:
        con.execute(f"alter table {table} add column {column} {ddl}")


def ensure_schema(con: sqlite3.Connection) -> None:
    """Create tables if missing and apply non-destructive column migrations."""
    con.execute("""create table if not exists tasks (
        id integer primary key,
        title text not null,
        notes text not null default '',
        status text not null default 'Pending',
        remind_at text
    )""")
    for col, ddl in (
        ("context", "text not null default ''"),
        ("history", "text not null default '[]'"),
        ("visitor_id", "text not null default 'default'"),
        ("goal_id", "integer"),
        ("priority", "text not null default 'Medium'"),
        ("due_at", "text"),
        ("estimated_minutes", "integer not null default 15"),
        ("created_at", "text not null default ''"),
        ("completed_at", "text"),
    ):
        _ensure_column(con, "tasks", col, ddl)

    con.execute("""create table if not exists sessions (
        id integer primary key,
        goal text not null,
        blocker text not null,
        reason text not null,
        created text not null default current_timestamp
    )""")
    for col, ddl in (
        ("visitor_id", "text not null default 'default'"),
        ("desired_outcome", "text not null default ''"),
        ("language", "text not null default 'English'"),
        ("prism_type", "text not null default ''"),
        ("prism_probability", "real not null default 0"),
        ("strategy_used", "text not null default ''"),
    ):
        _ensure_column(con, "sessions", col, ddl)

    con.execute("""create table if not exists goals (
        id integer primary key,
        visitor_id text not null default 'default',
        title text not null,
        description text not null default '',
        desired_outcome text not null default '',
        target_date text,
        priority text not null default 'Medium',
        status text not null default 'Active',
        category text not null default 'General',
        created_at text not null default '',
        completed_at text
    )""")

    con.execute("""create table if not exists milestones (
        id integer primary key,
        visitor_id text not null default 'default',
        goal_id integer not null,
        title text not null,
        completed integer not null default 0,
        sort_order integer not null default 0,
        created_at text not null default '',
        completed_at text
    )""")

    con.execute("""create table if not exists recovery_attempts (
        id integer primary key,
        visitor_id text not null default 'default',
        task_id integer not null,
        previous_blocker text not null default '',
        new_blocker text not null default '',
        same_blocker integer not null default 0,
        question text not null,
        answer text not null,
        suggested_approach text not null default '',
        micro_action text not null,
        smaller_steps text not null default '[]',
        why_easier text not null default '',
        model_used text not null default '',
        outcome text not null default 'pending',
        duration_seconds integer not null default 300,
        created_at text not null default '',
        completed_at text
    )""")

    con.execute("""create table if not exists memory_items (
        id integer primary key,
        visitor_id text not null default 'default',
        kind text not null,
        title text not null,
        content text not null,
        blocker_type text not null default '',
        evidence text not null default '',
        source_type text not null default '',
        source_id integer,
        created_at text not null default ''
    )""")

    con.execute("""create table if not exists schedule_blocks (
        id integer primary key,
        visitor_id text not null default 'default',
        task_id integer,
        title text not null,
        block_date text not null,
        start_time text not null,
        end_time text not null,
        notes text not null default '',
        status text not null default 'Scheduled',
        created_at text not null default ''
    )""")

    con.execute("""create table if not exists email_drafts (
        id integer primary key,
        visitor_id text not null default 'default',
        task_id integer,
        prompt text not null,
        recipient_context text not null default '',
        tone text not null default 'Professional',
        subject text not null,
        body text not null,
        language text not null default 'English',
        status text not null default 'Draft',
        created_at text not null default ''
    )""")

    con.execute("""create table if not exists user_settings (
        visitor_id text primary key,
        display_name text not null default 'Explorer',
        preferred_language text not null default 'English',
        voice_auto_speak integer not null default 0,
        voice_speaker text not null default 'shubh_en_recovery',
        browser_notifications integer not null default 1,
        memory_enabled integer not null default 1,
        theme_variant text not null default 'navy-amber',
        updated_at text not null default ''
    )""")

    con.execute("""create table if not exists chat_messages (
        id integer primary key,
        visitor_id text not null default 'default',
        role text not null,
        content text not null,
        actions_json text not null default '[]',
        trace_json text not null default '[]',
        created_at text not null default ''
    )""")

    con.execute("""create table if not exists users (
        id integer primary key,
        email text not null unique,
        name text not null,
        password_hash text not null,
        salt text not null,
        visitor_id text not null unique,
        preferred_language text not null default 'English',
        created_at text not null default '',
        last_login_at text not null default ''
    )""")
    _ensure_column(con, "users", "email_verified", "integer not null default 0")

    con.execute("""create table if not exists auth_sessions (
        token_hash text primary key,
        user_id integer not null,
        expires_at text not null,
        created_at text not null default ''
    )""")

    con.execute("""create table if not exists email_tokens (
        id integer primary key,
        email text not null,
        purpose text not null,
        code_hash text not null,
        attempts integer not null default 0,
        expires_at text not null,
        used_at text not null default '',
        created_at text not null default ''
    )""")


def run(sql: str, args=(), db_path: Path | None = None):
    """Execute a SQL statement with automatic schema initialization and return (rows, rowcount)."""
    target = resolve_db_path(db_path)
    target.parent.mkdir(parents=True, exist_ok=True)
    with closing(sqlite3.connect(target)) as con, con:
        con.row_factory = sqlite3.Row
        ensure_schema(con)
        cur = con.execute(sql, args)
        return [dict(r) for r in cur.fetchall()], cur.rowcount


def insert(sql: str, args=(), db_path: Path | None = None) -> int:
    """Execute an INSERT statement and return the newly inserted row id."""
    target = resolve_db_path(db_path)
    target.parent.mkdir(parents=True, exist_ok=True)
    with closing(sqlite3.connect(target)) as con, con:
        con.row_factory = sqlite3.Row
        ensure_schema(con)
        cur = con.execute(sql, args)
        return cur.lastrowid
