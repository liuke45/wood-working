// 从设计源稿导出独立画板。使用 apps/web 已有的 Playwright，输出在同级目录。
const fs = require("fs"),
  path = require("path"),
  { pathToFileURL } = require("url");
const { chromium } = require("../../../apps/web/node_modules/playwright-core");
const url = pathToFileURL(path.join(__dirname, "board.html")).href;
const chosen = process.argv.slice(2);
(async () => {
  const browser = await chromium.launch({
    executablePath: [
      process.env.CHROME_PATH,
      "C:/Program Files/Google/Chrome/Application/chrome.exe",
      "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    ].find((f) => f && fs.existsSync(f)),
  });
  const errors = [];
  try {
    await Promise.all(
      ["D", "M"].map(async (mode) => {
        const mobile = mode === "M",
          width = mobile ? 390 : 1440,
          height = mobile ? 844 : 900;
        const dir = path.join(__dirname, "boards", mode);
        fs.mkdirSync(dir, { recursive: true });
        const page = await browser.newPage({
          viewport: { width, height },
          hasTouch: mobile,
          isMobile: mobile,
          reducedMotion: "reduce",
        });
        page.on("pageerror", (e) => errors.push([mode, page.url(), e.message]));
        page.on("requestfailed", (r) => errors.push(r.url()));
        await page.goto(url + "?id=A01");
        const frames = await page.evaluate(() =>
          Object.entries(window.framesList()),
        );
        for (const [id, [, ...states]] of frames) {
          if (chosen.length && !chosen.includes(id)) continue;
          for (const [f, label] of states.entries()) {
            const file = path.join(dir, `${mode}-${id}-${label}`);
            await page.goto(`${url}?id=${id}&f=${f}`);
            const metrics = await page.evaluate(async () => {
              await document.fonts.ready;
              await Promise.all(textures.map((img) => img.decode()));
              paint();
              const tooSmall = [
                ...document.querySelectorAll("button,select,input"),
              ]
                .filter(
                  (el) =>
                    el.offsetWidth &&
                    (el.offsetWidth < 44 || el.offsetHeight < 44),
                )
                .map((el) => el.innerText || el.dataset.do || el.type);
              return [
                document.documentElement.scrollWidth,
                document.documentElement.scrollHeight,
                tooSmall,
              ];
            });
            if (metrics[0] > width || metrics[2].length)
              errors.push([mode, id, label, metrics]);
            if (
              !f &&
              [
                "A01",
                "A03",
                "C03",
                "C05",
                "C06",
                "C07",
                "C08",
                "C09",
                "C10",
                "C11",
              ].includes(id)
            )
              await page.screenshot({ path: file + "-首屏.png" });
            await page.screenshot({
              path: file + ".png",
              fullPage: id !== "A05",
            });
          }
          console.log(mode, id, states.length);
        }
        await page.close();
      }),
    );
  } finally {
    await browser.close();
  }
  console.log(JSON.stringify(errors));
  if (errors.length) process.exitCode = 1;
})();
