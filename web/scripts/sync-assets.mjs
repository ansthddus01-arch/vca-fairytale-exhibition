// assets/ (추출 결과 원본) → web/public 로 복사. predev / prebuild 에서 자동 실행.
//   assets/layout/*.json → public/layout/
//   assets/<그 외>/**     → public/assets/<그 외>/**
// 크기·수정 시각이 같은 파일은 건너뛴다. public 쪽에만 있는 파일은 지운다 (public 은 직접 수정 금지).
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const WEB = join(dirname(fileURLToPath(import.meta.url)), "..");
const SRC = join(WEB, "..", "assets");
const PUBLIC = join(WEB, "public");

if (!existsSync(SRC)) {
  console.error(`[sync-assets] 원본 폴더가 없습니다: ${SRC}`);
  process.exit(1);
}

function* walk(dir) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) yield* walk(p);
    else yield p;
  }
}

const same = (a, b) => {
  if (!existsSync(b)) return false;
  const sa = statSync(a), sb = statSync(b);
  return sa.size === sb.size && Math.abs(sa.mtimeMs - sb.mtimeMs) < 2000;
};

let copied = 0, skipped = 0, removed = 0;

function syncDir(from, to) {
  const keep = new Set();
  for (const file of walk(from)) {
    const dst = join(to, relative(from, file));
    keep.add(dst);
    if (same(file, dst)) { skipped++; continue; }
    mkdirSync(dirname(dst), { recursive: true });
    cpSync(file, dst, { preserveTimestamps: true });
    copied++;
  }
  if (existsSync(to)) {
    for (const file of walk(to)) {
      if (!keep.has(file)) { rmSync(file); removed++; }
    }
  }
}

// layout
syncDir(join(SRC, "layout"), join(PUBLIC, "layout"));

// 나머지 (layout 제외한 각 폴더)
const assetsOut = join(PUBLIC, "assets");
const dirs = readdirSync(SRC, { withFileTypes: true }).filter((e) => e.isDirectory() && e.name !== "layout");
for (const d of dirs) syncDir(join(SRC, d.name), join(assetsOut, d.name));
// assets 에서 사라진 폴더 정리
if (existsSync(assetsOut)) {
  const names = new Set(dirs.map((d) => d.name));
  for (const e of readdirSync(assetsOut, { withFileTypes: true })) {
    if (!names.has(e.name)) { rmSync(join(assetsOut, e.name), { recursive: true, force: true }); removed++; }
  }
}

console.log(`[sync-assets] 복사 ${copied} · 그대로 ${skipped} · 삭제 ${removed}`);
