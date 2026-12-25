import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
export async function flows(page, frame, width) {
  const el = (id) => frame.locator("#" + id);
  const run = async (name, fn) => {
    console.log(width, name);
    try {
      await fn();
    } catch (e) {
      throw Error(name + " : " + e.message, { cause: e });
    }
  };
  const click = async (locator) =>
    width === 390 ? locator.tap() : locator.click();
  const navigate = async (id) => {
    await click(page.locator('nav a[href="#' + id + '"]'));
    await el(id).waitFor();
    await page.waitForFunction((key) => {
      const rect = document.getElementById(key).getBoundingClientRect();
      return rect.top < innerHeight && rect.bottom > 0;
    }, id);
  };
  await run("家具筛选与定制", async () => {
    await click(page.locator('nav a[href="#works"]'));
    await click(page.getByRole("button", { name: "全部", exact: true }));
    assert.equal(await page.locator(".tile").count(), 6);
    await click(page.locator(".tile").filter({ hasText: "长岸茶几" }));
    await navigate("design");
    assert.equal(
      await el("product").locator("span").first().innerText(),
      "长岸茶几",
    );
    if (width === 1440) {
      await click(el("explode"));
      assert.equal(await el("explode").innerText(), "重新组装");
      await click(el("explode"));
    }
    await click(el("hot"));
    await el("jointName").waitFor();
    await click(el("back"));
    await el("paramw").fill("810");
    await click(el("species"));
    await click(page.getByRole("option", { name: "黑胡桃木" }));
    await click(el("goal"));
    await click(page.getByRole("option", { name: "搬家时拆装" }));
    await click(el("accept"));
    assert.equal(
      await el("joint").locator("span").first().innerText(),
      "拆装角码",
    );
    assert(await frame.locator("#hardware details").evaluate((n) => n.open));
    await click(el("back"));
    assert.match(await el("dims").innerText(), /810/);
  });
  await run("导出实际清单与咨询弹窗", async () => {
    await click(frame.locator("#show-bill"));
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      click(el("export")),
    ]);
    const csv = await readFile(await download.path(), "utf8");
    assert(csv.includes("16801"), csv);
    for (const token of ["长岸茶几", "黑胡桃木", "810", "拆装角码", "桌面"])
      assert(csv.includes(token), token);
    await click(el("ask"));
    await el("inquiry").waitFor();
    assert.match(await el("brief").innerText(), /810/);
    await page.keyboard.press("Escape");
    await el("inquiry").waitFor({ state: "hidden" });
    await page.waitForFunction(() => document.activeElement?.id === "ask");
    await click(el("save"));
  });
  await run("手记及方案刷新后恢复", async () => {
    await navigate("notes");
    await el("memo").fill("试装记录：白橡木 12 mm");
    await click(el("record"));
    await page.reload();
    await el("product").waitFor();
    await navigate("desk");
    assert.match(await el("entries").innerText(), /白橡木 12 mm/);
    await click(frame.locator("#saved button").first());
    assert.equal(await el("paramw").inputValue(), "810");
    assert.equal(
      await el("joint").locator("span").first().innerText(),
      "拆装角码",
    );
    assert.equal(
      await el("species").locator("span").first().innerText(),
      "黑胡桃木",
    );
  });
  await run("木材图鉴应用到设计器", async () => {
    await navigate("woods");
    await click(el("sample0"));
    await click(page.getByRole("option", { name: "北美樱桃木" }));
    await click(page.getByRole("button", { name: "应用北美樱桃木" }));
    assert.equal(
      await el("species").locator("span").first().innerText(),
      "北美樱桃木",
    );
  });
  await run("工具归位及结构试装", async () => {
    await navigate("studio");
    const initial = await frame
      .locator("#studio article p[aria-live]")
      .innerText();
    await click(frame.locator('button[data-tool="plane"]'));
    assert.notEqual(
      await frame.locator("#studio article p[aria-live]").innerText(),
      initial,
    );
    await click(el("reset"));
    assert.equal(
      await frame.locator("#studio article p[aria-live]").innerText(),
      initial,
    );
    await navigate("joints");
    await click(frame.locator("#jointTypes button").first());
    if (width === 1440) {
      await el("thick").fill("14");
      await click(el("together"));
      assert.match(await el("fitRead").innerText(), /受阻/);
      await click(el("restoreFit"));
    }
    await click(el("together"));
    assert.equal(await el("assembly").inputValue(), "100");
    await click(el("apart"));
    assert.equal(await el("assembly").inputValue(), "0");
  });
  await run("云端账户界面保留本地方案", async () => {
    await navigate("desk");
    assert(await el("account").isVisible());
    assert.equal(
      await page.getByRole("heading", { name: "云端账户" }).count(),
      1,
    );
    assert(await page.getByLabel("邮箱").isVisible());
    assert(await page.getByLabel("密码").isVisible());
    assert.match(await el("saved").innerText(), /窗边几|长岸茶几/);
    assert.match(await el("account").innerText(), /不会自动上传/);
    await page.getByLabel("邮箱").fill("maker@example.com");
    await page.getByLabel("密码").fill("woodwork-safe-123");
    await click(page.getByRole("button", { name: "登录", exact: true }));
    await page.getByText("已登录：maker@example.com").waitFor();
    await page.getByText("甲的手记", { exact: false }).first().waitFor();
    assert(
      !(
        await page.evaluate(() => localStorage.getItem("muxu-review-v1"))
      ).includes("甲的手记"),
    );
    assert(await el("business-desk").isVisible());
    await page.getByLabel("姓名").fill("林先生");
    await page.getByLabel("联系方式").fill("lin@example.com");
    await click(page.getByRole("button", { name: "保存客户" }));
    await page.getByText("林先生").waitFor();
    await navigate("design");
    if (!(await el("ask").isVisible()))
      await click(frame.locator("#show-bill"));
    await click(el("ask"));
    await el("inquiry").locator("textarea").fill("窗边定制");
    await click(page.getByText("提交到云端工作台", { exact: true }));
    await page.getByText("咨询已保存到云端工作台").waitFor();
    await page.keyboard.press("Escape");
    await navigate("desk");
    const desk = el("business-desk");
    await desk.getByText("窗边定制").waitFor();
    await desk.getByLabel("关联客户").selectOption({ label: "林先生" });
    await desk
      .locator('select:has(option[value="review-customer"]:checked)')
      .waitFor();
    await click(desk.getByText("沟通记录", { exact: true }));
    await desk.getByLabel("新增沟通记录").fill("尺寸已核对");
    await click(desk.getByText("添加记录"));
    await desk.locator("p").filter({ hasText: "尺寸已核对" }).waitFor();
    await click(desk.getByText("内部报价草稿", { exact: true }));
    const material = desk.getByLabel("材料费");
    await material.fill("101");
    await click(desk.getByText("保存报价草稿"));
    await desk.getByText("已保存报价：¥112").waitFor();
    await click(desk.getByText("创建订单"));
    await desk.getByText("报价已锁定", { exact: false }).waitFor();
    assert(await material.isDisabled());
    assert(await desk.getByText("保存报价草稿").isDisabled());
    const jump = desk.locator(".desk-switch");
    if (width < 901) {
      await click(el("jump"));
      await click(page.getByRole("option", { name: "客户资料" }));
    } else {
      await click(jump.getByRole("button", { name: "客户资料" }));
    }
    await desk.locator(".business-customers").waitFor();
    await jump.scrollIntoViewIfNeeded();
    await page.screenshot({
      path: "test-results/review/v2-desk-" + width + ".png",
    });
    const outlays = desk.locator(".outlays");
    await click(outlays.locator("summary").first());
    await outlays.getByLabel("待付批次").selectOption("1");
    await outlays.getByLabel(/支出金额/).fill("50");
    await click(outlays.getByRole("button", { name: "登记支出" }));
    await outlays.getByText(/采购未付 ¥75/).waitFor({ timeout: 5000 });
    assert(await outlays.evaluate((e) => e.scrollWidth <= e.clientWidth + 1));
    await outlays.screenshot({
      path: "test-results/review/outlays-" + width + ".png",
    });
    await click(outlays.locator("summary").first());
    const monthly = desk
      .locator("details")
      .filter({ has: page.locator("summary").filter({ hasText: "经营月报" }) })
      .last();
    await click(monthly.locator("summary").first());
    await click(monthly.getByRole("button", { name: "查看月报" }));
    await monthly.getByText(/待核算 1 单/).waitFor({ timeout: 4000 });
    assert(await monthly.evaluate((e) => e.scrollWidth <= e.clientWidth + 1));
    await monthly.screenshot({
      path: "test-results/review/monthly-" + width + ".png",
    });
    await click(monthly.locator("summary").first());
    const stock = desk.locator("section.inventory");
    await click(stock.getByText("新增材料并入库"));
    await stock.getByLabel("名称与规格").fill("白蜡木 18 mm");
    await stock.getByLabel("单位").fill("张");
    await stock.getByLabel("首次入库").fill("10");
    await stock.getByLabel("补货提醒线").fill("3");
    await click(stock.getByText("登记入库"));
    await stock.getByLabel("库存操作").selectOption("reserve");
    await stock.getByLabel("关联订单").selectOption({ index: 1 });
    await stock.getByLabel("数量（张）").fill("7");
    await click(stock.getByText("登记变动"));
    await stock.getByText("建议补货", { exact: false }).waitFor();
    await stock.getByText("在库 10 · 预留 7 · 可用 3 张").waitFor();
    await stock.screenshot({ path: `test-results/review/stock-${width}.png` });
    const plan = stock.locator(".stock-plan");
    await click(plan.locator("summary").first());
    const leg = plan.locator(".stock-need").filter({ hasText: "腿 ·" });
    await leg.getByText("缺 4 件").waitFor();
    const name = (await leg.locator("b").innerText()).split(" · ")[1];
    await stock.getByLabel("名称与规格").fill(name.replaceAll("×", "x"));
    await stock.getByLabel("单位").fill("件");
    await stock.getByLabel("首次入库").fill("3");
    await click(stock.getByText("登记入库"));
    const reserve = leg.getByRole("button", { name: "预留 3 件" });
    await reserve.waitFor();
    await reserve.focus();
    assert(
      await reserve.evaluate(
        (e) => document.activeElement === e && e.offsetHeight >= 44,
      ),
    );
    await click(reserve);
    await leg.getByText(/本单已留 3/).waitFor();
    await leg.getByText(/可用 0/).waitFor();
    await leg.getByText("缺 1 件").waitFor();
    assert.equal(await leg.locator("button").count(), 0);
    assert(await plan.evaluate((e) => e.scrollWidth <= e.clientWidth + 1));
    await plan.screenshot({
      path: "test-results/review/plan-" + width + ".png",
    });
    await click(plan.locator("summary").first());
    for (const length of [1200, 500]) {
      await stock
        .getByLabel("名称与规格")
        .fill(name.split(" ")[0] + " " + length + "×900×24 mm");
      await stock.getByLabel("单位").fill("张");
      await stock.getByLabel("首次入库").fill("1");
      await click(stock.getByText("登记入库"));
      await stock
        .locator("article b")
        .filter({ hasText: length + "×900×24 mm" })
        .waitFor();
    }
    await click(plan.locator("summary").first());
    const compare = plan.locator(".board-options");
    await click(compare.locator("summary").first());
    assert.equal(await compare.getByText("查看排料").count(), 2);
    await click(compare.getByText("查看排料").first());
    await compare.locator(".cuts svg").first().waitFor();
    const mixed = compare.locator(".mixed");
    await click(mixed.locator("summary"));
    await mixed.locator("svg").first().waitFor();
    assert(await mixed.getByText("导出混排 CSV").isVisible());
    await mixed.screenshot({
      path: "test-results/review/mixed-" + width + ".png",
    });
    assert(await compare.evaluate((e) => e.scrollWidth <= e.clientWidth + 1));
    await compare.screenshot({
      path: "test-results/review/boards-" + width + ".png",
    });
    await click(plan.locator("summary").first());
    const cut = desk.locator(".business-orders .cuts");
    await click(cut.locator("summary"));
    await cut.getByLabel("板长 mm").fill("50");
    await click(cut.getByText("计算排料"));
    await cut.getByText(/超出板幅/).waitFor();
    await cut.getByLabel("板长 mm").fill("1200");
    await click(cut.getByText("计算排料"));
    await cut.locator("svg").first().waitFor();
    const exportCut = cut.getByRole("button").last();
    const [cutFile] = await Promise.all([
      page.waitForEvent("download"),
      click(exportCut),
    ]);
    assert.match(await readFile(await cutFile.path(), "utf8"), /1200/);
    const overflow = await cut.evaluate((e) => {
      const r = e.getBoundingClientRect();
      return e.scrollWidth <= e.clientWidth + 1
        ? []
        : [
            e.clientWidth,
            e.scrollWidth,
            ...Array.from(e.querySelectorAll("*"))
              .filter((n) => n.getBoundingClientRect().right > r.right + 1)
              .map((n) => [n.tagName, n.getBoundingClientRect().width]),
          ];
    });
    assert.deepEqual(overflow, []);
    await cut.screenshot({ path: "test-results/review/cut-" + width + ".png" });
    await click(cut.locator("summary"));
    await desk.locator("#order-choice").waitFor();
    assert(await desk.locator("#order-choice").innerText());
    const phase = desk.getByLabel("更新阶段");
    assert(await phase.locator('[value="ready"]').isDisabled());
    for (const [value, text] of [
      ["in_production", "制作中"],
      ["ready", "待交付"],
      ["completed", "已完成"],
    ]) {
      await phase.selectOption(
        value === "in_production" ? "batch_start" : value,
      );
      if (value === "in_production") {
        const board = stock.locator("article").first();
        for (const [left, count] of [
          [7, 3],
          [4, 4],
        ]) {
          const input = board.getByLabel(new RegExp("可领 " + left + " 张"));
          await input.fill(String(left + 1));
          assert(await input.evaluate((n) => n.validity.rangeOverflow));
          await input.fill(String(count));
          await click(board.getByRole("button", { name: "登记领料" }));
          await board
            .getByText(
              "在库 " +
                (3 + left - count) +
                " · 预留 " +
                (left - count) +
                " · 可用 3 张",
            )
            .waitFor();
          if (left === 7) {
            await board.screenshot({
              path: "test-results/review/batch-" + width + ".png",
            });
            assert(
              await board.evaluate((e) => e.scrollWidth <= e.clientWidth + 1),
            );
          }
        }
      }
      await desk
        .locator(".business-orders article > ol > li")
        .filter({ hasText: text })
        .waitFor();
    }
    await stock.getByText("在库 3 · 预留 0 · 可用 3 张").waitFor();
    const returned = stock.getByLabel(/可退 7 张/);
    await returned.fill("8");
    assert(await returned.evaluate((n) => n.validity.rangeOverflow));
    await returned.fill("2");
    await click(
      stock
        .locator("article")
        .first()
        .getByRole("button", { name: "余料退库" }),
    );
    await stock.getByText("在库 5 · 预留 0 · 可用 5 张").waitFor();
    await stock.getByLabel(/可退 5 张/).waitFor();
    assert(await stock.evaluate((e) => e.scrollWidth <= e.clientWidth + 1));
    await stock.screenshot({
      path: "test-results/review/returns-" + width + ".png",
    });
    assert(await phase.isDisabled());
    assert.equal(
      await desk.locator(".business-orders article > ol > li").count(),
      4,
    );
    assert.equal(await desk.getByLabel("咨询状态").inputValue(), "completed");
    assert(await desk.evaluate((e) => e.scrollWidth <= e.clientWidth + 1));
    await desk.screenshot({
      path: `test-results/review/orders-${page.viewportSize().width}.png`,
    });
    await click(el("save"));
    await page.getByText("方案已保存到云端").waitFor();
    assert.match(
      await page.locator("#cloud-saved").innerText(),
      /窗边几|长岸茶几/,
    );
    await page.reload();
    await page.getByText("已登录：maker@example.com").waitFor();
    await page.getByRole("button", { name: "退出云端账户" }).click();
    assert(await page.getByLabel("邮箱").isVisible());
    assert.match(await el("saved").innerText(), /长岸茶几/);
    await page.getByLabel("邮箱").fill("second@example.com");
    await page.getByLabel("密码").fill("woodwork-safe-123");
    await click(page.getByRole("button", { name: "登录", exact: true }));
    await page.getByText("乙的手记", { exact: false }).first().waitFor();
    assert.equal(await page.getByText("甲的手记", { exact: false }).count(), 0);
    await page.getByRole("button", { name: "退出云端账户" }).click();
    assert.equal(await page.getByText("乙的手记", { exact: false }).count(), 0);
  });
}
