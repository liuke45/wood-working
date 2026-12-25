import type { Design } from "./design";

const base = (
  process.env.NEXT_PUBLIC_MUXU_API_URL ?? "http://127.0.0.1:8000"
).replace(/\/$/, "");

export type ApiUser = { id: string; email: string; created_at: string };
export type ApiToken = {
  access_token: string;
  refresh_token: string;
  token_type: "bearer";
  expires_in: number;
  user: ApiUser;
};
export type ApiProject = {
  id: string;
  name: string;
  data: Design;
  revision: number;
  created_at: string;
  updated_at: string;
};
export type ApiNote = {
  id: string;
  body: string;
  created_at: string;
  updated_at: string;
};
export type ApiInquiry = {
  id: string;
  project_data: Design;
  message: string;
  status:
    | "received"
    | "reviewing"
    | "quoted"
    | "in_production"
    | "completed"
    | "closed";
  customer_id: string | null;
  created_at: string;
};
export type ApiCustomer = {
  id: string;
  name: string;
  contact: string;
  address: string;
  preferred_material: string;
  notes: string;
  created_at: string;
  updated_at: string;
};
export type ApiCommunication = {
  id: string;
  inquiry_id: string;
  body: string;
  created_at: string;
};
export type ApiQuote = {
  id: string;
  inquiry_id: string;
  material_cost: number;
  hardware_cost: number;
  labor_cost: number;
  finishing_cost: number;
  shipping_cost: number;
  reserve_percent: number;
  total: number;
  notes: string;
  created_at: string;
  updated_at: string;
};
export type ApiOrderEvent = {
  id: string;
  status: string;
  note: string;
  created_at: string;
};
export type SavedCut = {
  revision: number;
  missing: string[];
  sheets: {
    item_id: string;
    defect: { x: number; y: number; length: number; width: number } | null;
    cuts: {
      name: string;
      x: number;
      y: number;
      length: number;
      width: number;
    }[];
  }[];
};
export type WorkEntry = {
  revision: number;
  step: number;
  action: "log" | "finish" | "redo" | "check";
  minutes: number;
  note: string;
  checks: string[];
};
export type ApiOrder = {
  work?: {
    done: number;
    checked: boolean;
    entries: (WorkEntry & { at: string })[];
  } | null;
  cut_plan?: SavedCut | null;
  bill?:
    | (ReturnType<typeof import("./order-bom-v1").orderBillV1> & {
        version: number;
      })
    | null;
  id: string;
  inquiry_id: string;
  status: string;
  notes: string;
  created_at: string;
  updated_at: string;
  events: ApiOrderEvent[];
};
export type ApiMaterial = {
  id: string;
  slug: string;
  name: string;
  scientific_name: string;
  color: string;
  grain: string;
  uses: string;
  tips: string;
  price_per_m3: number;
  source_url: string;
};
export type ApiTool = {
  id: string;
  slug: string;
  name: string;
  category: string;
  description: string;
  practice: string;
  sort_order: number;
};

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function request<T>(
  path: string,
  token: string,
  init: RequestInit = {},
): Promise<T> {
  const response = await fetch(`${base}/api/v1${path}`, {
    ...init,
    headers: {
      Accept: "application/json",
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      Authorization: `Bearer ${token}`,
      ...init.headers,
    },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    const detail =
      typeof body.detail === "string"
        ? body.detail
        : `API 请求失败（${response.status}）`;
    throw new ApiError(response.status, detail);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

async function publicRequest(
  path: string,
  email: string,
  password: string,
): Promise<ApiToken> {
  const response = await fetch(`${base}/api/v1/auth/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ email, password }),
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new ApiError(
      response.status,
      body.detail ?? `${path === "login" ? "登录" : "注册"}失败`,
    );
  }
  return response.json() as Promise<ApiToken>;
}

async function publicCatalog<T>(path: string): Promise<T> {
  const response = await fetch(`${base}/api/v1${path}`, {
    headers: { Accept: "application/json" },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new ApiError(
      response.status,
      body.detail ?? `目录请求失败（${response.status}）`,
    );
  }
  return response.json() as Promise<T>;
}

export type StockItem = {
  id: string;
  name: string;
  unit: string;
  kind: string;
  minimum: number;
  available: number;
  held: number;
  balance: number;
  entries: {
    purchase?: {
      supplier: string;
      batch: string;
      unit_price: number | null;
    } | null;
    action: "receive" | "reserve" | "release" | "split" | "issue" | "return";
    order_id: string | null;
    quantity: number;
    created_at: string;
  }[];
};
export const muxuApi = {
  finance: (token: string, data?: object) =>
    request<import("./finance").FinanceData>(
      "/business/finance",
      token,
      data ? { method: "POST", body: JSON.stringify(data) } : { method: "GET" },
    ),
  outlays: (token: string, data?: object) =>
    request<import("./outlays").Book>(
      "/business/outlays",
      token,
      data ? { method: "POST", body: JSON.stringify(data) } : { method: "GET" },
    ),
  payments: (token: string, id: string, entry?: object) =>
    request<import("./payments").Ledger>(
      `/orders/${id}/payments`,
      token,
      entry
        ? { method: "POST", body: JSON.stringify(entry) }
        : { method: "GET" },
    ),
  stock: (token: string) => request<StockItem[]>("/stock", token),
  applyPlan: (token: string, data: object) =>
    request<StockItem[]>("/stock", token, {
      method: "POST",
      body: JSON.stringify(data),
    }),
  stockMove: (
    token: string,
    data: Record<
      string,
      | string
      | number
      | { x: number; y: number; length: number; width: number }[]
    >,
  ) =>
    request<StockItem[]>("/stock", token, {
      method: "POST",
      body: JSON.stringify(data),
    }),
  baseUrl: base,
  materials: () => publicCatalog<ApiMaterial[]>("/catalog/materials"),
  tools: () => publicCatalog<ApiTool[]>("/catalog/tools"),
  register: (email: string, password: string) =>
    publicRequest("register", email, password),
  login: (email: string, password: string) =>
    publicRequest("login", email, password),
  refresh: (refreshToken: string) =>
    fetch(`${base}/api/v1/auth/refresh`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({ refresh_token: refreshToken }),
    }).then(async (response) => {
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new ApiError(response.status, body.detail ?? "登录状态已失效");
      }
      return response.json() as Promise<ApiToken>;
    }),
  logout: (refreshToken: string) =>
    fetch(`${base}/api/v1/auth/logout`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({ refresh_token: refreshToken }),
    }),
  me: (token: string) => request<ApiUser>("/auth/me", token),
  projects: (token: string) => request<ApiProject[]>("/projects", token),
  createProject: (token: string, name: string, data: Design) =>
    request<ApiProject>("/projects", token, {
      method: "POST",
      body: JSON.stringify({ name, data }),
    }),
  updateProject: (
    token: string,
    project: Pick<ApiProject, "id" | "name" | "data" | "revision">,
  ) =>
    request<ApiProject>(`/projects/${project.id}`, token, {
      method: "PUT",
      body: JSON.stringify({
        name: project.name,
        data: project.data,
        revision: project.revision,
      }),
    }),
  deleteProject: (token: string, id: string) =>
    request<void>(`/projects/${id}`, token, { method: "DELETE" }),
  notes: (token: string) => request<ApiNote[]>("/notes", token),
  createNote: (token: string, body: string) =>
    request<ApiNote>("/notes", token, {
      method: "POST",
      body: JSON.stringify({ body }),
    }),
  listNotes: (token: string) => request<ApiNote[]>("/notes", token),
  deleteNote: (token: string, id: string) =>
    request<void>(`/notes/${id}`, token, { method: "DELETE" }),
  progress: (token: string) =>
    request<{ steps: string[]; updated_at: string }>(
      "/workshop/progress",
      token,
    ),
  updateProgress: (token: string, steps: string[]) =>
    request<{ steps: string[]; updated_at: string }>(
      "/workshop/progress",
      token,
      { method: "PUT", body: JSON.stringify({ steps }) },
    ),
  createInquiry: (token: string, project_data: Design, message: string) =>
    request<ApiInquiry>("/inquiries", token, {
      method: "POST",
      body: JSON.stringify({ project_data, message }),
    }),
  inquiries: (token: string) => request<ApiInquiry[]>("/inquiries", token),
  customers: (token: string) => request<ApiCustomer[]>("/customers", token),
  createCustomer: (
    token: string,
    customer: Omit<ApiCustomer, "id" | "created_at" | "updated_at">,
  ) =>
    request<ApiCustomer>("/customers", token, {
      method: "POST",
      body: JSON.stringify(customer),
    }),
  updateCustomer: (
    token: string,
    id: string,
    customer: Omit<ApiCustomer, "id" | "created_at" | "updated_at">,
  ) =>
    request<ApiCustomer>(`/customers/${id}`, token, {
      method: "PUT",
      body: JSON.stringify(customer),
    }),
  updateInquiryStatus: (
    token: string,
    id: string,
    status: ApiInquiry["status"],
  ) =>
    request<ApiInquiry>(`/inquiries/${id}/status`, token, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }),
  communications: (token: string, id: string) =>
    request<ApiCommunication[]>(`/inquiries/${id}/communications`, token),
  addCommunication: (token: string, id: string, body: string) =>
    request<ApiCommunication>(`/inquiries/${id}/communications`, token, {
      method: "POST",
      body: JSON.stringify({ body }),
    }),
  saveQuote: (
    token: string,
    id: string,
    quote: Omit<
      ApiQuote,
      "id" | "inquiry_id" | "total" | "created_at" | "updated_at"
    >,
  ) =>
    request<ApiQuote>(`/inquiries/${id}/quote`, token, {
      method: "PUT",
      body: JSON.stringify(quote),
    }),
  quote: (token: string, id: string) =>
    request<ApiQuote | null>(`/inquiries/${id}/quote`, token),
  setInquiryCustomer: (token: string, id: string, customer_id: string | null) =>
    request<ApiInquiry>(`/inquiries/${id}/customer`, token, {
      method: "PATCH",
      body: JSON.stringify({ customer_id }),
    }),
  orders: (token: string) => request<ApiOrder[]>("/orders", token),
  createOrder: (token: string, id: string) =>
    request<ApiOrder>(`/inquiries/${id}/order`, token, {
      method: "POST",
      body: JSON.stringify({ status: "confirmed", note: "" }),
    }),
  monthly: (token: string, month: string) =>
    request<import("./monthly").Monthly>(
      "/business/monthly?month=" + encodeURIComponent(month),
      token,
      { method: "GET" },
    ),
  costs: (token: string, id: string, data?: object) =>
    request<import("./costs").Report>(
      "/orders/" + id + "/costs",
      token,
      data ? { method: "PUT", body: JSON.stringify(data) } : { method: "GET" },
    ),
  recordWork: (token: string, id: string, entry: WorkEntry) =>
    request<ApiOrder>("/orders/" + id + "/status", token, {
      method: "PATCH",
      body: JSON.stringify({ status: "in_production", entry }),
    }),
  updateOrderStatus: (
    token: string,
    id: string,
    status: string,
    note: string,
  ) =>
    request<ApiOrder>(`/orders/${id}/status`, token, {
      method: "PATCH",
      body: JSON.stringify(
        status === "batch_start"
          ? { status: "in_production", batch_issue: true, note: "分批领料开工" }
          : { status, note },
      ),
    }),
};
