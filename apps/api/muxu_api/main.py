from collections.abc import Generator
from datetime import UTC, datetime, timedelta
from uuid import UUID

import jwt
from fastapi import Depends, FastAPI, HTTPException, Query, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from muxu_api import finance, outlays, stock
from muxu_api.bill import freeze
from muxu_api.config import get_settings
from muxu_api.costing import Rates, report
from muxu_api.database import get_session
from muxu_api.models import (
    AuthSession,
    Customer,
    Inquiry,
    InquiryCommunication,
    JournalEntry,
    Material,
    Order,
    OrderEvent,
    Project,
    Quote,
    User,
    WorkshopProgress,
    WorkshopTool,
    utc_now,
)
from muxu_api.payments import Payment, ledger
from muxu_api.schemas import (
    AccountCreate,
    CommunicationCreate,
    CommunicationView,
    CustomerCreate,
    CustomerView,
    InquiryCreate,
    InquiryCustomerUpdate,
    InquiryStatusUpdate,
    InquiryView,
    LoginRequest,
    MaterialView,
    NoteCreate,
    NoteView,
    OrderStatusUpdate,
    OrderView,
    ProgressUpdate,
    ProgressView,
    ProjectCreate,
    ProjectUpdate,
    ProjectView,
    QuoteCreate,
    QuoteView,
    RefreshRequest,
    TokenView,
    ToolView,
    UserView,
)
from muxu_api.security import (
    create_access_token,
    create_refresh_token,
    decode_access_token,
    hash_password,
    hash_refresh_token,
    verify_password,
)

settings = get_settings()
app = FastAPI(
    title="木序 MU XU API",
    summary="木序设计方案、制作手记、练习进度与定制咨询 API",
    version="0.1.0",
    openapi_tags=[
        {"name": "系统", "description": "服务状态"},
        {"name": "账户", "description": "注册、登录与当前账户"},
        {"name": "目录", "description": "公开的木材和木工工具目录"},
        {"name": "方案", "description": "用户隔离的家具设计方案"},
        {"name": "手记", "description": "制作与学习记录"},
        {"name": "木工房", "description": "账户练习进度"},
        {"name": "定制咨询", "description": "带设计参数快照的咨询记录"},
        {"name": "客户与订单", "description": "账户隔离的客户、沟通、报价和订单工作流"},
    ],
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
    allow_headers=["Authorization", "Content-Type", "If-Match"],
)
bearer = HTTPBearer(auto_error=False)


def session_dependency() -> Generator[Session, None, None]:
    yield from get_session()


def current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
    session: Session = Depends(session_dependency),
) -> User:
    if credentials is None:
        raise HTTPException(
            status.HTTP_401_UNAUTHORIZED, "请先登录", headers={"WWW-Authenticate": "Bearer"}
        )
    try:
        user_id = decode_access_token(credentials.credentials)
    except (jwt.PyJWTError, ValueError, KeyError):
        raise HTTPException(
            status.HTTP_401_UNAUTHORIZED,
            "登录状态已失效，请重新登录",
            headers={"WWW-Authenticate": "Bearer"},
        ) from None
    user = session.get(User, user_id)
    if user is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "账户不存在")
    return user


def owned_project(session: Session, user: User, project_id: UUID) -> Project:
    project = session.scalar(
        select(Project).where(Project.id == project_id, Project.owner_id == user.id)
    )
    if project is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "未找到该方案")
    return project


def token_response(user: User, session: Session) -> TokenView:
    refresh = create_refresh_token()
    session.add(
        AuthSession(
            owner_id=user.id,
            token_hash=hash_refresh_token(refresh),
            expires_at=datetime.now(UTC) + timedelta(days=settings.refresh_token_days),
        )
    )
    session.commit()
    return TokenView(
        access_token=create_access_token(user.id),
        refresh_token=refresh,
        expires_in=settings.access_token_minutes * 60,
        user=UserView.model_validate(user),
    )


def is_expired(value: object) -> bool:
    expires_at = value
    if not isinstance(expires_at, datetime):
        return True
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=UTC)
    return expires_at <= datetime.now(UTC)


@app.get("/health", tags=["系统"], summary="健康检查")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "muxu-api"}


@app.get(
    "/api/v1/catalog/materials",
    response_model=list[MaterialView],
    tags=["目录"],
    summary="列出木材目录",
)
def list_materials(session: Session = Depends(session_dependency)) -> list[Material]:
    return list(session.scalars(select(Material).order_by(Material.slug)))


