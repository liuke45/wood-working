"""V24/V25: run explicitly via `python scripts/muxu.py postgres`."""

import os
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event, make_url
from sqlalchemy.exc import DBAPIError
from sqlalchemy.orm import sessionmaker

from muxu_api.main import app, session_dependency


@pytest.fixture(scope="module")
def pg():
    # Never fall back to the application database or the developer's .env.
    raw = os.environ.get("MUXU_TEST_POSTGRES_URL")
    if not raw:
        pytest.fail("Set MUXU_TEST_POSTGRES_URL to a local PostgreSQL test instance")
    url = make_url(raw)
    if (
        url.drivername != "postgresql+psycopg"
        or url.host not in {"127.0.0.1", "localhost", "::1"}
        or url.query
        or url.database != "muxu_ci"
    ):
        pytest.fail("Expected postgresql+psycopg on localhost, database muxu_ci, no options")

    schema = f"muxu_test_{uuid4().hex}"
    scoped = url.update_query_dict({"options": f"-csearch_path={schema} -cstatement_timeout=15000"})
    admin = create_engine(url)
    engine = create_engine(scoped)
    try:
        with admin.begin() as conn:
            conn.exec_driver_sql(f"CREATE SCHEMA {schema}")
        try:
            subprocess.run(
                [sys.executable, "-m", "alembic", "upgrade", "head"],
                env={
                    **os.environ,
                    "MUXU_DATABASE_URL": scoped.render_as_string(hide_password=False),
                },
                check=True,
            )
            with engine.connect() as conn:
                assert conn.exec_driver_sql("SELECT current_schema()").scalar_one() == schema
                conn.exec_driver_sql("SELECT version_num FROM alembic_version").scalar_one()
            yield engine
        finally:
            engine.dispose()
            with admin.begin() as conn:
                conn.exec_driver_sql(f"DROP SCHEMA {schema} CASCADE")
    finally:
        admin.dispose()


@pytest.fixture
def api(pg, monkeypatch):
    sessions = sessionmaker(bind=pg, autoflush=False, expire_on_commit=False)

    def request_session():
        with sessions() as session:
            yield session

    monkeypatch.setitem(app.dependency_overrides, session_dependency, request_session)
    with TestClient(app) as client:
        account = (
            client.post(
                "/api/v1/auth/register",
                json={"email": f"test-{uuid4().hex}@example.com", "password": "woodwork-safe-123"},
            )
            .raise_for_status()
            .json()
        )
        client.headers["Authorization"] = f"Bearer {account['access_token']}"
        yield client


def confirm(api, design):
    inquiry = (
        api.post("/api/v1/inquiries", json={"project_data": design, "message": "事务验收"})
        .raise_for_status()
        .json()
    )
    path = f"/api/v1/inquiries/{inquiry['id']}"
    api.put(
        path + "/quote",
        json=dict(
            material_cost=100,
            hardware_cost=1,
            labor_cost=1,
            finishing_cost=0,
            shipping_cost=0,
            reserve_percent=10,
        ),
    ).raise_for_status()
    return api.post(path + "/order", json={"status": "confirmed"}).raise_for_status().json()["id"]


@pytest.fixture
def item(api):
    return (
        api.post("/api/v1/stock", json=dict(action="receive", quantity=1, name="板材", unit="张"))
        .raise_for_status()
        .json()[0]["id"]
    )


def reserve(api, item, order):
    return api.post(
        "/api/v1/stock", json=dict(action="reserve", item_id=item, quantity=1, order_id=order)
    )


def race(pg, sql_fragment, request, choices):
    # Both requests must reach the contested statement on separate backend connections.
    barrier = Barrier(2, timeout=8)
    pids = []

    def synchronize(conn, cursor, statement, parameters, context, executemany):
        if sql_fragment in statement and (context.isupdate or "FOR UPDATE" in statement):
            pids.append(conn.connection.driver_connection.info.backend_pid)
            barrier.wait()

    event.listen(pg, "before_cursor_execute", synchronize)
    try:
        with ThreadPoolExecutor(max_workers=2) as pool:
            responses = list(pool.map(request, choices))
    finally:
        event.remove(pg, "before_cursor_execute", synchronize)
    assert len(set(pids)) == 2
    codes = [response.status_code for response in responses]
    assert sorted(codes) == [200, 409]
    return choices[codes.index(200)]


def snapshot(api):
    return {
        key: api.get(f"/api/v1/{key}").raise_for_status().json()
        for key in ("orders", "inquiries", "stock")
    }


def check_stock(row, balances, actions):
    assert (row["balance"], row["held"], row["available"]) == balances
    assert [(e["action"], e["order_id"], e["quantity"]) for e in row["entries"]] == actions


def test_v24_last_unit(pg, api, design, item):
    orders = [confirm(api, design) for _ in range(2)]
    winner = race(pg, "FROM stock_items", lambda order: reserve(api, item, order), orders)
    (row,) = snapshot(api)["stock"]
    check_stock(row, (1, 1, 0), [("reserve", winner, 1), ("receive", None, 1)])


def test_v24_start_or_cancel(pg, api, design, item):
    order = confirm(api, design)
    reserve(api, item, order).raise_for_status()

    def transition(status):
        return api.patch(f"/api/v1/orders/{order}/status", json={"status": status})

    winner = race(pg, "UPDATE orders SET", transition, ["in_production", "cancelled"])
    state = snapshot(api)
    (current,) = state["orders"]
    assert current["status"] == winner
    assert [e["status"] for e in current["events"]] == ["confirmed", winner]
    cancelled = winner == "cancelled"
    assert state["inquiries"][0]["status"] == ("closed" if cancelled else "in_production")
    check_stock(
        state["stock"][0],
        (1, 0, 1) if cancelled else (0, 0, 0),
        [
            ("release" if cancelled else "issue", order, 1),
            ("reserve", order, 1),
            ("receive", None, 1),
        ],
    )


@pytest.mark.parametrize("table", ["order_events", "stock_moves"])
def test_v25_failed_commit_and_retry(pg, api, design, item, table):
    order = confirm(api, design)
    reserve(api, item, order).raise_for_status()
    before = snapshot(api)
    path = f"/api/v1/orders/{order}/status"
    start = {"status": "in_production", "note": "开工"}
    # A deferred trigger fails at COMMIT, after the related writes have reached PostgreSQL.
    with pg.begin() as conn:
        conn.exec_driver_sql("""
            CREATE OR REPLACE FUNCTION reject_write() RETURNS trigger LANGUAGE plpgsql AS $$
            BEGIN RAISE EXCEPTION 'V25 forced failure'; END; $$
        """)
        conn.exec_driver_sql(f"""
            CREATE CONSTRAINT TRIGGER v25_fail AFTER INSERT ON {table}
            DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION reject_write()
        """)
    try:
        with pytest.raises(DBAPIError, match="V25 forced failure"):
            api.patch(path, json=start)
        assert snapshot(api) == before
    finally:
        with pg.begin() as conn:
            conn.exec_driver_sql(f"DROP TRIGGER v25_fail ON {table}")
    api.patch(path, json=start).raise_for_status()
    state = snapshot(api)
    assert state["inquiries"][0]["status"] == "in_production"
    assert [e["status"] for e in state["orders"][0]["events"]] == ["confirmed", "in_production"]
    check_stock(
        state["stock"][0],
        (0, 0, 0),
        [("issue", order, 1), ("reserve", order, 1), ("receive", None, 1)],
    )
