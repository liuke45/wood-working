def register(client, email="maker@example.com"):
    response = client.post(
        "/api/v1/auth/register", json={"email": email, "password": "woodwork-safe-123"}
    )
    assert response.status_code == 201
    return response.json()


def headers(token):
    return {"Authorization": f"Bearer {token}"}


def test_health_openapi_and_auth_required(client):
    assert client.get("/health").json() == {"status": "ok", "service": "muxu-api"}
    schema = client.get("/openapi.json").json()
    assert "/api/v1/projects" in schema["paths"]
    assert client.get("/api/v1/projects").status_code == 401


def test_public_material_and_tool_catalog(client):
    materials = client.get("/api/v1/catalog/materials")
    tools = client.get("/api/v1/catalog/tools")
    assert materials.status_code == 200
    assert tools.status_code == 200
    assert len(materials.json()) == 6
    assert materials.json()[0]["price_per_m3"] > 0
    assert {tool["slug"] for tool in tools.json()} >= {"try-square", "hand-plane"}
    assert tools.json() == sorted(tools.json(), key=lambda item: (item["sort_order"], item["id"]))


def test_customer_inquiry_communication_quote_order_and_isolation(client, design):
    account = register(client)
    other = register(client, "other-maker@example.com")
    auth = headers(account["access_token"])
    foreign = headers(other["access_token"])
    customer = client.post(
        "/api/v1/customers",
        headers=auth,
        json={"name": "林先生", "contact": "lin@example.com"},
    )
    assert customer.status_code == 201
    customer_id = customer.json()["id"]
    assert client.get("/api/v1/customers", headers=foreign).json() == []
    inquiry = client.post(
        "/api/v1/inquiries",
        headers=auth,
        json={"project_data": design, "message": "窗边定制", "customer_id": customer_id},
    )
    inquiry_id = inquiry.json()["id"]
    assert inquiry.json()["customer_id"] == customer_id
    assert (
        client.post(
            f"/api/v1/inquiries/{inquiry_id}/communications",
            headers=auth,
            json={"body": "已确认可用空间"},
        ).status_code
        == 201
    )
    assert (
        client.get(f"/api/v1/inquiries/{inquiry_id}/communications", headers=foreign).status_code
        == 404
    )
    quote = client.put(
        f"/api/v1/inquiries/{inquiry_id}/quote",
        headers=auth,
        json={
            "material_cost": 1000,
            "hardware_cost": 200,
            "labor_cost": 800,
            "finishing_cost": 300,
            "shipping_cost": 100,
            "reserve_percent": 10,
            "notes": "内部草稿",
        },
    )
    assert quote.status_code == 200
    assert quote.json()["total"] == 2640
    path = f"/api/v1/inquiries/{inquiry_id}"
    assert client.get(path + "/quote", headers=foreign).status_code == 404
    assert (
        client.post(path + "/order", headers=auth, json={"status": "completed"}).status_code == 409
    )
    order = client.post(
        f"/api/v1/inquiries/{inquiry_id}/order", headers=auth, json={"status": "confirmed"}
    )
    assert order.status_code == 200
    bill = order.json()["bill"]
    assert bill["version"] == 1
    assert bill["parts"][0][1:] == [1, design["w"], design["d"], 24]
    assert client.get("/api/v1/orders", headers=auth).json()[0]["bill"] == bill
    assert client.get("/api/v1/orders", headers=foreign).json() == []
    assert len(order.json()["events"]) == 1
    updated = client.patch(
        f"/api/v1/orders/{order.json()['id']}/status",
        headers=auth,
        json={"status": "in_production", "note": "开始制作"},
    )
    assert updated.status_code == 200
    assert [event["status"] for event in updated.json()["events"]] == [
        "confirmed",
        "in_production",
    ]
    endpoint = f"/api/v1/orders/{order.json()['id']}/status"
    assert client.patch(endpoint, headers=foreign, json={"status": "ready"}).status_code == 404
    for target in ["confirmed", "completed", "in_production"]:
        assert client.patch(endpoint, headers=auth, json={"status": target}).status_code == 409
    changed = {**quote.json(), "material_cost": 1}
    assert client.put(path + "/quote", headers=auth, json=changed).status_code == 409
    assert client.get(path + "/quote", headers=auth).json()["total"] == 2640
    for target in ["ready", "completed"]:
        assert client.patch(endpoint, headers=auth, json={"status": target}).status_code == 200
    assert client.patch(endpoint, headers=auth, json={"status": "cancelled"}).status_code == 409
    assert len(client.get("/api/v1/orders", headers=auth).json()[0]["events"]) == 4
    assert client.get("/api/v1/inquiries", headers=auth).json()[0]["status"] == "completed"