@app.get(
    "/api/v1/catalog/tools",
    response_model=list[ToolView],
    tags=["目录"],
    summary="列出木工工具目录",
)
def list_tools(session: Session = Depends(session_dependency)) -> list[WorkshopTool]:
    return list(
        session.scalars(select(WorkshopTool).order_by(WorkshopTool.sort_order, WorkshopTool.id))
    )


@app.post(
    "/api/v1/auth/register",
    response_model=TokenView,
    status_code=status.HTTP_201_CREATED,
    tags=["账户"],
    summary="创建账户",
)
def register(payload: AccountCreate, session: Session = Depends(session_dependency)) -> TokenView:
    user = User(email=str(payload.email).casefold(), password_hash=hash_password(payload.password))
    session.add(user)
    try:
        session.commit()
    except IntegrityError:
        session.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, "该邮箱已注册") from None
    session.refresh(user)
    return token_response(user, session)


@app.post("/api/v1/auth/login", response_model=TokenView, tags=["账户"], summary="登录")
def login(payload: LoginRequest, session: Session = Depends(session_dependency)) -> TokenView:
    user = session.scalar(select(User).where(User.email == str(payload.email).casefold()))
    if user is None or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "邮箱或密码不正确")
    return token_response(user, session)


@app.post("/api/v1/auth/refresh", response_model=TokenView, tags=["账户"], summary="刷新登录令牌")
def refresh_token(
    payload: RefreshRequest, session: Session = Depends(session_dependency)
) -> TokenView:
    record = session.scalar(
        select(AuthSession).where(
            AuthSession.token_hash == hash_refresh_token(payload.refresh_token)
        )
    )
    if record is None or record.revoked_at is not None or is_expired(record.expires_at):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "刷新令牌已失效，请重新登录")
    user = session.get(User, record.owner_id)
    if user is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "账户不存在")
    record.revoked_at = utc_now()
    return token_response(user, session)


@app.post(
    "/api/v1/auth/logout",
    status_code=status.HTTP_204_NO_CONTENT,
    tags=["账户"],
    summary="退出当前会话",
)
def logout(payload: RefreshRequest, session: Session = Depends(session_dependency)) -> None:
    record = session.scalar(
        select(AuthSession).where(
            AuthSession.token_hash == hash_refresh_token(payload.refresh_token)
        )
    )
    if record is not None and record.revoked_at is None:
        record.revoked_at = utc_now()
        session.commit()


@app.get("/api/v1/auth/me", response_model=UserView, tags=["账户"], summary="查看当前账户")
def me(user: User = Depends(current_user)) -> User:
    return user


@app.get(
    "/api/v1/projects", response_model=list[ProjectView], tags=["方案"], summary="列出我的方案"
)
def list_projects(
    offset: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    user: User = Depends(current_user),
    session: Session = Depends(session_dependency),
) -> list[Project]:
    return list(
        session.scalars(
            select(Project)
            .where(Project.owner_id == user.id)
            .order_by(Project.updated_at.desc())
            .offset(offset)
            .limit(limit)
        )
    )


@app.post(
    "/api/v1/projects",
    response_model=ProjectView,
    status_code=status.HTTP_201_CREATED,
    tags=["方案"],
    summary="保存方案",
)
def create_project(
    payload: ProjectCreate,
    user: User = Depends(current_user),
    session: Session = Depends(session_dependency),
) -> Project:
    project = Project(
        owner_id=user.id, name=payload.name, data=payload.data.model_dump(mode="json")
    )
    session.add(project)
    session.commit()
    session.refresh(project)
    return project


@app.get(
    "/api/v1/projects/{project_id}", response_model=ProjectView, tags=["方案"], summary="读取方案"
)
def get_project(
    project_id: UUID,
    user: User = Depends(current_user),
    session: Session = Depends(session_dependency),
) -> Project:
    return owned_project(session, user, project_id)


@app.put(
    "/api/v1/projects/{project_id}", response_model=ProjectView, tags=["方案"], summary="更新方案"
)
def update_project(
    project_id: UUID,
    payload: ProjectUpdate,
    user: User = Depends(current_user),
    session: Session = Depends(session_dependency),
) -> Project:
    project = owned_project(session, user, project_id)
    statement = (
        update(Project)
        .where(
            Project.id == project_id,
            Project.owner_id == user.id,
            Project.revision == payload.revision,
        )
        .values(
            name=payload.name,
            data=payload.data.model_dump(mode="json"),
            revision=Project.revision + 1,
        )
        .execution_options(synchronize_session=False)
    )
    result = session.execute(statement)
    if result.rowcount != 1:
        session.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, "方案已在其他位置更新，请重新载入后再保存")
    session.commit()
    session.expire(project)
    session.refresh(project)
    return project


