# 木序 API

FastAPI + SQLAlchemy 2 + PostgreSQL。接口文档在启动后由 `/docs` 和 `/openapi.json` 提供。

## 本地启动

```powershell
cd F:\wood-working\apps\api
py -3.13 -m venv .venv
.venv\Scripts\python.exe -m pip install -e ".[dev]"
Copy-Item .env.example .env
docker compose up -d postgres
.venv\Scripts\alembic.exe upgrade head
.venv\Scripts\uvicorn.exe muxu_api.main:app --reload
```

健康检查：`GET http://127.0.0.1:8000/health`。交互式 API：`http://127.0.0.1:8000/docs`。

## 测试

```powershell
.venv\Scripts\pytest.exe
.venv\Scripts\ruff.exe check .
```

测试用临时 SQLite，不依赖正在运行的 PostgreSQL；本地/生产默认连接由 `MUXU_DATABASE_URL` 提供。

## 数据和身份边界

- 账户密码使用带随机盐的 scrypt，数据库只保存派生值。
- API 使用短期 Bearer access token；所有方案、手记、进度和咨询查询均按已认证账户过滤。
- 方案 `data` 采用 JSONB，并保留现有设计器参数键，便于导入 `muxu-review-v1` 本地方案。
- 手记、练习记录和咨询均有独立表；咨询快照保存提交时的方案参数，并可查看历史咨询。后续修改方案不会改写历史需求。
- 客户、咨询沟通、报价草稿、订单及订单事件均按账户隔离。报价按分项成本和预留比例计算，只作为内部草稿，不作为生产结算结论。
- 前端继续保留浏览器本地存储；未登录时不会上传本地数据。登录后可由用户主动导入本地方案，也可在保存方案时同步云端；退出账户不会删除本地记录。

## 运行配置

复制 `.env.example` 为 `.env`，部署时必须替换 JWT 密钥和数据库凭证；PostgreSQL 配置会拒绝默认密钥或少于 32 个字符的密钥。线上需通过 HTTPS 提供 API，并将 `MUXU_CORS_ORIGINS` 限定为正式站点域名。迁移使用 Alembic，服务启动不自动创建表。