def test_account_auth_and_duplicate_email(client):
    created = register(client)
    assert created["token_type"] == "bearer"
    assert len(created["refresh_token"]) >= 20
    assert (
        client.get("/api/v1/auth/me", headers=headers(created["access_token"])).json()["email"]
        == "maker@example.com"
    )
    assert (
        client.post(
            "/api/v1/auth/register",
            json={"email": "MAKER@example.com", "password": "woodwork-safe-123"},
        ).status_code
        == 409
    )
    login = client.post(
        "/api/v1/auth/login", json={"email": "maker@example.com", "password": "woodwork-safe-123"}
    )
    assert login.status_code == 200
    assert (
        client.post(
            "/api/v1/auth/login", json={"email": "maker@example.com", "password": "wrong-password"}
        ).status_code
        == 401
    )


def test_refresh_rotation_and_logout_revocation(client):
    created = register(client)
    refreshed = client.post(
        "/api/v1/auth/refresh",
        json={"refresh_token": created["refresh_token"]},
    )
    assert refreshed.status_code == 200
    next_token = refreshed.json()
    assert next_token["refresh_token"] != created["refresh_token"]
    rotated = client.post(
        "/api/v1/auth/refresh",
        json={"refresh_token": created["refresh_token"]},
    )
    assert rotated.status_code == 401
    logout = client.post(
        "/api/v1/auth/logout",
        json={"refresh_token": next_token["refresh_token"]},
    )
    assert logout.status_code == 204
    assert (
        client.post(
            "/api/v1/auth/refresh",
            json={"refresh_token": next_token["refresh_token"]},
        ).status_code
        == 401
    )


def test_projects_revision_conflict_and_owner_isolation(client, design):
    first = register(client)
    second = register(client, "other@example.com")
    own = headers(first["access_token"])
    foreign = headers(second["access_token"])
    created = client.post("/api/v1/projects", headers=own, json={"name": "窗边几", "data": design})
    assert created.status_code == 201
    project = created.json()
    assert client.get("/api/v1/projects", headers=foreign).json() == []
    assert client.get(f"/api/v1/projects/{project['id']}", headers=foreign).status_code == 404
    updated = client.put(
        f"/api/v1/projects/{project['id']}",
        headers=own,
        json={"name": "新窗边几", "data": design, "revision": 1},
    )
    assert updated.status_code == 200 and updated.json()["revision"] == 2
    conflict = client.put(
        f"/api/v1/projects/{project['id']}",
        headers=own,
        json={"name": "旧内容", "data": design, "revision": 1},
    )
    assert conflict.status_code == 409
    assert client.delete(f"/api/v1/projects/{project['id']}", headers=foreign).status_code == 404