@app.delete(
    "/api/v1/projects/{project_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    tags=["方案"],
    summary="删除方案",
)
def delete_project(
    project_id: UUID,
    user: User = Depends(current_user),
    session: Session = Depends(session_dependency),
) -> None:
    session.delete(owned_project(session, user, project_id))
    session.commit()


@app.get("/api/v1/notes", response_model=list[NoteView], tags=["手记"], summary="列出我的手记")
def list_notes(
    offset: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    user: User = Depends(current_user),
    session: Session = Depends(session_dependency),
) -> list[JournalEntry]:
    return list(
        session.scalars(
            select(JournalEntry)
            .where(JournalEntry.owner_id == user.id)
            .order_by(JournalEntry.created_at.desc())
            .offset(offset)
            .limit(limit)
        )
    )


@app.post(
    "/api/v1/notes",
    response_model=NoteView,
    status_code=status.HTTP_201_CREATED,
    tags=["手记"],
    summary="新增手记",
)
def create_note(
    payload: NoteCreate,
    user: User = Depends(current_user),
    session: Session = Depends(session_dependency),
) -> JournalEntry:
    note = JournalEntry(owner_id=user.id, body=payload.body)
    session.add(note)
    session.commit()
    session.refresh(note)
    return note


@app.delete(
    "/api/v1/notes/{note_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    tags=["手记"],
    summary="删除手记",
)
def delete_note(
    note_id: UUID,
    user: User = Depends(current_user),
    session: Session = Depends(session_dependency),
) -> None:
    note = session.scalar(
        select(JournalEntry).where(JournalEntry.id == note_id, JournalEntry.owner_id == user.id)
    )
    if note is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "未找到该手记")
    session.delete(note)
    session.commit()


@app.put(
    "/api/v1/notes/{note_id}",
    response_model=NoteView,
    tags=["手记"],
    summary="更新手记",
)
def update_note(
    note_id: UUID,
    payload: NoteCreate,
    user: User = Depends(current_user),
    session: Session = Depends(session_dependency),
) -> JournalEntry:
    note = session.scalar(
        select(JournalEntry).where(
            JournalEntry.id == note_id,
            JournalEntry.owner_id == user.id,
        )
    )
    if note is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "未找到该手记")
    note.body = payload.body
    session.commit()
    session.refresh(note)
    return note


@app.get(
    "/api/v1/workshop/progress",
    response_model=ProgressView,
    tags=["木工房"],
    summary="读取练习进度",
)
def get_progress(
    user: User = Depends(current_user), session: Session = Depends(session_dependency)
) -> WorkshopProgress:
    progress = session.get(WorkshopProgress, user.id)
    return progress or WorkshopProgress(owner_id=user.id, steps=[], updated_at=utc_now())


@app.put(
    "/api/v1/workshop/progress",
    response_model=ProgressView,
    tags=["木工房"],
    summary="替换练习进度",
)
def update_progress(
    payload: ProgressUpdate,
    user: User = Depends(current_user),
    session: Session = Depends(session_dependency),
) -> WorkshopProgress:
    progress = session.get(WorkshopProgress, user.id)
    if progress is None:
        progress = WorkshopProgress(owner_id=user.id, steps=payload.steps)
        session.add(progress)
    else:
        progress.steps = payload.steps
    session.commit()
    session.refresh(progress)
    return progress


@app.post(
    "/api/v1/inquiries",
    response_model=InquiryView,
    status_code=status.HTTP_201_CREATED,
    tags=["定制咨询"],
    summary="提交定制咨询",
)
def create_inquiry(
    payload: InquiryCreate,
    user: User = Depends(current_user),
    session: Session = Depends(session_dependency),
) -> Inquiry:
    if payload.customer_id is not None:
        customer = session.scalar(
            select(Customer).where(
                Customer.id == payload.customer_id,
                Customer.owner_id == user.id,
            )
        )
        if customer is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "未找到该客户")
    inquiry = Inquiry(
        owner_id=user.id,
        project_data=payload.project_data.model_dump(mode="json"),
        message=payload.message.strip(),
        customer_id=payload.customer_id,
    )
    session.add(inquiry)
    session.commit()
    session.refresh(inquiry)
    return inquiry


