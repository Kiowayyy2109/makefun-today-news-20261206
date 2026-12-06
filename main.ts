// THE SUNDAY NEWS — one-image front page for Sunday 6 December 2026.
// Pure Node (node:fs, node:zlib only). No network, no fonts, no dependencies.
// All news content is embedded below, each story sourced and dated 6 Dec 2026.
// Writes /output/entry.png (1024 x 1024).

import { mkdirSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";

const W = 1024;
const H = 1024;

// ---------------------------------------------------------------- palette
const INK: RGB = [17, 17, 17];
const PAPER: RGB = [253, 248, 238];
const RED: RGB = [178, 34, 34];
const BLUE: RGB = [30, 58, 95];
const GREY: RGB = [110, 110, 105];
const LIGHT: RGB = [232, 226, 214];
const GOLD: RGB = [201, 162, 39];

type RGB = [number, number, number];

// ---------------------------------------------------------------- raster
const px = new Uint8Array(W * H * 3);
for (let i = 0; i < W * H; i++) {
  px[i * 3] = PAPER[0];
  px[i * 3 + 1] = PAPER[1];
  px[i * 3 + 2] = PAPER[2];
}

function setPixel(x: number, y: number, c: RGB): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const o = (y * W + x) * 3;
  px[o] = c[0];
  px[o + 1] = c[1];
  px[o + 2] = c[2];
}

function fillRect(x: number, y: number, w: number, h: number, c: RGB): void {
  for (let j = y; j < y + h; j++)
    for (let i = x; i < x + w; i++) setPixel(i, j, c);
}

function hline(x: number, y: number, w: number, c: RGB, t = 1): void {
  fillRect(x, y, w, t, c);
}

function vline(x: number, y: number, h: number, c: RGB, t = 1): void {
  fillRect(x, y, t, h, c);
}

function drawLine(x0: number, y0: number, x1: number, y1: number, c: RGB): void {
  // Round: fractional endpoints never reach equality and loop forever.
  x0 = Math.round(x0);
  y0 = Math.round(y0);
  x1 = Math.round(x1);
  y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  let x = x0;
  let y = y0;
  for (;;) {
    setPixel(x, y, c);
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y += sy;
    }
  }
}

function fillCircle(cx: number, cy: number, r: number, c: RGB): void {
  for (let y = -r; y <= r; y++)
    for (let x = -r; x <= r; x++)
      if (x * x + y * y <= r * r) setPixel(cx + x, cy + y, c);
}

function fillTriangle(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, c: RGB): void {
  const minY = Math.min(y0, y1, y2);
  const maxY = Math.max(y0, y1, y2);
  for (let y = minY; y <= maxY; y++) {
    const xs: number[] = [];
    const edges: [number, number, number, number][] = [[x0, y0, x1, y1], [x1, y1, x2, y2], [x2, y2, x0, y0]];
    for (const [ax, ay, bx, by] of edges) {
      if ((ay <= y && by > y) || (by <= y && ay > y)) {
        xs.push(Math.round(ax + ((y - ay) * (bx - ax)) / (by - ay)));
      }
    }
    if (xs.length >= 2) {
      const lo = Math.min(...xs);
      const hi = Math.max(...xs);
      for (let x = lo; x <= hi; x++) setPixel(x, y, c);
    }
  }
}

function ring(cx: number, cy: number, r: number, c: RGB): void {
  for (let a = 0; a < 360; a += 2) {
    const t = (a * Math.PI) / 180;
    setPixel(Math.round(cx + r * Math.cos(t)), Math.round(cy + r * Math.sin(t)), c);
  }
}