def test_notes_progress_and_inquiry(client, design):
    account = register(client)
    auth = headers(account["access_token"])
    note = client.post("/api/v1/notes", headers=auth, json={"body": "试装榫肩贴合"})
    assert note.status_code == 201
    assert client.get("/api/v1/notes", headers=auth).json()[0]["body"] == "试装榫肩贴合"
    note_id = note.json()["id"]
    edited = client.put(
        f"/api/v1/notes/{note_id}",
        headers=auth,
        json={"body": "试装后榫肩已贴合"},
    )
    assert edited.status_code == 200
    assert edited.json()["body"] == "试装后榫肩已贴合"
    assert client.put(
        "/api/v1/workshop/progress", headers=auth, json={"steps": ["刨削", "刨削", "试装"]}
    ).json()["steps"] == ["刨削", "试装"]
    inquiry = client.post(
        "/api/v1/inquiries",
        headers=auth,
        json={"project_data": design, "message": "窗边位置，想确认进深"},
    )
    assert inquiry.status_code == 201
    assert inquiry.json()["project_data"]["w"] == 420
    assert inquiry.json()["status"] == "received"
    assert client.get("/api/v1/inquiries", headers=auth).json()[0]["id"] == inquiry.json()["id"]


def test_legacy_local_design_without_kind_is_accepted(client, design):
    account = register(client)
    legacy = {key: value for key, value in design.items() if key != "kind"}
    response = client.post(
        "/api/v1/projects",
        headers=headers(account["access_token"]),
        json={"name": "旧本地方案", "data": legacy},
    )
    assert response.status_code == 201
    assert response.json()["data"]["kind"] == "side-table"


def test_all_six_templates_and_dimension_validation(client, design):
    account = register(client)
    auth = headers(account["access_token"])
    kinds = ["side-table", "bedside", "coffee-table", "plant-stand", "desk", "bookcase"]
    for index, kind in enumerate(kinds):
        template = {**design, "index": index, "kind": kind}
        response = client.post(
            "/api/v1/projects",
            headers=auth,
            json={"name": f"模板 {index}", "data": template},
        )
        assert response.status_code == 201
        assert response.json()["data"]["kind"] == kind
    invalid = {**design, "w": 199}
    response = client.post(
        "/api/v1/projects",
        headers=auth,
        json={"name": "不合法尺寸", "data": invalid},
    )
    assert response.status_code == 422


def test_documented_contract_routes_and_responses(client):
    schema = client.get("/openapi.json").json()
    assert schema["info"]["version"] == "0.1.0"
    assert schema["paths"]["/api/v1/projects"]["get"]["responses"]["200"]
    assert schema["paths"]["/api/v1/projects/{project_id}"]["put"]["responses"]["200"]
    assert schema["paths"]["/api/v1/inquiries"]["post"]["responses"]["201"]


def test_cors_configuration_accepts_json_environment(monkeypatch):
    from muxu_api.config import Settings

    monkeypatch.setenv(
        "MUXU_CORS_ORIGINS",
        '["https://muxu.example", "http://localhost:3000"]',
    )
    settings = Settings(_env_file=None)
    assert settings.cors_origins == ["https://muxu.example", "http://localhost:3000"]


def test_postgres_requires_a_strong_jwt_secret():
    from pydantic import ValidationError

    from muxu_api.config import Settings

    try:
        Settings(
            _env_file=None,
            database_url="postgresql+psycopg://muxu:secret@localhost/muxu",
            jwt_secret="local-development-secret-change-before-deployment",
        )
    except ValidationError:
        pass
    else:
        raise AssertionError("PostgreSQL must reject the development JWT secret")


def test_cancel_and_close_inquiries(client, design):
    auth = headers(register(client)["access_token"])
    quote = dict(
        material_cost=101,
        hardware_cost=0,
        labor_cost=0,
        finishing_cost=0,
        shipping_cost=0,
        reserve_percent=10,
    )
    for steps in [[], ["in_production"], ["in_production", "ready"]]:
        inquiry = client.post(
            "/api/v1/inquiries", headers=auth, json={"project_data": design, "message": "取消测试"}
        ).json()
        path = "/api/v1/inquiries/" + inquiry["id"]

        def change(url, target):
            return client.patch(url + "/status", headers=auth, json={"status": target})

        for target in ["quoted", "in_production", "completed"]:
            assert change(path, target).status_code == 409
        assert change(path, "closed").status_code == 200
        assert client.put(path + "/quote", headers=auth, json=quote).status_code == 409
        assert change(path, "reviewing").status_code == 200
        assert client.put(path + "/quote", headers=auth, json=quote).json()["total"] == 112
        order = client.post(path + "/order", headers=auth, json={"status": "confirmed"}).json()
        assert (
            client.post(path + "/order", headers=auth, json={"status": "confirmed"}).status_code
            == 409
        )
        assert change(path, "closed").status_code == 409
        url = "/api/v1/orders/" + order["id"]
        for step in steps:
            assert change(url, step).status_code == 200
        result = change(url, "cancelled").json()
        assert [e["status"] for e in result["events"]] == ["confirmed", *steps, "cancelled"]
        assert change(url, "completed").status_code == 409
        assert change(path, "reviewing").status_code == 409
        assert client.put(path + "/quote", headers=auth, json=quote).status_code == 409
        rows = client.get("/api/v1/inquiries", headers=auth).json()
        assert next(r for r in rows if r["id"] == inquiry["id"])["status"] == "closed"