@app.get(
    "/api/v1/inquiries",
    response_model=list[InquiryView],
    tags=["定制咨询"],
    summary="列出我的定制咨询",
)
def list_inquiries(
    offset: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    user: User = Depends(current_user),
    session: Session = Depends(session_dependency),
) -> list[Inquiry]:
    statement = (
        select(Inquiry)
        .where(Inquiry.owner_id == user.id)
        .order_by(Inquiry.created_at.desc())
        .offset(offset)
        .limit(limit)
    )
    return list(session.scalars(statement))


def owned_inquiry(session: Session, user: User, inquiry_id: UUID, *, lock: bool = False) -> Inquiry:
    query = select(Inquiry).where(Inquiry.id == inquiry_id, Inquiry.owner_id == user.id)
    inquiry = session.scalar(query.with_for_update() if lock else query)
    if inquiry is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "未找到该咨询")
    return inquiry


@app.get("/api/v1/customers", response_model=list[CustomerView], tags=["客户与订单"])
def list_customers(
    user: User = Depends(current_user), session: Session = Depends(session_dependency)
) -> list[Customer]:
    return list(
        session.scalars(
            select(Customer)
            .where(Customer.owner_id == user.id)
            .order_by(Customer.created_at.desc())
        )
    )


@app.post(
    "/api/v1/customers",
    response_model=CustomerView,
    status_code=status.HTTP_201_CREATED,
    tags=["客户与订单"],
)
def create_customer(
    payload: CustomerCreate,
    user: User = Depends(current_user),
    session: Session = Depends(session_dependency),
) -> Customer:
    customer = Customer(owner_id=user.id, **payload.model_dump())
    session.add(customer)
    session.commit()
    session.refresh(customer)
    return customer


@app.put("/api/v1/customers/{customer_id}", response_model=CustomerView, tags=["客户与订单"])
def update_customer(
    customer_id: UUID,
    payload: CustomerCreate,
    user: User = Depends(current_user),
    session: Session = Depends(session_dependency),
) -> Customer:
    customer = session.scalar(
        select(Customer).where(Customer.id == customer_id, Customer.owner_id == user.id)
    )
    if customer is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "未找到该客户")
    for field, value in payload.model_dump().items():
        setattr(customer, field, value)
    session.commit()
    session.refresh(customer)
    return customer


@app.delete(
    "/api/v1/customers/{customer_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    tags=["客户与订单"],
)
def delete_customer(
    customer_id: UUID,
    user: User = Depends(current_user),
    session: Session = Depends(session_dependency),
) -> None:
    customer = session.scalar(
        select(Customer).where(Customer.id == customer_id, Customer.owner_id == user.id)
    )
    if customer is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "未找到该客户")
    session.delete(customer)
    session.commit()


@app.patch("/api/v1/inquiries/{inquiry_id}/status", response_model=InquiryView, tags=["客户与订单"])
def update_inquiry_status(
    inquiry_id: UUID,
    payload: InquiryStatusUpdate,
    user: User = Depends(current_user),
    session: Session = Depends(session_dependency),
) -> Inquiry:
    inquiry = owned_inquiry(session, user, inquiry_id, lock=True)
    if inquiry.order is not None or payload.status not in {"received", "reviewing", "closed"}:
        raise HTTPException(409, "报价、制作和交付状态由报价及订单自动更新")
    inquiry.status = payload.status
    session.commit()
    session.refresh(inquiry)
    return inquiry


@app.patch(
    "/api/v1/inquiries/{inquiry_id}/customer",
    response_model=InquiryView,
    tags=["客户与订单"],
)
def update_inquiry_customer(
    inquiry_id: UUID,
    payload: InquiryCustomerUpdate,
    user: User = Depends(current_user),
    session: Session = Depends(session_dependency),
) -> Inquiry:
    inquiry = owned_inquiry(session, user, inquiry_id)
    if payload.customer_id is not None:
        customer = session.scalar(
            select(Customer).where(
                Customer.id == payload.customer_id,
                Customer.owner_id == user.id,
            )
        )
        if customer is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "未找到该客户")
    inquiry.customer_id = payload.customer_id
    session.commit()
    session.refresh(inquiry)
    return inquiry


@app.get(
    "/api/v1/inquiries/{inquiry_id}/communications",
    response_model=list[CommunicationView],
    tags=["客户与订单"],
)
def list_communications(
    inquiry_id: UUID,
    user: User = Depends(current_user),
    session: Session = Depends(session_dependency),
) -> list[InquiryCommunication]:
    owned_inquiry(session, user, inquiry_id)
    return list(
        session.scalars(
            select(InquiryCommunication)
            .where(
                InquiryCommunication.inquiry_id == inquiry_id,
                InquiryCommunication.owner_id == user.id,
            )
            .order_by(InquiryCommunication.created_at.desc())
        )
    )


