// 임의 경로 스크린샷 (개발 서버 http://localhost:3000 기준)
//   node scripts/shots.mjs /aladdin
// 환경변수
//   VW, VH   화면 크기 (기본 1906×925 = 사용자 모니터)
//   WAIT     로드 후 추가 대기 ms (기본 6000. `/?at=collection` 은 14000 권장)
//   MX, MY   마우스 위치 (호버)
//   CLICK=1  그 위치 클릭
//   WHEEL    n = 마우스 휠을 아래로 n칸 (여정 진행 확인)
//   THEN     "x,y" = 클릭 뒤 마우스를 이 위치로 옮김 (패럴랙스 없이 비교할 때 화면 가운데로)
//   AFTER    "0,1500" = 마우스 이동/클릭 뒤 찍을 시점들(ms). 여러 장 → OUT_<ms>.png
//   OUT      파일 이름 (기본 경로에서 만듦) → tools/_inspect/shot_<OUT>.png
//   BASE     서버 주소 (기본 http://localhost:3000)
//   SWEEP    "x1,y1,x2,y2,ms,n" = 마우스를 (x1,y1)→(x2,y2) 로 ms 동안 천천히 옮기며 n 장 찍기 (움직이는 중에만 생기는 문제 확인용)
//            → shot_<OUT>_sweep<i>.png
// 주의: screenshot({clip}) 은 화면 크기를 잠깐 바꿔 R3F 호버가 풀린다 → 전체 화면만 찍는다.
import { existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";

const WEB = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT_DIR = join(WEB, "..", "tools", "_inspect");
mkdirSync(OUT_DIR, { recursive: true });

const path = process.argv[2] ?? "/";
const env = process.env;
const VW = Number(env.VW ?? 1906), VH = Number(env.VH ?? 925);
const WAIT = Number(env.WAIT ?? 6000);
const BASE = env.BASE ?? "http://localhost:3000";
const name = env.OUT ?? (path.replace(/[^a-z0-9]+/gi, "_").replace(/^_|_$/g, "") || "root");
const after = (env.AFTER ?? "0").split(",").map(Number);

const CHROME = [
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
].find((p) => existsSync(p));
if (!CHROME) { console.error("Chrome/Edge 를 찾을 수 없습니다"); process.exit(1); }

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--hide-scrollbars", "--autoplay-policy=no-user-gesture-required"],
  defaultViewport: { width: VW, height: VH },
});
try {
  const page = await browser.newPage();
  page.on("pageerror", (e) => console.error("[pageerror]", e.message));
  page.on("console", (m) => { if (m.type() === "error") console.error("[console]", m.text()); });
  await page.goto(BASE + path, { waitUntil: "networkidle2", timeout: 120000 });
  // 프리로더가 사라질 때까지
  await page.waitForFunction(() => !document.querySelector("[data-preloader]"), { timeout: 120000 }).catch(() => {});
  await new Promise((r) => setTimeout(r, WAIT));

  if (env.SWEEP) {
    const [x1, y1, x2, y2, ms, n] = env.SWEEP.split(",").map(Number);
    const shots = Math.max(1, n || 6);
    await page.mouse.move(x1, y1);
    const t0 = Date.now();
    let next = 0;
    while (next < shots) {
      const k = Math.min(1, (Date.now() - t0) / ms);
      await page.mouse.move(x1 + (x2 - x1) * k, y1 + (y2 - y1) * k);
      if (k >= next / Math.max(1, shots - 1) * 0.999) {
        const file = join(OUT_DIR, `shot_${name}_sweep${next}.png`);
        await page.screenshot({ path: file });
        console.log(file);
        next++;
      }
      await new Promise((r) => setTimeout(r, 16));
    }
  } else {

  const hasMouse = env.MX != null && env.MY != null;
  if (hasMouse) {
    await page.mouse.move(Number(env.MX), Number(env.MY), { steps: 8 });
    if (env.CLICK === "1") await page.mouse.click(Number(env.MX), Number(env.MY));
  }
  // WHEEL=n = 마우스 휠을 아래로 n칸 굴림 (배포 사이트처럼 개발용 상태값이 없을 때 여정 확인)
  if (env.WHEEL) {
    await page.mouse.move(VW / 2, VH * 0.3);
    for (let i = 0; i < Number(env.WHEEL); i++) {
      await page.mouse.wheel({ deltaY: 120 });
      await new Promise((r) => setTimeout(r, 90));
    }
  }
  // THEN="x,y" = 클릭 뒤 마우스를 옮김 (예: 화면 가운데로 옮겨 패럴랙스 없이 비교)
  if (env.THEN) {
    const [tx, ty] = env.THEN.split(",").map(Number);
    await page.mouse.move(tx, ty, { steps: 8 });
  }
  let t0 = Date.now();
  for (const ms of after) {
    const wait = ms - (Date.now() - t0);
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    const file = join(OUT_DIR, `shot_${name}${after.length > 1 ? `_${ms}` : ""}.png`);
    await page.screenshot({ path: file });
    console.log(file);
  }
  }
} finally {
  await browser.close();
}