def test_stock_flow(client, design):
    auth = headers(register(client)["access_token"])
    foreign = headers(register(client, "second@example.com")["access_token"])
    url = "/api/v1/stock"
    item = client.post(
        url, headers=auth, json=dict(action="receive", quantity=10, name="板材", unit="张")
    ).json()[0]["id"]
    assert client.get(url, headers=foreign).json() == []
    assert (
        client.post(
            url, headers=foreign, json=dict(action="receive", item_id=item, quantity=1)
        ).status_code
        == 404
    )

    def balances():
        row = client.get(url, headers=auth).json()[0]
        return row["balance"], row["held"], row["available"]

    for start in [False, True]:
        iq = client.post(
            "/api/v1/inquiries", headers=auth, json=dict(project_data=design, message="库存测试")
        ).json()["id"]
        path = "/api/v1/inquiries/" + iq
        client.put(
            path + "/quote",
            headers=auth,
            json=dict(
                material_cost=100,
                hardware_cost=1,
                labor_cost=1,
                finishing_cost=0,
                shipping_cost=0,
                reserve_percent=10,
            ),
        )
        order = client.post(path + "/order", headers=auth, json={"status": "confirmed"}).json()[
            "id"
        ]
        endpoint = "/api/v1/orders/" + order + "/status"

        def move(action, q):
            return client.post(
                url,
                headers=auth,
                json=dict(action=action, item_id=item, order_id=order, quantity=q),
            ).status_code

        assert move("reserve", 8) == 200
        assert move("reserve", 3) == 409
        assert move("release", 9) == 409
        assert move("release", 1) == 200
        assert balances() == (10, 7, 3)
        if start:
            assert (
                client.patch(endpoint, headers=auth, json={"status": "in_production"}).status_code
                == 200
            )
            assert balances() == (3, 0, 3)
        assert client.patch(endpoint, headers=auth, json={"status": "cancelled"}).status_code == 200
        assert move("reserve", 1) == 409
        assert balances() == ((3, 0, 3) if start else (10, 0, 10))
        if not start:
            assert move("return", 1) == 409
        else:
            assert move("return", 2) == 200
            assert balances() == (5, 0, 5)
            assert move("return", 6) == 409
            assert move("return", 5) == 200
            assert move("return", 1) == 409
            assert balances() == (10, 0, 10)