@app.post(
    "/api/v1/inquiries/{inquiry_id}/communications",
    response_model=CommunicationView,
    status_code=status.HTTP_201_CREATED,
    tags=["客户与订单"],
)
def create_communication(
    inquiry_id: UUID,
    payload: CommunicationCreate,
    user: User = Depends(current_user),
    session: Session = Depends(session_dependency),
) -> InquiryCommunication:
    owned_inquiry(session, user, inquiry_id)
    communication = InquiryCommunication(owner_id=user.id, inquiry_id=inquiry_id, body=payload.body)
    session.add(communication)
    session.commit()
    session.refresh(communication)
    return communication


def calculate_quote(payload: QuoteCreate) -> int:
    subtotal = (
        payload.material_cost
        + payload.hardware_cost
        + payload.labor_cost
        + payload.finishing_cost
        + payload.shipping_cost
    )
    return (subtotal * (100 + payload.reserve_percent) + 99) // 100


@app.put(
    "/api/v1/inquiries/{inquiry_id}/quote",
    response_model=QuoteView,
    tags=["客户与订单"],
)
def upsert_quote(
    inquiry_id: UUID,
    payload: QuoteCreate,
    user: User = Depends(current_user),
    session: Session = Depends(session_dependency),
) -> Quote:
    inquiry = owned_inquiry(session, user, inquiry_id, lock=True)
    if inquiry.order is not None or inquiry.status == "closed":
        raise HTTPException(409, "已成单或已关闭的咨询无法修改报价")
    quote = session.scalar(
        select(Quote).where(Quote.inquiry_id == inquiry_id, Quote.owner_id == user.id)
    )
    values = payload.model_dump()
    values["total"] = calculate_quote(payload)
    if quote is None:
        quote = Quote(owner_id=user.id, inquiry_id=inquiry.id, **values)
        session.add(quote)
    else:
        for field, value in values.items():
            setattr(quote, field, value)
    inquiry.status = "quoted"
    session.commit()
    session.refresh(quote)
    return quote


@app.get(
    "/api/v1/inquiries/{inquiry_id}/quote",
    response_model=QuoteView | None,
    tags=["客户与订单"],
)
def get_quote(
    inquiry_id: UUID,
    user: User = Depends(current_user),
    session: Session = Depends(session_dependency),
) -> Quote | None:
    owned_inquiry(session, user, inquiry_id)
    return session.scalar(
        select(Quote).where(Quote.inquiry_id == inquiry_id, Quote.owner_id == user.id)
    )


@app.post("/api/v1/inquiries/{inquiry_id}/order", response_model=OrderView, tags=["客户与订单"])
def create_order(
    inquiry_id: UUID,
    payload: OrderStatusUpdate,
    user: User = Depends(current_user),
    session: Session = Depends(session_dependency),
) -> Order:
    inquiry = owned_inquiry(session, user, inquiry_id, lock=True)
    if (
        payload.entry
        or payload.batch_issue
        or payload.status != "confirmed"
        or inquiry.status != "quoted"
    ):
        raise HTTPException(409, "仅能从已报价的咨询建立客户确认订单")
    if inquiry.quote is None:
        raise HTTPException(status.HTTP_409_CONFLICT, "请先保存报价草稿")
    if inquiry.order is not None:
        raise HTTPException(status.HTTP_409_CONFLICT, "该咨询已关联订单")
    order = Order(
        bill=freeze(inquiry.project_data),
        owner_id=user.id,
        inquiry_id=inquiry_id,
        status=payload.status,
        notes=payload.note,
    )
    order.events.append(OrderEvent(owner_id=user.id, status=payload.status, note=payload.note))
    session.add(order)
    try:
        session.commit()
    except IntegrityError:
        session.rollback()
        raise HTTPException(409, "订单创建冲突，请刷新后重试") from None
    session.refresh(order)
    return order


@app.get("/api/v1/orders", response_model=list[OrderView], tags=["客户与订单"])
def list_orders(
    user: User = Depends(current_user), session: Session = Depends(session_dependency)
) -> list[Order]:
    return list(
        session.scalars(
            select(Order).where(Order.owner_id == user.id).order_by(Order.created_at.desc())
        )
    )


