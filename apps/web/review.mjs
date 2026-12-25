import { flows } from "./flows.mjs";
import { chromium } from "playwright-core";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { resolve, sep, extname } from "node:path";
import { createServer } from "node:http";
import assert from "node:assert/strict";
const executablePath = [
  process.env.CHROME_PATH,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
].find((p) => p && existsSync(p));
const server = createServer((req, res) => {
  try {
    const route = new URL(req.url, "http://localhost").pathname;
    const file = resolve(
      "out",
      "." + route + (route.endsWith("/") ? "index.html" : ""),
    );
    if (!file.startsWith(resolve("out") + sep)) throw Error();
    const body = readFileSync(file);
    res.setHeader(
      "Content-Type",
      { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" }[
        extname(file)
      ] || "application/octet-stream",
    );
    res.end(body);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = "http://127.0.0.1:" + server.address().port;
const browser = await chromium.launch({
  executablePath,
  args: ["--enable-unsafe-swiftshader"],
});
try {
  mkdirSync("test-results/review", { recursive: true });
  for (const width of [1440, 390]) {
    const page = await browser.newPage({
      viewport: { width, height: 900 },
      reducedMotion: "reduce",
      hasTouch: width === 390,
    });
    page.setDefaultTimeout(7500);
    const failures = [];
    const artifacts = "test-results/" + width;
    mkdirSync(artifacts, { recursive: true });
    await page.context().tracing.start({ screenshots: true, snapshots: true });
    try {
      let account = "";
      let mockProjects = [];
      let mockCustomers = [];
      let mockInquiries = [];
      let mockOrders = [];
      let stock = [];
      const quotes = new Map(),
        messages = new Map();
      await page.route("http://127.0.0.1:8000/**", async (route) => {
        const request = route.request();
        const path = new URL(request.url()).pathname;
        const method = request.method();
        const json = request.postDataJSON?.() ?? {};
        if (path.endsWith("/stock")) {
          if (method === "POST") {
            if (!json.item_id)
              stock.push({
                ...json,
                id: crypto.randomUUID(),
                balance: 0,
                available: 0,
                held: 0,
                entries: [],
              });
            const item = json.item_id
              ? stock.find((i) => i.id === json.item_id)
              : stock.at(-1);
            if (["receive", "return"].includes(json.action))
              item.balance += json.quantity;
            else
              item.held +=
                json.action === "reserve" ? json.quantity : -json.quantity;
            if (json.action === "issue") item.balance -= json.quantity;
            item.available = item.balance - item.held;
            item.entries.unshift({
              ...json,
              created_at: new Date().toISOString(),
            });
          }
          return route.fulfill({ json: stock });
        }
        if (
          path.includes("/orders/") &&
          !json.batch_issue &&
          ["in_production", "ready", "cancelled"].includes(json.status)
        ) {
          const id = path.split("/").at(-2);
          for (const item of stock) {
            const count = item.entries
              .filter((e) => e.order_id === id)
              .reduce(
                (n, e) =>
                  n +
                  (e.action === "reserve"
                    ? e.quantity
                    : ["issue", "release"].includes(e.action)
                      ? -e.quantity
                      : 0),
                0,
              );
            if (!count) continue;
            const issue = json.status === "in_production";
            item.entries.unshift({
              action: issue ? "issue" : "release",
              order_id: id,
              quantity: count,
              created_at: new Date().toISOString(),
            });
            if (issue) item.balance -= count;
            item.held -= count;
            item.available = item.balance - item.held;
          }
        }
        if (path.endsWith("/auth/register") || path.endsWith("/auth/login")) {
          account = json.email;
          return route.fulfill({
            status: path.endsWith("/register") ? 201 : 200,
            contentType: "application/json",
            body: JSON.stringify({
              access_token: "review-token",
              refresh_token: "review-refresh-token-for-e2e-test",
              token_type: "bearer",
              expires_in: 3600,
              user: {
                id: "review-user",
                email: json.email,
                created_at: new Date().toISOString(),
              },
            }),
          });
        }
        if (path.endsWith("/auth/me")) {
          return route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify({
              id: "review-user",
              email: "maker@example.com",
              created_at: new Date().toISOString(),
            }),
          });
        }
        if (path.endsWith("/auth/logout")) {
          return route.fulfill({ status: 204, body: "" });
        }
        if (path.endsWith("/catalog/materials")) {
          return route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify(
              [
                {
                  id: "oak",
                  slug: "white-oak",
                  name: "白橡木",
                  price_per_m3: 9800,
                },
                {
                  id: "walnut",
                  slug: "black-walnut",
                  name: "黑胡桃木",
                  price_per_m3: 16801,
                },
                {
                  id: "cherry",
                  slug: "cherry",
                  name: "北美樱桃木",
                  price_per_m3: 10800,
                },
                { id: "ash", slug: "ash", name: "白蜡木", price_per_m3: 8500 },
                {
                  id: "beech",
                  slug: "beech",
                  name: "欧洲山毛榉",
                  price_per_m3: 6500,
                },
                {
                  id: "pine",
                  slug: "pine",
                  name: "欧洲赤松",
                  price_per_m3: 3600,
                },
              ].reverse(),
            ),
          });
        }
        if (path.endsWith("/catalog/tools")) {
          return route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify([
              {
                id: "square",
                slug: "try-square",
                name: "角尺",
                sort_order: 10,
              },
              { id: "plane", slug: "hand-plane", name: "木刨", sort_order: 20 },
            ]),
          });
        }
        if (path.endsWith("/projects") && method === "GET") {
          return route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify(mockProjects),
          });
        }
        if (path.endsWith("/projects") && method === "POST") {
          const record = {
            id: `review-project-${mockProjects.length}`,
            name: json.name,
            data: json.data,
            revision: 1,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          };
          mockProjects = [...mockProjects, record];
          return route.fulfill({
            status: 201,
            contentType: "application/json",
            body: JSON.stringify(record),
          });
        }
        if (path.endsWith("/notes") && method === "GET") {
          return route.fulfill({
            json: [
              {
                body:
                  account === "second@example.com" ? "乙的手记" : "甲的手记",
              },
            ],
          });
        }
        if (path.endsWith("/notes") && method === "POST") {
          return route.fulfill({
            status: 201,
            contentType: "application/json",
            body: JSON.stringify({
              id: "review-note",
              body: json.body,
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            }),
          });
        }
        if (path.endsWith("/workshop/progress") && method === "GET") {
          return route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify({
              steps: [],
              updated_at: new Date().toISOString(),
            }),
          });
        }
        if (path.endsWith("/workshop/progress") && method === "PUT") {
          return route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify({
              steps: json.steps,
              updated_at: new Date().toISOString(),
            }),
          });
        }
        if (path.endsWith("/customers") && method === "GET") {
          return route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify(mockCustomers),
          });
        }
        if (path.endsWith("/customers") && method === "POST") {
          const customer = {
            id: "review-customer",
            ...json,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          };
          mockCustomers = [...mockCustomers, customer];
          return route.fulfill({
            status: 201,
            contentType: "application/json",
            body: JSON.stringify(customer),
          });
        }
        if (path.endsWith("/inquiries") && method === "GET") {
          return route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify(mockInquiries),
          });
        }
        if (path.endsWith("/orders") && method === "GET") {
          return route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify(mockOrders),
          });
        }
        const id = path.split("/").at(-2);
        const inquiry = mockInquiries.find((x) => x.id === id);
        const reply = (data) =>
          route.fulfill({
            status: 200,
            contentType: "application/json",
            body: JSON.stringify(data),
          });
        const event = () => ({
          id: crypto.randomUUID(),
          status: json.status,
          note: json.note,
          created_at: new Date().toISOString(),
        });
        if (inquiry) {
          if (path.endsWith("/communications")) {
            const rows = messages.get(id) ?? [];
            if (method === "GET") return reply(rows);
            rows.push({ ...json, id: crypto.randomUUID() });
            messages.set(id, rows);
            return reply(rows.at(-1));
          }
          if (path.endsWith("/quote")) {
            if (method === "GET") return reply(quotes.get(id) ?? null);
            const cost = Object.entries(json).reduce(
              (sum, [key, val]) => (key.endsWith("_cost") ? sum + val : sum),
              0,
            );
            quotes.set(id, {
              ...json,
              total: Math.ceil((cost * (100 + json.reserve_percent)) / 100),
            });
            inquiry.status = "quoted";
            return reply(quotes.get(id));
          }
          if (path.endsWith("/order")) {
            const order = {
              id: crypto.randomUUID(),
              inquiry_id: id,
              status: json.status,
              events: [event()],
            };
            mockOrders.push(order);
            return reply(order);
          }
          if (method === "PATCH") return reply(Object.assign(inquiry, json));
        }
        if (path.endsWith("/business/outlays"))
          return reply({
            today: "2026-12-25",
            batches: [
              {
                id: 1,
                name: "白橡木",
                supplier: "木场",
                batch: "A01",
                total: 12500,
                paid: method === "POST" ? json.amount : 0,
              },
            ],
            history: method === "POST" ? [json] : [],
          });
        if (path.includes("/business/monthly"))
          return reply({
            orders: 2,
            revenue: 50000,
            costed: 1,
            profit: 8000,
            materials: 12000,
            minutes: 150,
            reworked: 1,
            usage: { 张: 2 },
          });
        if (path.includes("/orders/") && method === "PATCH") {
          const order = mockOrders.find((o) => o.id === id);
          order.status = json.status;
          order.events.push(event());
          mockInquiries.find((i) => i.id === order.inquiry_id).status =
            { completed: "completed", cancelled: "closed" }[json.status] ??
            "in_production";
          return reply(order);
        }
        if (/\/inquiries$/.test(path) && method === "POST") {
          const inquiry = {
            id: crypto.randomUUID(),
            project_data: json.project_data,
            message: json.message,
            customer_id: json.customer_id ?? null,
            status: "received",
            created_at: new Date().toISOString(),
          };
          mockInquiries = [...mockInquiries, inquiry];
          return route.fulfill({
            status: 201,
            contentType: "application/json",
            body: JSON.stringify(inquiry),
          });
        }
        return route.fulfill({
          status: 404,
          contentType: "application/json",
          body: JSON.stringify({ detail: "Not Found" }),
        });
      });
      page.on("requestfailed", (r) => {
        if (r.failure()?.errorText !== "net::ERR_ABORTED")
          failures.push(r.url() + " " + r.failure()?.errorText);
      });
      page.on("pageerror", (error) => failures.push(error.message));
      page.on("response", (r) => {
        if (r.status() >= 400) failures.push(r.status() + " " + r.url());
      });
      page.on("console", (m) => {
        if (m.type() !== "error") return;
        if (
          width === 390 &&
          m
            .text()
            .startsWith("THREE.WebGLRenderer: Error creating WebGL context")
        )
          return;
        failures.push(m.text());
      });
      if (width === 390)
        await page.addInitScript(() => {
          const original = HTMLCanvasElement.prototype.getContext;
          HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
            return String(type).includes("webgl")
              ? null
              : original.call(this, type, ...rest);
          };
        });
      const target = process.env.REVIEW_URL || base;
      await page.goto(target);
      const sub = page;
      assert.equal(await page.locator("main iframe").count(), 0);
      await page
        .locator(width === 390 ? "#mount svg" : "#mount canvas")
        .waitFor();
      await sub.locator("#product").waitFor();
      assert(
        await page.evaluate(() => document.body.scrollWidth <= innerWidth),
      );
      assert.equal(await page.locator(".tile").count(), 6);
      assert.equal(await page.locator("nav a").count(), 7);
      for (let i = 0; i < 6; i++) {
        await page.locator(".tile").nth(i).click();
        assert.equal(
          await page.locator("#product").innerText(),
          [
            "窗边几",
            "薄暮床头架",
            "长岸茶几",
            "窄廊花架",
            "小满书桌",
            "低格书架",
          ][i],
        );
        assert.equal(
          await page.locator("#shelves option").count(),
          [3, 3, 2, 4, 2, 5][i],
        );
        assert.equal(
          await page.locator("#paramw").getAttribute("min"),
          ["320", "360", "700", "420", "800", "600"][i],
        );
        assert((await page.locator("#structure").innerText()).length > 12);
      }
      assert(!/�|\?\?/.test(await page.locator("body").innerText()));
      if (!process.env.REVIEW_URL)
        await page.screenshot({ path: "test-results/review/" + width + ".png" });
      if (!process.env.REVIEW_URL)
        await page
          .locator("#works")
          .screenshot({ path: "test-results/review/gallery-" + width + ".png" });
      await page.getByText("黑胡桃木", { exact: true }).first().click();
      const hero = page.locator(".hero");
      await page.route(
        "**/mu-v2/side-1-0.webp",
        (route) =>
          route.fulfill({
            status: 200,
            contentType: "image/webp",
            body: "invalid",
          }),
        { times: 1 },
      );
      const shelf = hero.getByRole("button", { name: "下层板", exact: true });
      await shelf.click();
      await hero.locator(".side-drawing").waitFor({ timeout: 4500 });
      await hero.getByRole("button", { name: "重试加载" }).click();
      await hero
        .locator(".model-notice")
        .waitFor({ state: "detached", timeout: 4500 });
      assert.equal(await shelf.getAttribute("aria-pressed"), "false");
      await hero.getByRole("button", { name: "显示尺寸" }).click();
      await hero.getByText("宽 420 mm", { exact: true }).waitFor();
      await page.screenshot({
        path: "test-results/review/v2-home-" + width + ".png",
      });
      await page.locator(".measure").click();
      await page.locator(".hero .primary").press("Enter");
      assert.equal(await sub.locator("#species").inputValue(), "1");
      assert.equal(await sub.locator("#shelves").inputValue(), "0");
      await page.keyboard.press("Escape");
      assert(
        await page
          .locator(".hero .primary")
          .evaluate((el) => el === document.activeElement),
      );
      await page.locator('nav a[href="#woods"]').click();
      await page.waitForURL("**/#woods");
      const woodsInView = () => {
        const woods = document.getElementById("woods");
        if (!woods || location.hash !== "#woods") return false;
        const top = woods.getBoundingClientRect().top;
        return top >= -2 && top < innerHeight;
      };
      await page.waitForFunction(woodsInView);
      await page.goto(target + "/");
      await page.locator("#woods").waitFor({ state: "attached" });
      await page.goto(target + "/#woods");
      await page.waitForFunction(woodsInView);
      await page.reload();
      await page.locator("#tool-catalog").waitFor();
      await page.waitForFunction(woodsInView);
      await page.getByRole("button", { name: "书房", exact: true }).click();
      assert.equal(await page.locator(".tile").count(), 2);
      await page.locator(".tile").first().click();
      assert.equal(await sub.locator("#product").innerText(), "小满书桌");
      if (width === 390)
        await sub.locator("#mount svg").waitFor({ state: "visible" });
      await flows(page, sub, width);
      await page.goto(target + "/design-system/");
      await page.locator("h1").waitFor();
      const tokens = page.getByRole("switch", { name: "显示变量名" });
      await tokens.waitFor();
      await page.locator(".model-notice").waitFor({ state: "detached" });
      if (width === 390) await tokens.tap();
      else await tokens.press("Space");
      await page.getByText("--paper", { exact: true }).waitFor();
      await page.getByRole("button", { name: "黑胡桃木" }).click();
      await page.getByRole("button", { name: "下层板" }).click();
      await page.getByRole("img", { name: "黑胡桃木窗边几，无层板" }).waitFor();
      await page.getByRole("button", { name: "显示尺寸" }).click();
      await page.getByText("宽 420 × 深 320 × 高 480 mm").waitFor();
      assert(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
      await page.locator(".model-notice").waitFor({ state: "detached" });
      await page.screenshot({ path: `test-results/review/system-${width}.png`, fullPage: true });
      assert.deepEqual(failures, []);
      console.log("OK", width);
      await page.context().tracing.stop();
    } catch (error) {
      console.error("Failure", width, failures);
      await page
        .screenshot({ path: artifacts + "/failure.png", timeout: 4000 })
        .catch(() => {});
      await page.context().tracing.stop({ path: artifacts + "/trace.zip" });
      throw error;
    } finally {
      await page.close();
    }
  }
} finally {
  await browser.close();
  server.close();
}