def test_outlays(client):
    from uuid import uuid4

    auth = headers(register(client)["access_token"])
    url = "/api/v1/business/outlays"
    client.post(
        "/api/v1/stock",
        headers=auth,
        json=dict(
            action="receive",
            name="白橡木",
            unit="张",
            quantity=10,
            unit_price=1250,
            supplier="木场",
            batch="A01",
        ),
    )
    batch = client.get(url, headers=auth).json()["batches"][0]
    assert batch["total"] == 12500
    payment = dict(
        id=str(uuid4()), day="2025-01-01", amount=5000, category="采购付款", move_id=batch["id"]
    )

    def post(**args):
        return client.post(url, headers=auth, json=payment | args)

    assert post().json()["batches"][0]["paid"] == 5000
    assert post().status_code == 409
    assert post(id=str(uuid4()), amount=7501).status_code == 409
    assert post(id=str(uuid4()), amount=7500, day="2025-02-01").status_code == 200
    assert post(id=str(uuid4()), amount=1000, category="水电", move_id=None).status_code == 200
    for month, n in [("01", -6000), ("02", -7500)]:
        flow = client.get("/api/v1/business/monthly?month=2025-" + month, headers=auth).json()[
            "cash"
        ]
        assert flow["net_flow"] == n

    f = "/api/v1/business/finance"

    def change(revision, action, **args):
        return client.post(f, headers=auth, json=dict(revision=revision, action=action, **args))

    key = str(batch["id"])
    assert change(0, "账户", account="现金", amount=20000).status_code == 200
    assert change(0, "账户").status_code == 409
    assert (
        change(1, "归属", account="现金", target=payment["id"]).json()["accounts"][1]["balance"]
        == 15000
    )
    assert change(2, "退款", target=key, amount=5001, day="2025-01-02").status_code == 409
    assert change(2, "退款", target=key, amount=1000, day="2025-03-01").status_code == 200
    assert change(3, "应付日", target=key, day="2025-03-02").json()["due"][0]["amount"] == 1000
    assert client.get(url, headers=auth).json()["batches"][0]["paid"] == 11500
    assert post(id=str(uuid4()), amount=1000, day="2025-03-03").status_code == 200
    assert change(4, "冲销", target="refund:2", note="核对").status_code == 409
    assert change(4, "冲销", target=payment["id"], note="错账").status_code == 200
    flow = client.get("/api/v1/business/monthly?month=2025-03", headers=auth).json()["cash"]
    assert (
        flow["refunds"] == 1000
        and flow["net_flow"] == sum(a["end"] - a["start"] for a in flow["accounts"]) == 0
    )


