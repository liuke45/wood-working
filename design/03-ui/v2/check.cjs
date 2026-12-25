// 仅检查离线画板与演示路径；所有数据均来自示例帧。
const { chromium } = require("../../../apps/web/node_modules/playwright-core");
const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path"),
  { pathToFileURL } = require("node:url");
const local = (file) => pathToFileURL(path.join(__dirname, file)).href;
(async () => {
  const browser = await chromium.launch({
    executablePath: [
      process.env.CHROME_PATH,
      "C:/Program Files/Google/Chrome/Application/chrome.exe",
      "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    ].find((f) => f && fs.existsSync(f)),
  });
  try {
    await Promise.all(
      [1440, 390].map(async (width) => {
        const mobile = width === 390,
          errors = [],
          page = await browser.newPage({
            viewport: { width, height: mobile ? 844 : 900 },
            hasTouch: mobile,
            isMobile: mobile,
            reducedMotion: "reduce",
          });
        page.setDefaultTimeout(5000);
        page.on("pageerror", (e) => errors.push(e.message));
        page.on("requestfailed", (r) => errors.push(r.url()));
        const open = (id) => page.goto(local("board.html") + "?id=" + id),
          click = async (...actions) => {
            for (const a of actions)
              await page
                .locator(`[data-do="${a}"]:visible`)
                .first()
                [mobile ? "tap" : "click"]();
          };
        const has = async (text) =>
          assert((await page.locator("body").innerText()).includes(text), text);
        await page.goto(local("index.html"));
        const count = await page.evaluate(async () => {
          let count = 0;
          for (const [code, [title, ...states]] of Object.entries(boards))
            for (let n = 0; n < states.length; n++) {
              location.hash = [code, n, mode].join("/");
              display();
              const img = document.querySelector("img");
              await img.decode();
              if (
                img.naturalWidth !== (mode === "D" ? 1440 : 390) ||
                document.documentElement.scrollWidth > innerWidth
              )
                throw Error(code + ":" + n);
              count++;
            }
          return count;
        });
        console.log(width, "预览帧", count);
        await open("ALL");
        assert.deepEqual(
          await page
            .locator("main section")
            .evaluateAll((nodes) => nodes.map((x) => x.id)),
          ["A01", "A02", "A03", "B01", "B02", "B03", "B04", "C01"],
        );
        await page.keyboard.press("Tab");
        assert(
          await page.evaluate(() =>
            document.activeElement.matches(":focus-visible"),
          ),
        );
        await click("wood:1", "shelf", "measure", "carry", "bill");
        await has("¥114");
        assert.equal(await page.locator(".parts tbody tr").count(), 4);
        await click("saveList", "edit:0");
        assert.equal(
          await page.locator('[data-select="species"]').inputValue(),
          "1",
        );
        console.log(width, "带入 / 保存 / 重开");
        await open("A02");
        await click("space:1");
        assert.equal(await page.locator(".piece").count(), 2);
        await click("work:0", "ask");
        await page.keyboard.press("Escape");
        assert.equal(
          await page.evaluate(() => document.activeElement.dataset.do),
          "ask",
        );
        await click(
          "ask",
          "askLogin",
          "login",
          "send",
          "consult",
          "link",
          "log",
          "open:C02-Q",
        );
        await has("¥2,640");
        await click("saveQuote", "order", "reserve");
        await page.locator('.rowEnd [data-do="buy"]').waitFor();
        await has("仍缺 1 件");
        await click("buy", "purchased", "reserve");
        await has("本单材料已备齐");
        await click("open:C04", "next", "next", "next", "backStock");
        await has("最多可退 5 张");
        console.log(width, "咨询 / 报价 / 预留 / 开工 / 退库");
        await open("B02");
        await click("apply:1");
        assert.equal(
          await page.locator('[data-select="species"]').inputValue(),
          "1",
        );
        await open("B03");
        await click("try");
        await has("已贴合");
        await page.selectOption('[data-select="thickness"]', "1");
        await has("超出 2 mm");
        await click(
          "standard",
          "open:B01",
          "tool:0",
          "runTool",
          "returnTool",
          "open:B04",
        );
        await page.fill('[data-key="memo"]', "定位\n复核");
        await click("note");
        await has("手记已保存");
        await open("A03");
        for (const n of [710, 460]) {
          await page.fill("#numw", String(n));
          await page.keyboard.press("Tab");
          await has(
            n === 710 ? "宽度需在 320–700 mm 之间" : "460 × 320 × 480 mm",
          );
        }
        await click("bill");
        await has("356");
        const biz = (...names) => click(...names.map((n) => "biz:" + n));
        const input = (k) => page.locator(`[data-biz="${k}"]`);
        const fill = async (k, val) => {
          await input(k).fill(val);
          await input(k).blur();
        };
        const csv = async (key, content) => {
          const pending = page.waitForEvent("download");
          await biz(key);
          const file = await pending;
          const text = fs.readFileSync(await file.path(), "utf8");
          for (const v of content) assert(text.includes(v), v);
          if (key === "download") {
            const amounts = text.split('"账户","月初","月末"\r\n')[1];
            assert(amounts);
            const delta = amounts.split("\r\n").reduce((total, line) => {
              const [, start, end] = line.slice(1, -1).split('","');
              return total + Math.round(+end * 100) - Math.round(+start * 100);
            }, 0);
            const flow = text.match(/"月净现金流","(-?\d+\.\d{2})"/);
            assert.equal(delta, Math.round(+flow[1] * 100));
          }
          await file.delete();
        };
        await open("C03");
        await click("open:C05");
        await biz("editDefect", "applyDefect", "savePlan", "reservePlan");
        await has("共留 3 张");
        await biz("sheet2");
        await csv("sheetCSV", ["短围板 2", "319", "47"]);
        await biz("cutTab1");
        await fill("rem-1-0", "650");
        await has("余料重叠");
        await has("重叠区");
        await fill("rem-1-0", "800");
        assert(
          !(await page.locator(".cutLabel").innerText()).includes("重叠区"),
        );
        await biz("split");
        await has("合并");
        await has("2 张");
        await open("C04");
        await click("open:C06");
        await biz("startBatch", "issue");
        await fill("job-qty", "5");
        await has("最多可领 4 张");
        await fill("job-qty", "2");
        await biz("issue", "finish", "ready");
        await has("交付已拦截");
        for (let a = 1; a < 9; a++) await biz("finish");
        await input("job-step").selectOption({ label: "组装" });
        await biz("redo");
        await has("7 / 9");
        await biz("finish", "finish");
        for (let i = 0; i < 3; i++) await input("check-" + i).check();
        await biz("checked", "ready");
        await has("累计实领 5 张");
        await click("open:C04");
        await has("最多可退 5 张");
        await open("C07");
        await has("¥1,044.00");
        await fill("cost-credit", "13");
        await has("抵扣上限");
        await fill("cost-credit", "10");
        await biz("costSave");
        await has("¥1,596.00");
        await fill("cost-extra", "405");
        await biz("costSave");
        await click("open:C11");
        await has("¥1,039.00");
        await open("C05&f=1");
        await fill("defect-0", "421");
        await has("至少间隔 3 mm");
        await open("C06&f=1");
        await click("open:C04", "cancel", "cancelled");
        await has("释放预留");
        await has("最多可退 3 张");
        await open("C07&f=1");
        await fill("cost-price", "12.50");
        await biz("costSave");
        await has("¥1,044.00");
        console.log(width, "开料 CSV / 余料 / 分批领料 / 九步及返工 / 成本");
        await open("C08");
        await biz("postbuy");
        await has("本批已结清");
        await biz("toRefund", "changeFinance");
        await click("open:C08");
        await has("¥20.00");
        await open("C09");
        await biz("postpay");
        await input("payKind").selectOption({ label: "尾款" });
        await fill("payDay", "2026-11-30");
        await biz("postpay");
        await has("已结清");
        await input("payKind").selectOption({ label: "退款" });
        await biz("postpay");
        await has("¥108.00");
        await click("open:C10");
        await has("逾期 5 天");
        await has("还剩 4 天");
        await biz("mode2", "changeFinance");
        await click("open:C11");
        await has("¥53.00");
        await csv("download", ["2026-11", '"月净现金流","53.00"', "1044.00"]);
        await fill("month", "2026-12");
        await has("−¥60.00");
        await csv("download", [
          "2026-12",
          '"供应商退款","20.00"',
          '"月净现金流","-60.00"',
          "未核算",
        ]);
        await open("C10&f=5");
        await biz("changeFinance");
        await has("已冲销");
        await click("open:C11");
        await has("¥63.00");
        await fill("month", "2026-12");
        await has("−¥60.00");
        await open("C11&f=3");
        await biz("retry");
        await has("月净现金流一致");
        for (const [frame, action] of [
          ["C08&f=3", "postbuy"],
          ["C09&f=3", "postpay"],
          ["C09&f=6", "postpay"],
          ["C07&f=3", "costSave"],
        ]) {
          await open(frame);
          assert(await page.locator(`[data-do="biz:${action}"]`).isDisabled());
        }
        await open("C09&f=1");
        await fill("payDay", "2026-11-24");
        await has("退款超过当时实收");
        await open("C10&f=1");
        await biz("changeFinance");
        await click("open:C11");
        await has("备用现金");
        await has("¥53.00");
        console.log(width, "采购 / 收退款 / 对账 / 原日冲销 / 跨月 CSV");
        assert.deepEqual(errors, []);
        console.log(width, "双木对比 / 试装 / 入坊 / 手记 / 校验通过");
        await page.close();
      }),
    );
  } finally {
    await browser.close();
  }
})();
