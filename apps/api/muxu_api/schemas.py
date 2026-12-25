from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator, model_validator


class AccountCreate(BaseModel):
    email: EmailStr
    password: str = Field(min_length=10, max_length=128)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class UserView(BaseModel):
    id: UUID
    email: EmailStr
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)


class TokenView(BaseModel):
    access_token: str
    refresh_token: str
    token_type: Literal["bearer"] = "bearer"
    expires_in: int
    user: UserView


class RefreshRequest(BaseModel):
    refresh_token: str = Field(min_length=20, max_length=200)


class MaterialView(BaseModel):
    id: UUID
    slug: str
    name: str
    scientific_name: str
    color: str
    grain: str
    uses: str
    tips: str
    price_per_m3: int
    source_url: str
    model_config = ConfigDict(from_attributes=True)


class ToolView(BaseModel):
    id: UUID
    slug: str
    name: str
    category: str
    description: str
    practice: str
    sort_order: int
    model_config = ConfigDict(from_attributes=True)


class DesignData(BaseModel):
    index: int = Field(ge=0, le=5)
    kind: Literal["side-table", "bedside", "coffee-table", "plant-stand", "desk", "bookcase"]
    w: int = Field(ge=200, le=2000)
    d: int = Field(ge=200, le=1200)
    h: int = Field(ge=200, le=1800)
    species: int = Field(ge=0, le=5)
    shelves: int = Field(ge=0, le=6)
    joint: int = Field(ge=0, le=3)
    goal: int = Field(ge=0, le=3)

    @model_validator(mode="before")
    @classmethod
    def support_legacy_local_designs(cls, value: object) -> object:
        if isinstance(value, dict) and "kind" not in value:
            kinds = ["side-table", "bedside", "coffee-table", "plant-stand", "desk", "bookcase"]
            index = value.get("index", 0)
            if isinstance(index, int) and 0 <= index < len(kinds):
                return {**value, "kind": kinds[index]}
        return value

    @model_validator(mode="after")
    def kind_matches_template(self) -> "DesignData":
        kinds = ["side-table", "bedside", "coffee-table", "plant-stand", "desk", "bookcase"]
        if self.kind != kinds[self.index]:
            raise ValueError("家具类型必须与模板编号一致")
        return self


class ProjectCreate(BaseModel):
    name: str = Field(min_length=1, max_length=240)
    data: DesignData

    @field_validator("name")
    @classmethod
    def trim_name(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("方案名称不能为空")
        return value


class ProjectUpdate(ProjectCreate):
    revision: int = Field(ge=1)


class ProjectView(ProjectCreate):
    id: UUID
    revision: int
    created_at: datetime
    updated_at: datetime
    model_config = ConfigDict(from_attributes=True)


class NoteCreate(BaseModel):
    body: str = Field(min_length=1, max_length=20000)

    @field_validator("body")
    @classmethod
    def trim_body(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("手记内容不能为空")
        return value


class NoteView(NoteCreate):
    id: UUID
    created_at: datetime
    updated_at: datetime
    model_config = ConfigDict(from_attributes=True)


class ProgressUpdate(BaseModel):
    steps: list[str] = Field(max_length=100)

    @field_validator("steps")
    @classmethod
    def normalize_steps(cls, value: list[str]) -> list[str]:
        cleaned = [step.strip() for step in value]
        if any(not step or len(step) > 120 for step in cleaned):
            raise ValueError("练习项目必须为 1–120 个字符")
        return list(dict.fromkeys(cleaned))


class ProgressView(ProgressUpdate):
    updated_at: datetime


class InquiryCreate(BaseModel):
    project_data: DesignData
    message: str = Field(default="", max_length=5000)
    customer_id: UUID | None = None


class InquiryView(InquiryCreate):
    id: UUID
    status: Literal["received", "reviewing", "quoted", "in_production", "completed", "closed"]
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)


class CustomerCreate(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    contact: str = Field(default="", max_length=240)
    address: str = Field(default="", max_length=500)
    preferred_material: str = Field(default="", max_length=120)
    notes: str = Field(default="", max_length=10000)

    @field_validator("name")
    @classmethod
    def trim_customer_name(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("客户姓名不能为空")
        return value


class CustomerView(CustomerCreate):
    id: UUID
    created_at: datetime
    updated_at: datetime
    model_config = ConfigDict(from_attributes=True)


class CommunicationCreate(BaseModel):
    body: str = Field(min_length=1, max_length=10000)

    @field_validator("body")
    @classmethod
    def trim_communication(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("沟通内容不能为空")
        return value


class CommunicationView(CommunicationCreate):
    id: UUID
    inquiry_id: UUID
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)


class InquiryStatusUpdate(BaseModel):
    status: Literal["received", "reviewing", "quoted", "in_production", "completed", "closed"]


class InquiryCustomerUpdate(BaseModel):
    customer_id: UUID | None


class QuoteCreate(BaseModel):
    material_cost: int = Field(ge=0, le=100_000_000)
    hardware_cost: int = Field(ge=0, le=100_000_000)
    labor_cost: int = Field(ge=0, le=100_000_000)
    finishing_cost: int = Field(ge=0, le=100_000_000)
    shipping_cost: int = Field(ge=0, le=100_000_000)
    reserve_percent: int = Field(ge=0, le=100)
    notes: str = Field(default="", max_length=10000)


class QuoteView(QuoteCreate):
    id: UUID
    inquiry_id: UUID
    total: int
    created_at: datetime
    updated_at: datetime
    model_config = ConfigDict(from_attributes=True)


class WorkEntry(BaseModel):
    revision: int = Field(ge=0, strict=True)
    step: int = Field(ge=0, le=8, strict=True)
    action: Literal["log", "finish", "redo", "check"]
    minutes: int = Field(ge=0, le=1440, strict=True)
    note: str = Field(default="", max_length=500)
    checks: list[Literal["尺寸外观", "结构稳固", "配件包装"]] = Field(
        default_factory=list, max_length=3
    )


class OrderStatusUpdate(BaseModel):
    entry: WorkEntry | None = None
    batch_issue: bool = False
    status: Literal["confirmed", "in_production", "ready", "completed", "cancelled"]
    note: str = Field(default="", max_length=5000)


class OrderEventView(BaseModel):
    id: UUID
    status: str
    note: str
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)


class OrderView(BaseModel):
    work: dict | None = None
    cut_plan: dict | None = None
    bill: dict | None = None
    id: UUID
    inquiry_id: UUID
    status: str
    notes: str
    created_at: datetime
    updated_at: datetime
    events: list[OrderEventView]
    model_config = ConfigDict(from_attributes=True)