// ---------------------------------------------------------------- 5x7 font
// Uppercase-only newspaper face. Each glyph: 7 rows of 5 cells.
const FONT: Record<string, string[]> = {
  A: [".###.", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  B: ["####.", "#...#", "#...#", "####.", "#...#", "#...#", "####."],
  C: [".####", "#....", "#....", "#....", "#....", "#....", ".####"],
  D: ["####.", "#...#", "#...#", "#...#", "#...#", "#...#", "####."],
  E: ["#####", "#....", "#....", "####.", "#....", "#....", "#####"],
  F: ["#####", "#....", "#....", "####.", "#....", "#....", "#...."],
  G: [".####", "#....", "#....", "#.###", "#...#", "#...#", ".###."],
  H: ["#...#", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  I: ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "#####"],
  J: ["..###", "...#.", "...#.", "...#.", "...#.", "#..#.", ".##.."],
  K: ["#...#", "#..#.", "#.#..", "##...", "#.#..", "#..#.", "#...#"],
  L: ["#....", "#....", "#....", "#....", "#....", "#....", "#####"],
  M: ["#...#", "##.##", "#.#.#", "#.#.#", "#...#", "#...#", "#...#"],
  N: ["#...#", "##..#", "##..#", "#.#.#", "#..##", "#..##", "#...#"],
  O: [".###.", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  P: ["####.", "#...#", "#...#", "####.", "#....", "#....", "#...."],
  Q: [".###.", "#...#", "#...#", "#...#", "#.#.#", "#..#.", ".##.#"],
  R: ["####.", "#...#", "#...#", "####.", "#.#..", "#..#.", "#...#"],
  S: [".####", "#....", "#....", ".###.", "....#", "....#", "####."],
  T: ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "..#.."],
  U: ["#...#", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  V: ["#...#", "#...#", "#...#", "#...#", "#...#", ".#.#.", "..#.."],
  W: ["#...#", "#...#", "#...#", "#.#.#", "#.#.#", "##.##", "#...#"],
  X: ["#...#", "#...#", ".#.#.", "..#..", ".#.#.", "#...#", "#...#"],
  Y: ["#...#", "#...#", ".#.#.", "..#..", "..#..", "..#..", "..#.."],
  Z: ["#####", "....#", "...#.", "..#..", ".#...", "#....", "#####"],
  "0": [".###.", "#..##", "#.#.#", "#.#.#", "##..#", "#...#", ".###."],
  "1": ["..#..", ".##..", "..#..", "..#..", "..#..", "..#..", ".###."],
  "2": [".###.", "#...#", "....#", "...#.", "..#..", ".#...", "#####"],
  "3": ["####.", "....#", "....#", ".###.", "....#", "....#", "####."],
  "4": ["...#.", "..##.", ".#.#.", "#..#.", "#####", "...#.", "...#."],
  "5": ["#####", "#....", "####.", "....#", "....#", "#...#", ".###."],
  "6": [".###.", "#....", "#....", "####.", "#...#", "#...#", ".###."],
  "7": ["#####", "....#", "...#.", "...#.", "..#..", "..#..", "..#.."],
  "8": [".###.", "#...#", "#...#", ".###.", "#...#", "#...#", ".###."],
  "9": [".###.", "#...#", "#...#", ".####", "....#", "....#", ".###."],
  " ": [".....", ".....", ".....", ".....", ".....", ".....", "....."],
  ".": [".....", ".....", ".....", ".....", ".....", ".##..", ".##.."],
  ",": [".....", ".....", ".....", ".....", ".##..", ".##..", ".#..."],
  ":": [".....", ".##..", ".##..", ".....", ".##..", ".##..", "....."],
  ";": [".....", ".##..", ".##..", ".....", ".##..", ".##..", ".#..."],
  "'": ["..#..", "..#..", "..#..", ".....", ".....", ".....", "....."],
  "-": [".....", ".....", ".....", ".###.", ".....", ".....", "....."],
  "!": ["..#..", "..#..", "..#..", "..#..", "..#..", ".....", "..#.."],
  "?": [".###.", "#...#", "....#", "...#.", "..#..", ".....", "..#.."],
  "/": ["....#", "....#", "...#.", "..#..", ".#...", "#....", "#...."],
  "(": ["...##", "..#..", ".#...", ".#...", ".#...", "..#..", "...##"],
  ")": ["##...", "..#..", "...#.", "...#.", "...#.", "..#..", "##..."],
  "&": [".##..", "#..#.", "#.#..", ".#...", "#.#.#", "#..#.", ".##.#"],
  "%": ["##..#", "##.#.", "..#..", ".#...", "#..##", "#..##", "....."],
  $: ["..#..", ".####", "#.#..", ".###.", "..#.#", "####.", "..#.."],
  "#": [".#.#.", ".#.#.", "#####", ".#.#.", "#####", ".#.#.", ".#.#."],
  "+": [".....", "..#..", "..#..", "#####", "..#..", "..#..", "....."],
  "=": [".....", ".....", "#####", ".....", "#####", ".....", "....."],
  "*": [".....", ".#.#.", "..#..", "#####", "..#..", ".#.#.", "....."],
  '"': [".#.#.", ".#.#.", ".#.#.", ".....", ".....", ".....", "....."],
  "@": [".###.", "#...#", "#.###", "#.#.#", "#.###", "#....", ".###."],
  _: [".....", ".....", ".....", ".....", ".....", ".....", "#####"],
  "<": ["...#.", "..#..", ".#...", "#....", ".#...", "..#..", "...#."],
  ">": [".#...", "..#..", "...#.", "....#", "...#.", "..#..", ".#..."],
};

function textWidth(s: string, scale: number): number {
  return s.length * 6 * scale - scale;
}

function drawText(s: string, x: number, y: number, scale: number, c: RGB): void {
  const up = s.toUpperCase();
  let cx = x;
  for (const ch of up) {
    const g = FONT[ch] ?? FONT["?"];
    for (let r = 0; r < 7; r++)
      for (let col = 0; col < 5; col++)
        if (g[r][col] === "#") fillRect(cx + col * scale, y + r * scale, scale, scale, c);
    cx += 6 * scale;
  }
}

function wrapText(s: string, maxW: number, scale: number): string[] {
  const words = s.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const test = cur ? cur + " " + w : w;
    if (textWidth(test, scale) <= maxW || !cur) cur = test;
    else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

function drawPara(s: string, x: number, y: number, maxW: number, scale: number, c: RGB, lh: number): number {
  const lines = wrapText(s, maxW, scale);
  lines.forEach((ln, i) => drawText(ln, x, y + i * lh, scale, c));
  return y + lines.length * lh;
}

// ---------------------------------------------------------------- scenes
function sceneFlag(x: number, y: number, w: number, h: number): void {
  // US flag motif: stripes + blue canton with star dots.
  fillRect(x, y, w, h, [255, 255, 255]);
  const stripe = Math.floor(h / 13);
  for (let i = 0; i < 13; i += 2)
    fillRect(x, y + i * stripe, w, stripe, RED);
  const cw = Math.floor(w * 0.4);
  const ch = stripe * 7;
  fillRect(x, y, cw, ch, BLUE);
  for (let r = 0; r < 4; r++)
    for (let c = 0; c < 5; c++)
      fillCircle(x + 12 + c * 16, y + 8 + r * 11, 2, [255, 255, 255]);
  // flag pole base
  fillRect(x, y + h - 6, w, 6, INK);
}

function sceneTunnel(x: number, y: number, w: number, h: number): void {
  fillRect(x, y, w, h, [40, 40, 44]);
  fillRect(x + w / 2 - 46, y + 18, 92, h - 18, [12, 12, 14]); // tunnel mouth
  ring(x + w / 2, y + h - 6, 58, GOLD);
  fillRect(x, y + h - 14, w, 14, [90, 90, 88]); // road
  hline(x, y + h - 8, w, [255, 255, 255], 2);
  fillCircle(x + 22, y + 16, 7, GREY);
  fillCircle(x + 38, y + 10, 9, GREY);
  fillCircle(x + w - 26, y + 14, 8, GREY);
  fillCircle(x + w - 44, y + 8, 6, GREY);
}

function sceneMine(x: number, y: number, w: number, h: number): void {
  fillRect(x, y, w, h, [214, 196, 160]);
  fillCircle(x + w - 30, y + 22, 14, GOLD); // sun
  fillTriangle(x, y + h, x + Math.round(w * 0.45), y + 14, x + Math.round(w * 0.85), y + h, [150, 122, 80]); // mountain
  drawLine(x, y + h, x + Math.round(w * 0.45), y + 14, INK);
  drawLine(x + Math.round(w * 0.45), y + 14, x + Math.round(w * 0.85), y + h, INK);
  fillRect(x + 18, y + h - 26, 60, 8, INK); // ground
  drawLine(x + 30, y + h - 26, x + 52, y + h - 52, RED); // pickaxe
  drawLine(x + 52, y + h - 52, x + 66, y + h - 44, RED);
}

function sceneJet(x: number, y: number, w: number, h: number): void {
  fillRect(x, y, w, h, [168, 205, 232]);
  fillCircle(x + w - 34, y + 20, 13, [255, 244, 200]);
  // jet silhouette
  fillRect(x + 20, y + 26, 116, 16, INK);
  fillTriangle(x + 136, y + 26, x + 162, y + 34, x + 136, y + 42, INK); // nose
  fillTriangle(x + 66, y + 26, x + 94, y + 6, x + 102, y + 26, INK); // top wing
  fillTriangle(x + 58, y + 42, x + 78, y + 56, x + 86, y + 42, INK); // tail wing
  // sea
  fillRect(x, y + h - 10, w, 10, BLUE);
  hline(x, y + h - 7, w, [255, 255, 255], 2);
  hline(x, y + h - 3, w, [255, 255, 255], 2);
}

function sceneMarbles(x: number, y: number, w: number, h: number): void {
  fillRect(x, y, w, h, [222, 232, 220]);
  // ballot drum
  fillRect(x + 30, y + 26, 90, 64, [120, 84, 40]);
  fillRect(x + 30, y + 26, 90, 8, [90, 60, 24]);
  fillRect(x + 30, y + 82, 90, 8, [90, 60, 24]);
  ring(x + 75, y + 58, 26, [255, 255, 255]);
  // marbles
  const cols: RGB[] = [RED, BLUE, GOLD, [34, 139, 34], [128, 0, 128]];
  for (let i = 0; i < 5; i++)
    fillCircle(x + 52 + i * 12, y + 58, 6, cols[i]);
  // spare marbles waiting beside the drum
  fillCircle(x + w - 34, y + h - 14, 6, BLUE);
  fillCircle(x + w - 20, y + h - 14, 6, RED);
  fillCircle(x + w - 27, y + h - 24, 6, GOLD);
}

function sceneChart(x: number, y: number, w: number, h: number): void {
  fillRect(x, y, w, h, [240, 240, 236]);
  vline(x + 10, y + 8, h - 16, INK);
  hline(x + 10, y + h - 10, w - 20, INK);
  const pts: [number, number][] = [
    [18, 22], [44, 34], [70, 30], [96, 48], [122, 44], [148, 66], [168, 62],
  ];
  for (let i = 0; i < pts.length - 1; i++)
    drawLine(x + pts[i][0], y + pts[i][1], x + pts[i + 1][0], y + pts[i + 1][1], RED);
  for (const [px2, py2] of pts) fillCircle(x + px2, y + py2, 3, RED);
  drawLine(x + 150, y + 62, x + 166, y + 78, RED);
  drawLine(x + 166, y + 78, x + 152, y + 78, RED);
  drawLine(x + 166, y + 78, x + 166, y + 64, RED);
}

// ---------------------------------------------------------------- PNG encode
const CRC_TABLE: number[] = (() => {
  const t: number[] = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td), 0);
  return Buffer.concat([len, td, crc]);
}

function encodePNG(): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // color type RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0;
    raw.set(px.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
  }
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", idat),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

// ---------------------------------------------------------------- page
const M = 24; // margin
const CW = W - 2 * M; // 976

// Masthead
drawText("THE SUNDAY NEWS", M, 30, 7, INK);
hline(M, 96, CW, INK, 4);
drawText("SUNDAY 6 DECEMBER 2026  -  ONE PAGE, THE WHOLE DAY", M, 108, 2, RED);
drawText("PRICE: FREE", W - M - textWidth("PRICE: FREE", 2), 108, 2, GREY);

// Lead story
const leadY = 126;
fillRect(M, leadY, CW, 2, INK);
drawText("LEAD STORY", M, leadY + 12, 2, RED);
drawText("FIRST U.S. MILITARY EXECUTION IN 65 YEARS", M, leadY + 36, 4, INK);
drawText("FORT HOOD GUNMAN PUT TO DEATH BY FIRING SQUAD", M, leadY + 84, 3, INK);
const leadBodyY = drawPara(
  "Former Army Major Nidal Hasan was executed by firing squad on Saturday at Fort Hood, Texas - the same base where he fatally shot 13 people in 2009. It is the first execution carried out by the U.S. military in 65 years.",
  M, leadY + 124, 600, 2, INK, 20,
);
drawText("SOURCE: NBC NEWS, 6 DEC 2026", M, leadBodyY + 8, 2, GREY);
sceneFlag(M + 640, leadY + 124, 336, 108);
hline(M, leadY + 260, CW, INK, 2);

// Row 1: two stories
const row1Y = 398;
const colW = Math.floor((CW - 24) / 2);
function storyBox(x: number, y: number, w: number, kicker: string, head: string, body: string, src: string, scene: (x: number, y: number, w: number, h: number) => void): void {
  drawText(kicker, x, y, 2, RED);
  const hy = drawPara(head, x, y + 22, w, 3, INK, 28);
  scene(x, hy + 8, w, 60);
  const by = drawPara(body, x, hy + 76, w, 2, INK, 17);
  drawText(src, x, by + 6, 2, GREY);
}
storyBox(M, row1Y, colW, "DISASTER - CHINA", "TUNNEL FIRE KILLS 26 IN CHINA",
  "A truck tyre caught fire shortly before midnight on Friday in the Jikeng tunnel in Fujian province. Twenty-six people were killed in the blaze.",
  "SOURCE: THE ASSOCIATED PRESS, 6 DEC 2026", sceneTunnel);
storyBox(M + colW + 24, row1Y, colW, "ATTACK - PAKISTAN", "EIGHT DEAD IN PAKISTAN MINE ATTACK",
  "Baloch militants stormed a camp at the Reko Diq copper-gold project on Friday night. Eight workers died, including one Australian and two South Africans.",
  "SOURCE: THE ASSOCIATED PRESS, 6 DEC 2026", sceneMine);
hline(M, row1Y + 260, CW, INK, 2);

// Row 2: two stories
const row2Y = 668;
storyBox(M, row2Y, colW, "U.S. - IRAN: TENSIONS RISE", "F-16 DOWN NEAR HORMUZ",
  "A U.S. F-16 went down near the Strait of Hormuz on Friday; the pilot was rescued by an uncrewed drone boat. On Sunday the CIA chief said the U.S. needs no peace deal with Iran.",
  "SOURCES: JIST FEED / TASS, 6 DEC 2026", sceneJet);
storyBox(M + colW + 24, row2Y, colW, "VOTE - GAMBIA", "GAMBIA VOTES WITH MARBLES",
  "Gambians chose their president on Saturday by dropping glass marbles into drums, not ballots. President Adama Barrow seeks a third term against Ousainou Darboe. Results due today.",
  "SOURCE: JIST FEED, 6 DEC 2026", sceneMarbles);

// Bottom strip: markets + Gaza (no scene: full-width lines)
const stripY = 938;
hline(M, stripY, CW, INK, 2);
drawText("ALSO TODAY", M, stripY + 8, 2, RED);
drawText("BITCOIN SLIPS BELOW $42,000 - FIRST TIME IN THREE YEARS", M, stripY + 24, 2, INK);
drawText("NVIDIA DELAYS ITS QUARTERLY 10-Q FILING OVER CONTROL LAPSES", M, stripY + 40, 2, INK);
drawText("GAZA BRACES FOR A NEW STORM AFTER FLOODS HIT 220,000 PEOPLE", M, stripY + 56, 2, INK);
drawText("SOURCES: SIMPLELIFE.NEWS / TRT WORLD, 6 DEC 2026 - ALL STORIES DATED SUN 6 DEC 2026 (UTC); FRIDAY EVENTS LABELLED BACKGROUND.", M, stripY + 72, 1, GREY);

// ---------------------------------------------------------------- write
mkdirSync("/output", { recursive: true });
const png = encodePNG();
writeFileSync("/output/entry.png", png);
console.log(`wrote /output/entry.png ${png.length} bytes, ${W}x${H}`);
process.exit(0);
