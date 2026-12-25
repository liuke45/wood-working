import { Action } from "./ui/controls";
import { TextField, Memo } from "./ui/fields";
import css from "./desk.module.css";
import { DeskNavigation } from "./desk-navigation";
import { Finance } from "./finance";
import { Outlays } from "./outlays";
import { Payments } from "./payments";
import { MonthlyReport } from "./monthly";
import { Costs } from "./costs";
import { Production } from "./production";
import { download as exportSheet } from "./design";
import { CutPreview } from "./cut-preview";
import { orderBillV1 } from "./order-bom-v1";
import { Inventory } from "./inventory";
import { useCallback, useEffect, useRef, useState } from "react";
import { describe, type Design } from "./design";
import {
  ApiError,
  muxuApi,
  type ApiCustomer,
  type ApiInquiry,
  type ApiOrder,
  type ApiProject,
  type ApiToken,
} from "./api-client";
import { articles } from "./knowledge";
type Records = {
  projects: {
    name: string;
    data: Design;
    cloudId?: string;
    cloudRevision?: number;
    cloudUpdatedAt?: string;
  }[];
  notes: string[];
  done: string[];
};
const key = "muxu-review-v1";
export function useRecords() {
  const scope = useRef<string | null>(null);
  const guest = useRef<Records>({ projects: [], notes: [], done: [] });
  const [guestProjects, setGuestProjects] = useState<Records["projects"]>([]);
  const [db, set] = useState<Records>({ projects: [], notes: [], done: [] });
  const [message, notify] = useState("");
  const current = useRef(db),
    writable = useRef(false);
  const switchSpace = useCallback((token: string | null, next?: Records) => {
    scope.current = token;
    current.current = next ?? guest.current;
    set(current.current);
  }, []);
  useEffect(() => {
    function read() {
      try {
        const stored = JSON.parse(localStorage.getItem(key) || "{}");
        const next = { projects: [], notes: [], done: [], ...stored };
        if (![next.projects, next.notes, next.done].every(Array.isArray))
          throw Error();
        guest.current = next;
        setGuestProjects(next.projects);
        if (scope.current) return;
        current.current = next;
        set(next);
        writable.current = true;
      } catch {
        writable.current = false;
        notify("无法读取本地记录，原记录已保留。");
      }
    }
    read();
    window.addEventListener("storage", read);
    return () => window.removeEventListener("storage", read);
  }, []);
  useEffect(() => {
    if (message) {
      const timer = setTimeout(() => notify(""), 2700);
      return () => clearTimeout(timer);
    }
  }, [message]);
  const persist = useCallback((changes: Partial<Records>, success = "") => {
    const next = { ...current.current, ...changes };
    set(next);
    current.current = next;
    try {
      if (!writable.current) throw Error();
      if (!scope.current) {
        guest.current = next;
        setGuestProjects(next.projects);
        localStorage.setItem(key, JSON.stringify(next));
      }
      notify(success);
    } catch {
      notify("无法写入本地存储，本次修改仅在当前页面有效。");
    }
  }, []);
  const mark = useCallback(
    (step: string) => {
      const { done } = current.current;
      if (!done.includes(step)) persist({ done: [...done, step] });
    },
    [persist],
  );
  function save(data: Design) {
    const name = describe(data);
    persist(
      {
        projects: [
          {
            ...current.current.projects.find((p) => p.name === name),
            name,
            data,
          },
          ...current.current.projects.filter((p) => p.name !== name),
        ],
      },
      "已保存到我的方案",
    );
  }
  return {
    db,
    guestProjects,
    switchSpace,
    message,
    notify,
    persist,
    mark,
    save,
    current,
  };
}
export function RecordsView({
  records,
  load,
}: {
  records: ReturnType<typeof useRecords>;
  load: (s: Design) => void;
}) {
  const {
    db: { projects, notes, done },
    persist,
    notify,
    message,
    current,
  } = records;
  const { switchSpace, guestProjects } = records;
  const [memo, write] = useState("");
  const [auth, setAuth] = useState<ApiToken | null>(null);
  const [cloud, setCloud] = useState<ApiProject[]>([]);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [cloudNotes, setCloudNotes] = useState(false);
  const [conflict, setConflict] = useState<{
    local: { name: string; data: Design };
    remote: ApiProject;
  } | null>(null);
  const [customers, setCustomers] = useState<ApiCustomer[]>([]);
  const [inquiries, setInquiries] = useState<ApiInquiry[]>([]);
  const [orders, setOrders] = useState<ApiOrder[]>([]);
  const [customerName, setCustomerName] = useState("");
  const [customerContact, setCustomerContact] = useState("");
  const [communicationDraft, setCommunicationDraft] = useState<
    Record<string, string>
  >({});
  const [totals, setTotals] = useState<Record<string, number | null>>({});
  const [dirty, setDirty] = useState<Record<string, boolean>>({});
  const [quoteDraft, setQuoteDraft] = useState<
    Record<string, Parameters<typeof muxuApi.saveQuote>[2]>
  >({});
  const stages: Record<string, string> = {
    confirmed: "客户确认",
    in_production: "制作中",
    ready: "待交付",
    completed: "已完成",
    cancelled: "已取消",
  };
  const [communications, setCommunications] = useState<
    Record<string, string[]>
  >({});
  const loadAccount = useCallback(
    async (active: ApiToken) => {
      const t = active.access_token;
      const [projects, notes, progress, customers, inquiries, orders] =
        await Promise.all([
          muxuApi.projects(t),
          muxuApi.listNotes(t),
          muxuApi.progress(t),
          muxuApi.customers(t),
          muxuApi.inquiries(t),
          muxuApi.orders(t),
        ]);
      if (sessionStorage.getItem("muxu-access-token") !== t) return;
      switchSpace(t, {
        projects: projects.map((p) => ({
          name: p.name,
          data: p.data,
          cloudId: p.id,
          cloudRevision: p.revision,
          cloudUpdatedAt: p.updated_at,
        })),
        notes: notes.map((n) => n.body),
        done: progress.steps,
      });
      write("");
      setCloud(projects);
      setCloudNotes(notes.length > 0);
      setCustomers(customers);
      setInquiries(inquiries);
      setOrders(orders);
      setAuth(active);
    },
    [switchSpace],
  );
  useEffect(() => {
    const token = sessionStorage.getItem("muxu-access-token"),
      refresh = sessionStorage.getItem("muxu-refresh-token");
    if (!token || !refresh) return;
    let cancelled = false;
    async function restore(access: string, renew: string) {
      let active: ApiToken;
      try {
        const user = await muxuApi.me(access);
        active = {
          access_token: access,
          refresh_token: renew,
          user,
        } as ApiToken;
      } catch {
        if (cancelled) return;
        active = await muxuApi.refresh(renew);
      }
      if (cancelled || sessionStorage.getItem("muxu-access-token") !== access)
        return;
      sessionStorage.setItem("muxu-access-token", active.access_token);
      sessionStorage.setItem("muxu-refresh-token", active.refresh_token);
      await loadAccount(active);
    }
    void restore(token, refresh).catch(() => {
      if (!cancelled) {
        notify("账户恢复失败，请重新登录");
        sessionStorage.removeItem("muxu-access-token");
        sessionStorage.removeItem("muxu-refresh-token");
      }
    });
    return () => {
      cancelled = true;
    };
  }, [loadAccount, notify]);
  async function authenticate(mode: "login" | "register") {
    setBusy(true);
    try {
      const result = await muxuApi[mode](email, password);
      sessionStorage.setItem("muxu-access-token", result.access_token);
      sessionStorage.setItem("muxu-refresh-token", result.refresh_token);
      await loadAccount(result);
      setPassword("");
      notify("已登录云端账户");
    } catch (error) {
      sessionStorage.removeItem("muxu-access-token");
      sessionStorage.removeItem("muxu-refresh-token");
      notify(
        error instanceof ApiError ? error.message : "无法读取账户，请重试",
      );
    } finally {
      setBusy(false);
    }
  }
  const saveCloud = useCallback(
    async (data: Design) => {
      if (!auth) return;
      setBusy(true);
      try {
        const name = describe(data);
        const local = current.current.projects.find(
          (project) => project.name === name,
        );
        let remote: ApiProject;
        if (local?.cloudId && local.cloudRevision) {
          try {
            remote = await muxuApi.updateProject(auth.access_token, {
              id: local.cloudId,
              name,
              data,
              revision: local.cloudRevision,
            });
          } catch (error) {
            if (error instanceof ApiError && error.status === 409) {
              const remote = (await muxuApi.projects(auth.access_token)).find(
                (project) => project.id === local.cloudId,
              );
              if (remote) {
                setConflict({ local: { name, data }, remote });
                notify("云端方案已有更新，请选择保留哪个版本");
              } else {
                notify("云端方案已有更新，请重新载入云端版本");
              }
              return;
            }
            throw error;
          }
        } else {
          remote = await muxuApi.createProject(auth.access_token, name, data);
        }
        if (
          !auth ||
          sessionStorage.getItem("muxu-access-token") !== auth.access_token
        )
          return;
        persist({
          projects: current.current.projects.map((project) =>
            project.name === name
              ? {
                  ...project,
                  cloudId: remote.id,
                  cloudRevision: remote.revision,
                  cloudUpdatedAt: remote.updated_at,
                }
              : project,
          ),
        });
        const latest = await muxuApi.projects(auth.access_token);
        if (sessionStorage.getItem("muxu-access-token") !== auth.access_token)
          return;
        setCloud(latest);
        notify("方案已保存到云端");
      } catch (error) {
        notify(error instanceof Error ? error.message : "云端保存失败");
      } finally {
        setBusy(false);
      }
    },
    [auth, current, notify, persist],
  );
  async function importLocal() {
    if (!auth) return;
    setBusy(true);
    try {
      const existing = await muxuApi.projects(auth.access_token);
      const signatures = new Set(
        existing.map((project) => JSON.stringify([project.name, project.data])),
      );
      let imported = 0;
      for (const project of guestProjects) {
        const signature = JSON.stringify([project.name, project.data]);
        if (!signatures.has(signature)) {
          await muxuApi.createProject(
            auth.access_token,
            project.name,
            project.data,
          );
          signatures.add(signature);

          imported++;
        }
      }
      const remoteProjects = await muxuApi.projects(auth.access_token);
      if (sessionStorage.getItem("muxu-access-token") !== auth.access_token)
        return;
      setCloud(remoteProjects);
      persist({
        projects: remoteProjects.map((p) => ({
          name: p.name,
          data: p.data,
          cloudId: p.id,
          cloudRevision: p.revision,
          cloudUpdatedAt: p.updated_at,
        })),
      });
      notify(`已导入 ${imported} 个方案；本地记录仍保留`);
    } catch (error) {
      notify(error instanceof Error ? error.message : "导入失败");
    } finally {
      setBusy(false);
    }
  }
  async function resolveConflict(choice: "remote" | "local") {
    if (!auth || !conflict) return;
    if (choice === "remote") {
      if (
        !auth ||
        sessionStorage.getItem("muxu-access-token") !== auth.access_token
      )
        return;
      persist({
        projects: current.current.projects.map((project) =>
          project.name === conflict.local.name
            ? {
                ...project,
                data: conflict.remote.data,
                cloudId: conflict.remote.id,
                cloudRevision: conflict.remote.revision,
                cloudUpdatedAt: conflict.remote.updated_at,
              }
            : project,
        ),
      });
      setConflict(null);
      notify("已采用云端版本");
      load(conflict.remote.data);
      return;
    }
    setBusy(true);
    try {
      const updated = await muxuApi.updateProject(auth.access_token, {
        id: conflict.remote.id,
        name: conflict.local.name,
        data: conflict.local.data,
        revision: conflict.remote.revision,
      });
      if (
        !auth ||
        sessionStorage.getItem("muxu-access-token") !== auth.access_token
      )
        return;
      persist({
        projects: current.current.projects.map((project) =>
          project.name === conflict.local.name
            ? {
                ...project,
                data: conflict.local.data,
                cloudId: updated.id,
                cloudRevision: updated.revision,
                cloudUpdatedAt: updated.updated_at,
              }
            : project,
        ),
      });
      const latest = await muxuApi.projects(auth.access_token);
      if (sessionStorage.getItem("muxu-access-token") !== auth.access_token)
        return;
      setCloud(latest);
      setConflict(null);
      notify("已用本地版本覆盖云端版本");
    } catch (error) {
      notify(error instanceof Error ? error.message : "冲突处理失败");
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    if (
      !auth ||
      !done.length ||
      sessionStorage.getItem("muxu-access-token") !== auth.access_token
    )
      return;
    void muxuApi
      .updateProgress(auth.access_token, done)
      .catch(() => notify("木工房进度暂未同步，请稍后重试"));
  }, [auth, done, notify]);
  async function saveCloudNote(body: string) {
    if (!auth) return;
    setBusy(true);
    try {
      await muxuApi.createNote(auth.access_token, body);
      setCloudNotes(true);
      notify("手记已同步到云端");
    } catch (error) {
      notify(error instanceof Error ? error.message : "云端手记保存失败");
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    if (!auth) return;
    const refresh = () =>
      void refreshBusiness(auth.access_token).catch(() =>
        notify("工作台刷新失败"),
      );
    window.addEventListener("muxu-inquiry", refresh);
    return () => window.removeEventListener("muxu-inquiry", refresh);
  }, [auth, notify]);
  async function refreshBusiness(token: string) {
    const [nextCustomers, nextInquiries, nextOrders] = await Promise.all([
      muxuApi.customers(token),
      muxuApi.inquiries(token),
      muxuApi.orders(token),
    ]);
    if (sessionStorage.getItem("muxu-access-token") !== token) return;
    setCustomers(nextCustomers);
    setInquiries(nextInquiries);
    setOrders(nextOrders);
  }
  async function addCustomer() {
    if (!auth || !customerName.trim()) return;
    try {
      await muxuApi.createCustomer(auth.access_token, {
        name: customerName,
        contact: customerContact,
        address: "",
        preferred_material: "",
        notes: "",
      });
      setCustomerName("");
      setCustomerContact("");
      await refreshBusiness(auth.access_token);
      notify("客户资料已保存");
    } catch (error) {
      notify(error instanceof Error ? error.message : "客户保存失败");
    }
  }
  async function addCommunication(inquiryId: string) {
    if (!auth) return;
    const body = communicationDraft[inquiryId]?.trim();
    if (!body) return;
    try {
      await muxuApi.addCommunication(auth.access_token, inquiryId, body);
      const entries = await muxuApi.communications(
        auth.access_token,
        inquiryId,
      );
      setCommunications((old) => ({
        ...old,
        [inquiryId]: entries.map((entry) => entry.body),
      }));
      setCommunicationDraft((old) => ({ ...old, [inquiryId]: "" }));
      notify("沟通记录已添加");
    } catch (error) {
      notify(error instanceof Error ? error.message : "沟通记录保存失败");
    }
  }
  async function businessError(error: unknown) {
    if (error instanceof ApiError && error.status === 409 && auth) {
      await refreshBusiness(auth.access_token).catch(() =>
        notify("工作台刷新失败"),
      );
    }
    notify(error instanceof Error ? error.message : "操作失败，请重试");
  }
  async function loadQuote(id: string) {
    if (!auth) return;
    try {
      const q = await muxuApi.quote(auth.access_token, id);
      if (auth.access_token !== sessionStorage.getItem("muxu-access-token"))
        return;
      if (q)
        setQuoteDraft((old) => ({
          ...old,
          [id]: {
            material_cost: q.material_cost,
            hardware_cost: q.hardware_cost,
            labor_cost: q.labor_cost,
            finishing_cost: q.finishing_cost,
            shipping_cost: q.shipping_cost,
            reserve_percent: q.reserve_percent,
            notes: q.notes,
          },
        }));
      setTotals((old) => ({ ...old, [id]: q?.total ?? null }));
      setDirty((old) => ({ ...old, [id]: false }));
    } catch (error) {
      await businessError(error);
    }
  }
  async function saveInquiryQuote(inquiryId: string) {
    if (!auth) return;
    const draft = quoteDraft[inquiryId] ?? {
      material_cost: 0,
      hardware_cost: 0,
      labor_cost: 0,
      finishing_cost: 0,
      shipping_cost: 0,
      reserve_percent: 10,
      notes: "内部报价草稿；需人工复核，不构成生产结算报价。",
    };
    try {
      const saved = await muxuApi.saveQuote(
        auth.access_token,
        inquiryId,
        draft,
      );
      setTotals((old) => ({ ...old, [inquiryId]: saved.total }));
      setDirty((old) => ({ ...old, [inquiryId]: false }));
      await refreshBusiness(auth.access_token);
      notify("内部报价草稿已保存");
    } catch (error) {
      await businessError(error);
    }
  }
  async function startOrder(inquiryId: string) {
    if (!auth) return;
    try {
      await muxuApi.createOrder(auth.access_token, inquiryId);
      await refreshBusiness(auth.access_token);
      notify("订单已建立");
    } catch (error) {
      await businessError(error);
    }
  }
  async function changeOrderStatus(orderId: string, status: string) {
    if (!auth) return;
    try {
      await muxuApi.updateOrderStatus(
        auth.access_token,
        orderId,
        status,
        "工作台状态更新",
      );
      await refreshBusiness(auth.access_token);
      notify("订单进度已更新");
    } catch (error) {
      await businessError(error);
    }
  }
  useEffect(() => {
    async function onCloudSave(event: Event) {
      const { token, data } = (
        event as CustomEvent<{ token: string; data: Design }>
      ).detail;
      if (!auth || auth.access_token !== token) return;
      await saveCloud(data);
    }
    window.addEventListener("muxu-cloud-save", onCloudSave);
    return () => window.removeEventListener("muxu-cloud-save", onCloudSave);
  }, [auth, saveCloud]);
  return (
    <>
      <section className="wrap" id="notes">
        <div className={css.title}>
          <h2>木工手记</h2>
          <span>{auth ? "云端账户" : "本地 · 仅当前浏览器"}</span>
        </div>
        <div className={css.columns}>
          <div>
            <label htmlFor="memo">今天观察到了什么？</label>
            <Memo
              id="memo"
              aria-label="个人手记"
              placeholder="记下今天的试装结果、想尝试的木材……"
              value={memo}
              onChange={(e) => write(e.target.value)}
            />
            <Action
              id="record"
              className="primary"
              onClick={() => {
                if (!memo.trim()) return notify("请先写下手记");
                persist(
                  {
                    notes: [
                      new Date().toLocaleDateString() + "　" + memo.trim(),
                      ...notes,
                    ],
                  },
                  "已保存手记",
                );
                const token = auth?.access_token;
                if (token) void saveCloudNote(memo.trim());
                write("");
              }}
            >
              保存手记
            </Action>
          </div>
          <div id="entries">
            <h3>历史手记</h3>
            {!notes.length && <p>还没有手记。试装一次，记录榫肩是否贴合。</p>}
            <a href="#joints">观察连接</a>
            {notes.map((text, i) => (
              <div key={i}>
                {text}
                <br />
                <Action
                  onClick={() =>
                    persist({ notes: notes.filter((_, n) => n !== i) })
                  }
                >
                  删除
                </Action>
              </div>
            ))}
          </div>
        </div>{" "}
        <div id="journal">
          {articles.map(([title, body]) => (
            <details key={title}>
              <summary>{title}</summary>
              <p>{body}</p>
            </details>
          ))}
        </div>
      </section>
      <section className="wrap" id="desk">
        <small>08　/　YOUR STUDIO</small>
        <h2>我的方案</h2>
        <p>保存在当前浏览器，可重新编辑、导出或整理成定制需求。</p>
        <div className={css.columns}>
          <div id="saved">
            <h3>{auth ? "当前账户方案" : "本地方案"}</h3>
            {projects.length ? (
              projects.map(({ name, data }, i) => (
                <div key={i}>
                  {name}
                  <br />
                  <Action onClick={() => load(data)}>重新编辑</Action>
                  <Action
                    onClick={() =>
                      persist({ projects: projects.filter((_, n) => n !== i) })
                    }
                  >
                    删除
                  </Action>
                </div>
              ))
            ) : (
              <p>还没有方案。到自由设计里选一款家具，保存后会出现在这里。</p>
            )}
          </div>
          <section id="account" aria-labelledby="account-title">
            <h3 id="account-title">云端账户</h3>
            {!auth ? (
              <form onSubmit={(event) => event.preventDefault()}>
                <label>
                  邮箱
                  <TextField
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    required
                  />
                </label>
                <label>
                  密码
                  <TextField
                    type="password"
                    autoComplete="current-password"
                    minLength={10}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    required
                  />
                </label>
                <Action
                  type="button"
                  disabled={busy || !email || password.length < 10}
                  className="primary"
                  onClick={() => authenticate("login")}
                >
                  登录
                </Action>
                <Action
                  type="button"
                  disabled={busy || !email || password.length < 10}
                  onClick={() => authenticate("register")}
                >
                  创建账户
                </Action>
                <p>登录后可把方案同步到个人账户。现有本地方案不会自动上传。</p>
              </form>
            ) : (
              <div>
                <p>已登录：{auth.user.email}</p>
                <Action
                  disabled={busy || !guestProjects.length}
                  onClick={importLocal}
                >
                  导入本地方案（{guestProjects.length}）
                </Action>
                <Action
                  onClick={() => {
                    const refresh =
                      sessionStorage.getItem("muxu-refresh-token");
                    if (refresh) void muxuApi.logout(refresh);
                    sessionStorage.removeItem("muxu-access-token");
                    sessionStorage.removeItem("muxu-refresh-token");
                    switchSpace(null);
                    setAuth(null);
                    setConflict(null);
                    setCloudNotes(false);
                    write("");
                    setEmail("");
                    setCustomers([]);
                    setOrders([]);
                    setInquiries([]);
                    setCommunicationDraft({});
                    setCommunications({});
                    setCustomerName("");
                    setCustomerContact("");
                    setQuoteDraft({});
                    setDirty({});
                    setTotals({});
                    setCloud([]);
                  }}
                >
                  退出云端账户
                </Action>
                <div id="cloud-saved">
                  {cloud.length ? (
                    cloud.map((project) => (
                      <div key={project.id}>
                        {project.name}
                        <br />
                        <Action onClick={() => load(project.data)}>
                          重新编辑
                        </Action>
                      </div>
                    ))
                  ) : (
                    <p>云端还没有方案</p>
                  )}
                </div>
              </div>
            )}
            {conflict && (
              <div id="sync-conflict" role="alert">
                <strong>方案存在新版本</strong>
                <p>
                  云端更新时间：
                  {new Date(conflict.remote.updated_at).toLocaleString()}。
                  请选择要保留的版本。
                </p>
                <Action
                  disabled={busy}
                  onClick={() => void resolveConflict("remote")}
                >
                  使用云端版本
                </Action>
                <Action
                  disabled={busy}
                  onClick={() => void resolveConflict("local")}
                >
                  保留本地版本
                </Action>
              </div>
            )}
          </section>
        </div>
        {auth && (
          <section id="business-desk" aria-labelledby="business-title">
            <h3 id="business-title">客户与订单工作台</h3>
            <DeskNavigation
              orders={orders.map((order) => ({
                id: order.id,
                status: order.status,
              }))}
            />
            <p>客户资料与内部报价按账户保存；报价为工作草稿，须人工复核。</p>
            <div className={css.clients}>
              <div className="business-customers">
                <h4>客户资料 · {customers.length}</h4>
                <label>
                  姓名
                  <input
                    value={customerName}
                    onChange={(event) => setCustomerName(event.target.value)}
                  />
                </label>
                <label>
                  联系方式
                  <input
                    value={customerContact}
                    onChange={(event) => setCustomerContact(event.target.value)}
                  />
                </label>
                <button
                  disabled={!customerName.trim()}
                  onClick={() => void addCustomer()}
                >
                  保存客户
                </button>
                {customers.map((customer) => (
                  <p key={customer.id}>
                    <b>{customer.name}</b>
                    {customer.contact ? ` · ${customer.contact}` : ""}
                  </p>
                ))}
              </div>
              <div className="business-inquiries">
                <h4>定制咨询 · {inquiries.length}</h4>
                {inquiries.length ? (
                  inquiries.map((inquiry) => {
                    const id = inquiry.id;
                    const locked =
                      orders.some((o) => o.inquiry_id === id) ||
                      inquiry.status === "closed";
                    return (
                      <article className="business-record" key={inquiry.id}>
                        <h4>{describe(inquiry.project_data)}</h4>
                        <p>{inquiry.message || "未填写补充要求"}</p>
                        <label>
                          关联客户
                          <select
                            value={inquiry.customer_id ?? ""}
                            onChange={async (event) => {
                              if (!auth) return;
                              try {
                                await muxuApi.setInquiryCustomer(
                                  auth.access_token,
                                  inquiry.id,
                                  event.target.value || null,
                                );
                                await refreshBusiness(auth.access_token);
                              } catch (error) {
                                await businessError(error);
                              }
                            }}
                          >
                            <option value="">未关联</option>
                            {customers.map((customer) => (
                              <option key={customer.id} value={customer.id}>
                                {customer.name}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label>
                          咨询状态
                          <select
                            disabled={orders.some(
                              (o) => o.inquiry_id === inquiry.id,
                            )}
                            value={inquiry.status}
                            onChange={async (event) => {
                              if (!auth) return;
                              try {
                                await muxuApi.updateInquiryStatus(
                                  auth.access_token,
                                  inquiry.id,
                                  event.target.value as ApiInquiry["status"],
                                );
                                await refreshBusiness(auth.access_token);
                              } catch (error) {
                                await businessError(error);
                              }
                            }}
                          >
                            <option value="received">已收到</option>
                            <option value="reviewing">评估中</option>
                            <option disabled value="quoted">
                              已报价
                            </option>
                            <option disabled value="in_production">
                              制作中
                            </option>
                            <option disabled value="completed">
                              已完成
                            </option>
                            <option value="closed">已关闭</option>
                          </select>
                        </label>
                        <details
                          onToggle={(e) => {
                            if (e.currentTarget.open && !communications[id])
                              void muxuApi
                                .communications(auth.access_token, id)
                                .then((rows) =>
                                  setCommunications((old) => ({
                                    ...old,
                                    [id]: rows.map((r) => r.body),
                                  })),
                                )
                                .catch(businessError);
                          }}
                        >
                          <summary>沟通记录</summary>
                          {(communications[inquiry.id] ?? []).map(
                            (body, index) => (
                              <p key={`${index}-${body}`}>{body}</p>
                            ),
                          )}
                          <textarea
                            aria-label="新增沟通记录"
                            value={communicationDraft[inquiry.id] ?? ""}
                            onChange={(event) =>
                              setCommunicationDraft((old) => ({
                                ...old,
                                [inquiry.id]: event.target.value,
                              }))
                            }
                          />
                          <button
                            onClick={() => void addCommunication(inquiry.id)}
                          >
                            添加记录
                          </button>
                        </details>
                        <details
                          onToggle={(e) => {
                            if (
                              e.currentTarget.open &&
                              totals[id] === undefined
                            )
                              void loadQuote(id);
                          }}
                        >
                          <summary>内部报价草稿</summary>
                          {locked && <p>报价已锁定，仅供查看。</p>}
                          {totals[id] != null && (
                            <p>
                              已保存报价：¥{totals[id]}
                              {dirty[id] ? "（修改未保存）" : ""}
                            </p>
                          )}
                          <button onClick={() => void loadQuote(id)}>
                            重新载入报价
                          </button>
                          <fieldset
                            disabled={locked || totals[id] === undefined}
                          >
                            {(
                              [
                                "material_cost",
                                "hardware_cost",
                                "labor_cost",
                                "finishing_cost",
                                "shipping_cost",
                                "reserve_percent",
                              ] as const
                            ).map((field) => (
                              <label key={field}>
                                {
                                  {
                                    material_cost: "材料费",
                                    hardware_cost: "五金连接件",
                                    labor_cost: "工时",
                                    finishing_cost: "涂装",
                                    shipping_cost: "运费",
                                    reserve_percent: "预留比例 %",
                                  }[field]
                                }
                                <input
                                  type="number"
                                  min="0"
                                  value={
                                    quoteDraft[id]?.[field] ??
                                    (field === "reserve_percent" ? 10 : 0)
                                  }
                                  onChange={(event) => {
                                    setDirty((old) => ({ ...old, [id]: true }));
                                    setQuoteDraft((old) => ({
                                      ...old,
                                      [inquiry.id]: {
                                        material_cost: 0,
                                        hardware_cost: 0,
                                        labor_cost: 0,
                                        finishing_cost: 0,
                                        shipping_cost: 0,
                                        reserve_percent: 10,
                                        notes:
                                          "内部报价草稿；需人工复核，不构成生产结算报价。",
                                        ...old[inquiry.id],
                                        [field]: Number(event.target.value),
                                      },
                                    }));
                                  }}
                                />
                              </label>
                            ))}
                            <button
                              onClick={() => void saveInquiryQuote(inquiry.id)}
                            >
                              保存报价草稿
                            </button>
                          </fieldset>
                          {!locked &&
                            inquiry.status === "quoted" &&
                            totals[id] != null && (
                              <button
                                disabled={dirty[id]}
                                onClick={() => void startOrder(id)}
                              >
                                创建订单
                              </button>
                            )}
                        </details>
                      </article>
                    );
                  })
                ) : (
                  <p>还没有云端咨询。可在设计器的“定制咨询”中提交。</p>
                )}
              </div>
            </div>
            <Finance
              token={auth.access_token}
              key={auth.access_token + "finance"}
            />
            <Outlays
              token={auth.access_token}
              key={auth.access_token + "outlays"}
            />
            <MonthlyReport
              key={auth.access_token + "month"}
              token={auth.access_token}
            />
            <Inventory
              onPlan={(updated) => {
                if (
                  sessionStorage.getItem("muxu-access-token") ===
                  auth.access_token
                )
                  setOrders((previous) =>
                    previous.map((o) => (o.id === updated.id ? updated : o)),
                  );
              }}
              inquiries={inquiries}
              token={auth.access_token}
              key={auth.access_token}
              orders={orders}
            />
            <div className="business-orders">
              <h4>订单进度 · {orders.length}</h4>
              {orders.map((order) => (
                <article
                  className="business-record"
                  key={order.id}
                  data-order-id={order.id}
                >
                  <Payments
                    key={order.id + order.status}
                    token={auth.access_token}
                    id={order.id}
                  />
                  <Costs
                    token={auth.access_token}
                    id={order.id}
                    key={
                      auth.access_token +
                      order.id +
                      order.status +
                      (order.work?.entries.length ?? 0)
                    }
                  />
                  <Production
                    order={order}
                    token={auth.access_token}
                    update={(next) => {
                      if (
                        sessionStorage.getItem("muxu-access-token") ===
                        auth.access_token
                      )
                        setOrders((prev) =>
                          prev.map((o) => (o.id === next.id ? next : o)),
                        );
                    }}
                  />
                  {order.cut_plan && (
                    <details>
                      <summary>
                        分板开料单 · 第 {order.cut_plan.revision} 版
                      </summary>
                      <p>
                        顺纹 · 锯缝 3 mm · 零余量 · 待配：
                        {order.cut_plan.missing.join("、") || "无"}
                      </p>
                      {order.cut_plan.sheets.map((s, i) => (
                        <div key={i}>
                          <p>
                            板 {i + 1} · 库存 {s.item_id.slice(0, 8)} ·{" "}
                            {s.cuts.length} 件
                          </p>
                          <button
                            onClick={() =>
                              exportSheet(
                                "开料-" +
                                  order.id.slice(0, 8) +
                                  "-" +
                                  (i + 1) +
                                  ".csv",
                                [
                                  [
                                    order.id,
                                    s.item_id,
                                    "板号",
                                    i + 1,
                                    "版次",
                                    order.cut_plan?.revision,
                                    "锯缝 mm",
                                    3,
                                  ],
                                  ["名称", "X", "Y", "长", "宽"],
                                  ...(s.defect
                                    ? [
                                        [
                                          "避让",
                                          s.defect.x,
                                          s.defect.y,
                                          s.defect.length,
                                          s.defect.width,
                                        ],
                                      ]
                                    : []),
                                  ...s.cuts.map((p) => [
                                    p.name,
                                    p.x,
                                    p.y,
                                    p.length,
                                    p.width,
                                  ]),
                                ]
                                  .map((r) => r.join(","))
                                  .join("\r\n"),
                              )
                            }
                          >
                            导出板 {i + 1} 开料单
                          </button>
                        </div>
                      ))}
                    </details>
                  )}
                  {(() => {
                    const design = inquiries.find(
                      (q) => q.id === order.inquiry_id,
                    )?.project_data;
                    const bill =
                      order.bill ?? (design ? orderBillV1(design) : null);
                    return bill ? (
                      <>
                        <details>
                          <summary>
                            {order.bill ? "建单清单" : "历史清单 · 按咨询复算"}
                          </summary>
                          <p>{bill.wood}</p>
                          {bill.parts.map(([name, n, x, y, z]) => (
                            <p key={name}>
                              {name} · {n} 件 · {x}×{y}×{z} mm
                            </p>
                          ))}
                          {bill.hardware && (
                            <p>
                              {bill.hardware.name} · {bill.hardware.quantity}{" "}
                              {bill.hardware.unit}
                            </p>
                          )}
                        </details>
                        <CutPreview bill={bill} id={order.id} />
                      </>
                    ) : (
                      <p>未读取到清单</p>
                    );
                  })()}
                  <p>
                    订单 {order.id.slice(0, 8)} · {stages[order.status]}
                  </p>
                  <label>
                    更新阶段
                    <select
                      disabled={["completed", "cancelled"].includes(
                        order.status,
                      )}
                      value={order.status}
                      onChange={(event) =>
                        void changeOrderStatus(order.id, event.target.value)
                      }
                    >
                      <option disabled value="confirmed">
                        客户确认
                      </option>
                      <option
                        disabled={order.status !== "confirmed"}
                        value="in_production"
                      >
                        制作中
                      </option>
                      <option
                        disabled={order.status !== "confirmed"}
                        value="batch_start"
                      >
                        制作中（分批领料）
                      </option>
                      <option
                        disabled={
                          order.status !== "in_production" ||
                          Boolean(order.work && !order.work.checked)
                        }
                        value="ready"
                      >
                        待交付
                      </option>
                      <option
                        disabled={order.status !== "ready"}
                        value="completed"
                      >
                        已完成
                      </option>
                      <option
                        disabled={["completed", "cancelled"].includes(
                          order.status,
                        )}
                        value="cancelled"
                      >
                        已取消
                      </option>
                    </select>
                  </label>
                  <ol>
                    {order.events.map((event) => (
                      <li key={event.id}>
                        {stages[event.status]} {event.note} ·{" "}
                        {new Date(event.created_at).toLocaleString()}
                      </li>
                    ))}
                  </ol>
                </article>
              ))}
            </div>
          </section>
        )}
        <div id="training">
          练习进度 {done.length} / 3　{done.join(" · ")}
        </div>
        {auth && (
          <p id="cloud-status" role="status">
            已连接云端账户 · 手记同步可用{cloudNotes ? " · 最近手记已同步" : ""}
          </p>
        )}
      </section>
      <div id="toast" role="status">
        {message}
      </div>
    </>
  );
}
