import os

os.environ["MUXU_DATABASE_URL"] = "sqlite:///./test-muxu.db"
os.environ["MUXU_JWT_SECRET"] = "pytest-secret-with-at-least-thirty-two-bytes"

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from muxu_api import models  # noqa: F401
from muxu_api.database import Base
from muxu_api.main import app, session_dependency


@pytest.fixture
def client():
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    Base.metadata.create_all(engine)
    sessions = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)
    with sessions() as seed:
        seed.add_all(
            [
                models.Material(
                    slug=f"material-{index}",
                    name=f"测试木材 {index}",
                    scientific_name="Testus woodus",
                    color="#dbb883",
                    grain="测试纹理",
                    uses="测试用途",
                    tips="测试提示",
                    price_per_m3=1000 + index,
                    source_url="https://www.wood-database.com/",
                )
                for index in range(6)
            ]
            + [
                models.WorkshopTool(
                    slug=slug,
                    name=name,
                    category="测试",
                    description="测试描述",
                    practice="测试练习",
                    sort_order=order,
                )
                for order, (slug, name) in enumerate(
                    [("try-square", "角尺"), ("hand-plane", "木刨")]
                )
            ]
        )
        seed.commit()

    def override_session():
        with sessions() as session:
            yield session

    app.dependency_overrides[session_dependency] = override_session
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()
    Base.metadata.drop_all(engine)
    engine.dispose()


@pytest.fixture
def design():
    return {
        "index": 0,
        "kind": "side-table",
        "w": 420,
        "d": 320,
        "h": 480,
        "species": 0,
        "shelves": 1,
        "joint": 0,
        "goal": 0,
    }
