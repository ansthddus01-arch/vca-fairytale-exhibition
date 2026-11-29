// 여정(/) 실제 사용처럼 검사: 마우스 휠로 성 → 게이트 → 컬렉션 끝까지, 위로 되감기, 다시 내려가 패널 클릭 → 동화, 뒤로 가기
//   node scripts/check-journey.mjs            (기본 1906×925, 개발 서버 http://localhost:3000)
// 환경변수 VW/VH, BASE, PANEL="x,y" (클릭할 패널 화면 좌표 — 기본 Jewelry 패널 → /mermaid)
// window.scrollTo 같은 강제 이동은 쓰지 않는다 (Lenis 휠 고장을 놓쳤던 적이 있음 — CLAUDE.md 작업 원칙 4)
// 결과: 단계 변화 로그 + tools/_inspect/journey_<단계>.png
import { existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";

const WEB = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(WEB, "..", "tools", "_inspect");
mkdirSync(OUT, { recursive: true });
const VW = Number(process.env.VW ?? 1906), VH = Number(process.env.VH ?? 925);
const BASE = process.env.BASE ?? "http://localhost:3000";
const [PX, PY] = (process.env.PANEL ?? "1457,440").split(",").map(Number);
const CHROME = ["C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"].find((p) => existsSync(p));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const fails = [];
const ok = (cond, msg) => { console.log(`${cond ? "  ✓" : "  ✗"} ${msg}`); if (!cond) fails.push(msg); };

const browser = await puppeteer.launch({
  executablePath: CHROME, headless: true,
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--hide-scrollbars"],
  defaultViewport: { width: VW, height: VH },
});
try {
  const page = await browser.newPage();
  page.on("pageerror", (e) => fails.push(`pageerror: ${e.message}`));
  await page.goto(BASE + "/", { waitUntil: "networkidle2", timeout: 120000 });
  await page.waitForFunction(() => !document.querySelector("[data-preloader]"), { timeout: 120000 }).catch(() => {});
  await sleep(2500);
  const state = () => page.evaluate(() => {
    const j = window.__journey;
    return j ? { stage: j.stage, castle: +j.castle.toFixed(2), gateIn: +j.gateIn.toFixed(2), pass: +j.pass.toFixed(2), coll: +j.coll.toFixed(2) } : null;
  });
  await page.mouse.move(VW / 2, VH * 0.3);

  // 1) 휠로 끝까지
  console.log("== 휠 아래로");
  const seen = new Set();
  let s = await state();
  ok(s?.stage === "intro", `시작 단계 intro (${s?.stage})`);
  for (let i = 0; i < 160 && !(s.stage === "collection" && s.coll >= 0.99); i++) {
    await page.mouse.wheel({ deltaY: 120 });
    await sleep(90);
    s = await state();
    if (!seen.has(s.stage)) {
      seen.add(s.stage);
      console.log(`  → ${s.stage}`, JSON.stringify(s));
      await sleep(600);
      await page.screenshot({ path: join(OUT, `journey_${s.stage}.png`) });
    }
  }
  await sleep(2500);
  s = await state();
  ok(["entering", "opened", "passing", "collection"].every((k) => seen.has(k)), `단계를 모두 거침 (${[...seen].join(" → ")})`);
  ok(s.stage === "collection" && s.coll >= 0.99, `컬렉션 도착 (coll ${s.coll})`);

  // 2) 위로 되감기
  console.log("== 휠 위로 (되감기)");
  for (let i = 0; i < 200 && !(s.stage === "intro" && s.castle <= 0.01); i++) {
    await page.mouse.wheel({ deltaY: -120 });
    await sleep(90);
    s = await state();
  }
  await sleep(2500);
  s = await state();
  ok(s.stage === "intro" && s.castle <= 0.01, `처음(성)으로 되감김 (${JSON.stringify(s)})`);

  // 3) 다시 내려가 패널 클릭
  console.log("== 다시 내려가 패널 클릭");
  for (let i = 0; i < 200 && !(s.stage === "collection" && s.coll >= 0.99); i++) {
    await page.mouse.wheel({ deltaY: 160 });
    await sleep(80);
    s = await state();
  }
  await sleep(3000);
  await page.mouse.move(PX, PY, { steps: 6 });
  await sleep(800);
  await page.screenshot({ path: join(OUT, "journey_panel_hover.png") });
  await page.mouse.click(PX, PY);
  await page.waitForFunction(() => location.pathname !== "/", { timeout: 20000 }).catch(() => {});
  const path = await page.evaluate(() => location.pathname);
  ok(path !== "/", `패널 클릭 → 동화 페이지 (${path})`);
  await sleep(4000);
  await page.screenshot({ path: join(OUT, "journey_tale.png") });

  // 4) 뒤로 가기 → 컬렉션 복원
  console.log("== 뒤로 가기");
  await page.goBack();
  await sleep(4000);
  s = await state();
  ok(s?.stage === "collection", `뒤로 가면 컬렉션으로 복원 (${s?.stage})`);
  await page.screenshot({ path: join(OUT, "journey_back.png") });
} finally {
  await browser.close();
}
console.log(fails.length ? `\n실패 ${fails.length}건:\n - ${fails.join("\n - ")}` : "\n모두 통과");
process.exit(fails.length ? 1 : 0);