@app.patch("/api/v1/orders/{order_id}/status", response_model=OrderView, tags=["客户与订单"])
def update_order_status(
    order_id: UUID,
    payload: OrderStatusUpdate,
    user: User = Depends(current_user),
    session: Session = Depends(session_dependency),
) -> Order:
    from muxu_api.production import track

    if payload.entry or payload.status == "ready":
        tracked = track(session, user.id, order_id, payload)
        if tracked is not None:
            return tracked
    order = session.scalar(select(Order).where(Order.id == order_id, Order.owner_id == user.id))
    if order is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "未找到该订单")
    allowed = {
        "confirmed": {"in_production", "cancelled"},
        "in_production": {"ready", "cancelled"},
        "ready": {"completed", "cancelled"},
    }
    if payload.status not in allowed.get(order.status, set()):
        raise HTTPException(409, "订单阶段不可跳过、重复或回退，请刷新后重试")
    result = session.execute(
        update(Order)
        .where(Order.id == order_id, Order.owner_id == user.id, Order.status == order.status)
        .values(status=payload.status, notes=payload.note)
    )
    if result.rowcount != 1:
        session.rollback()
        raise HTTPException(409, "订单已更新，请刷新后重试")
    inquiry = owned_inquiry(session, user, order.inquiry_id)
    if payload.batch_issue and payload.status != "in_production":
        session.rollback()
        raise HTTPException(409, "仅开工时可选择分批领料")
    if not payload.batch_issue:
        stock.settle(session, order, payload.status)
    inquiry.status = {"completed": "completed", "cancelled": "closed"}.get(
        payload.status, "in_production"
    )
    order.events.append(OrderEvent(owner_id=user.id, status=payload.status, note=payload.note))
    session.commit()
    session.refresh(order)
    return order


@app.get("/api/v1/stock", tags=["库存"])
def inventory(user: User = Depends(current_user), session: Session = Depends(session_dependency)):
    return stock.snapshot(session, user.id)


@app.post("/api/v1/stock", tags=["库存"])
def stock_move(
    payload: stock.Movement,
    user: User = Depends(current_user),
    session: Session = Depends(session_dependency),
):
    return stock.record(session, user.id, payload)


@app.get("/api/v1/orders/{order_id}/costs")
def read_costs(
    order_id: UUID,
    user: User = Depends(current_user),
    session: Session = Depends(session_dependency),
):
    return report(session, user.id, order_id)


@app.put("/api/v1/orders/{order_id}/costs")
def save_costs(
    order_id: UUID,
    payload: Rates,
    user: User = Depends(current_user),
    session: Session = Depends(session_dependency),
):
    return report(session, user.id, order_id, payload)


@app.get("/api/v1/business/monthly")
def monthly(
    month: str, user: User = Depends(current_user), session: Session = Depends(session_dependency)
):
    import re

    from muxu_api.costing import month_report

    if not re.fullmatch(r"[0-9]{4}-(0[1-9]|1[0-2])", month):
        raise HTTPException(422, "月份格式应为 YYYY-MM")
    if month.startswith("0000"):
        raise HTTPException(422, "年份无效")
    return month_report(session, user.id, month) | dict(
        month=month, cash=finance.report(session, user.id, month)
    )


@app.get("/api/v1/business/outlays")
def get_outlays(user: User = Depends(current_user), session: Session = Depends(session_dependency)):
    return outlays.book(session, user.id)


@app.post("/api/v1/business/outlays")
def post_outlay(
    payload: outlays.Entry,
    user: User = Depends(current_user),
    session: Session = Depends(session_dependency),
):
    return outlays.book(session, user.id, payload)


@app.get("/api/v1/orders/{order_id}/payments")
def read_ledger(
    order_id: UUID,
    user: User = Depends(current_user),
    session: Session = Depends(session_dependency),
):
    return ledger(session, user.id, order_id)


@app.post("/api/v1/orders/{order_id}/payments")
def add_payment(
    order_id: UUID,
    payload: Payment,
    user: User = Depends(current_user),
    session: Session = Depends(session_dependency),
):
    return ledger(session, user.id, order_id, payload)


@app.get("/api/v1/business/finance")
def finance_view(
    user: User = Depends(current_user), session: Session = Depends(session_dependency)
):
    return finance.snapshot(session, user.id)


@app.post("/api/v1/business/finance")
def finance_change(
    payload: finance.Change,
    user: User = Depends(current_user),
    session: Session = Depends(session_dependency),
):
    return finance.snapshot(session, user.id, payload)