def test_batch_issue(client, design):
    auth = headers(register(client)["access_token"])
    url = "/api/v1/stock"
    for target in ("ready", "cancelled"):
        name = "白橡木 1200×600×24 mm" if target == "ready" else "板材" + target
        items = client.post(
            url,
            headers=auth,
            json=dict(
                action="receive",
                supplier="木场",
                batch="A01",
                unit_price=1250,
                quantity=10,
                name=name,
                unit="张",
            ),
        ).json()
        item = next(r["id"] for r in items if r["name"] == name)
        iq = client.post(
            "/api/v1/inquiries", headers=auth, json=dict(project_data=design, message="分批")
        ).json()["id"]
        path = "/api/v1/inquiries/" + iq
        client.put(
            path + "/quote",
            headers=auth,
            json=dict(
                material_cost=100,
                hardware_cost=1,
                labor_cost=1,
                finishing_cost=0,
                shipping_cost=0,
                reserve_percent=10,
            ),
        )
        order = client.post(path + "/order", headers=auth, json={"status": "confirmed"}).json()[
            "id"
        ]
        endpoint = "/api/v1/orders/" + order + "/status"

        def move(action, q):
            return client.post(
                url,
                headers=auth,
                json=dict(action=action, item_id=item, order_id=order, quantity=q),
            ).status_code

        def balances():
            row = next(r for r in client.get(url, headers=auth).json() if r["id"] == item)
            return row["balance"], row["held"], row["available"]

        if target == "ready":
            bill = next(
                o["bill"]
                for o in client.get("/api/v1/orders", headers=auth).json()
                if o["id"] == order
            )
            label, _, x, y, t = bill["parts"][0]
            board = next(
                r["id"]
                for r in client.post(
                    url,
                    headers=auth,
                    json=dict(
                        action="receive",
                        name=f"{bill['wood']} 2300×1500×{t} mm",
                        quantity=1,
                        unit="张",
                    ),
                ).json()
                if "2300×" in r["name"]
            )
            sheet = dict(item_id=board, cuts=[dict(name=label + " 1", x=0, y=0, length=x, width=y)])

            def apply(action, rev, **kwargs):
                return client.post(
                    url,
                    headers=auth,
                    json=dict(action=action, quantity=1, revision=rev, order_id=order, **kwargs),
                )

            assert apply("save_plan", 0, sheets=[sheet, sheet]).status_code == 422
            assert (
                apply(
                    "save_plan", 0, sheets=[dict(sheet, defect=dict(x=0, y=0, length=1, width=1))]
                ).status_code
                == 422
            )
            second = next(row for row in bill["parts"] if row[1] >= 2)
            label2, _, a, b, c = second
            other = next(
                r["id"]
                for r in client.post(
                    url,
                    headers=auth,
                    json=dict(
                        action="receive",
                        name=f"{bill['wood']} 2400×2100×{c} mm",
                        quantity=1,
                        unit="张",
                    ),
                ).json()
                if "2400×2100" in r["name"]
            )
            pair = [
                dict(item_id=other, cuts=[dict(name=f"{label2} {n}", x=0, y=0, length=a, width=b)])
                for n in (1, 2)
            ]
            assert apply("save_plan", 0, sheets=[sheet, *pair]).status_code == 200
            assert apply("reserve_plan", 1).status_code == 409
            assert all(
                r["held"] == 0
                for r in client.get(url, headers=auth).json()
                if r["id"] in (board, other)
            )
            assert apply("save_plan", 1, sheets=[sheet]).status_code == 200
            assert apply("reserve_plan", 0).status_code == 409
            for _ in range(2):
                response = apply("reserve_plan", 2)
                assert response.status_code == 200
                assert next(r["held"] for r in response.json() if r["id"] == board) == 1
        payments = endpoint.removesuffix("/status") + "/payments"

        def pay(revision, kind, amount, day="2025-01-20"):
            return client.post(
                payments,
                headers=auth,
                json=dict(revision=revision, kind=kind, amount=amount, day=day),
            )

        if target == "ready":
            assert pay(0, "到期日", 0).json()["overdue"]
            assert pay(1, "定金", 3000).json()["balance"] == 8300
            assert pay(1, "定金", 3000).status_code == 409
            assert pay(2, "退款", 3001).status_code == 409
            assert pay(2, "尾款", 8301).status_code == 409
            assert pay(2, "进度款", 3000).status_code == 200
            assert not pay(3, "尾款", 5300).json()["overdue"]
            assert pay(4, "退款", 500, "2025-02-01").json()["net"] == 10800
            for m, n in [("01", 11300), ("02", -500)]:
                assert (
                    client.get("/api/v1/business/monthly?month=2025-" + m, headers=auth).json()[
                        "cash"
                    ]["net"]
                    == n
                )
        else:
            assert pay(0, "定金", 100).status_code == 200
        assert move("reserve", 7) == 200
        assert move("issue", 1) == 409
        assert (
            client.patch(
                endpoint, headers=auth, json=dict(status="in_production", batch_issue=True)
            ).status_code
            == 200
        )
        assert balances() == (10, 7, 3)
        assert move("issue", 3) == 200
        assert balances() == (7, 4, 3)
        assert move("issue", 5) == 409
        assert move("issue", 2) == 200
        if target == "ready":

            def work(step, revision, action="finish", **extra):
                return client.patch(
                    endpoint,
                    headers=auth,
                    json=dict(
                        status="in_production",
                        entry=dict(
                            step=step, revision=revision, minutes=10, action=action, **extra
                        ),
                    ),
                )

            assert work(0, 0, "log", note="备料").status_code == 200
            assert work(0, 0).status_code == 409
            assert (
                client.patch(endpoint, headers=auth, json=dict(status="ready")).status_code == 409
            )
            assert balances() == (5, 2, 3)
            for index in range(9):
                assert work(index, index + 1).status_code == 200
            assert work(8, 10, "check", checks=[]).status_code == 409
            assert work(7, 10, "redo", note="调整组装").json()["work"]["done"] == 7
            assert work(7, 11).status_code == 200
            assert work(8, 12).status_code == 200
            assert work(8, 13, "check", checks=["尺寸外观", "结构稳固", "配件包装"]).json()["work"][
                "checked"
            ]
        assert client.patch(endpoint, headers=auth, json=dict(status=target)).status_code == 200
        if target == "cancelled":
            assert pay(1, "尾款", 10).status_code == 409
            assert pay(1, "退款", 100).json()["balance"] == 0
        assert balances() == (5, 0, 5)
        assert move("issue", 1) == 409
        assert move("return", 6) == 409
        if target == "ready":

            def split(x):
                return client.post(
                    url,
                    headers=auth,
                    json=dict(
                        action="split",
                        item_id=item,
                        order_id=order,
                        quantity=1,
                        rest_length=x,
                        rest_width=300,
                    ),
                )

            assert split(1201).status_code == 422
            assert split(500).status_code == 200
            assert balances() == (5, 0, 5)
            assert move("return", 5) == 409

            def batch(x):
                return client.post(
                    url,
                    headers=auth,
                    json=dict(
                        action="split",
                        item_id=item,
                        order_id=order,
                        quantity=1,
                        pieces=[
                            dict(x=0, y=0, length=400, width=200),
                            dict(x=x, y=0, length=400, width=200),
                            dict(x=0, y=203, length=300, width=100),
                        ],
                    ),
                )

            assert batch(399).status_code == 422
            assert batch(801).status_code == 422
            assert batch(403).status_code == 200
            rows = client.get(url, headers=auth).json()
            assert [r["available"] for r in rows if r["name"] == "白橡木 400×200×24 mm"] == [2]
            assert move("return", 4) == 409
            assert move("return", 3) == 200
            cost_url = endpoint.removesuffix("/status") + "/costs"
            data = client.get(cost_url, headers=auth).json()
            assert data["lines"][0]["suggested"] == 1250
            topped = client.post(
                url,
                headers=auth,
                json=dict(
                    action="receive",
                    item_id=item,
                    quantity=10,
                    unit_price=3000,
                    batch="B02",
                    supplier="木场",
                ),
            ).json()
            row = next(r for r in topped if r["id"] == item)
            assert row["entries"][0]["purchase"]["batch"] == "B02"
            assert client.get(cost_url, headers=auth).json()["lines"][0]["suggested"] == 1250
            assert data["minutes"] == 140 and data["redos"] == 1
            rates = dict(
                revision=0,
                prices={item: 1000},
                hourly=6000,
                manual_minutes=10,
                shipping=100,
                finishing=200,
                extra=0,
                credit=500,
            )
            response = client.put(cost_url, headers=auth, json=rates)
            assert response.status_code == 200, response.text
            data = response.json()
            assert data["revenue"] == 11300  # ceil(102 * 1.10) yuan
            assert data["summary"] == dict(
                materials=2000, labor=15000, total=16800, profit=-5500, variance=6600
            ), data
            assert client.put(cost_url, headers=auth, json=rates).status_code == 409
            assert client.get(cost_url, headers=auth).json() == data
            assert (
                client.patch(endpoint, headers=auth, json=dict(status="completed")).status_code
                == 200
            )
            from datetime import datetime, timedelta, timezone

            month = datetime.now(timezone(timedelta(hours=8))).strftime("%Y-%m")
            url_month = "/api/v1/business/monthly?month=" + month
            stats = client.get(url_month, headers=auth).json()
            assert stats["orders"] == stats["costed"] == stats["reworked"] == 1
            assert (
                stats["profit"] == -5500 and stats["minutes"] == 150 and stats["usage"] == {"张": 2}
            )
            assert (
                client.get("/api/v1/business/monthly?month=2025-13", headers=auth).status_code
                == 422
            )
            assert split(500).status_code == 409
            rows = client.get(url, headers=auth).json()
            assert [r["available"] for r in rows if r["name"] == "白橡木 500×300×24 mm"] == [1]
        else:
            assert move("return", 5) == 200
            assert balances() == (10, 0, 10)
