// Juego Sucio FC
// Logical playfield is 640x360; the canvas is 1280x720 and drawn at 2x.
"use strict";

const W = 640, H = 360, SCALE = 2;
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
ctx.imageSmoothingEnabled = false;

// ---------- layout ----------
const PITCH = {
  top: 10, bottom: 350, goalX: 24, halfX: 620,
  boxX: 120, boxTop: 80, boxBottom: 280,
  smallX: 52, smallTop: 135, smallBottom: 225,
  goalTop: 152, goalBottom: 208, spot: { x: 88, y: 180 },
};

// ---------- assets ----------
const IMG_NAMES = [
  "grass", "pitch_marks", "net", "ball", "card_yellow", "card_red", "dust", "star",
  "defender_body", "defender_arm", "ref_body", "ref_arm", "keeper_body", "keeper_arm",
  "striker_body_1", "striker_body_2", "striker_body_3", "striker_body_4", "striker_body_5",
  "striker_arm_1", "striker_arm_2",
];
const IMG = {};
function loadImages() {
  return Promise.all(IMG_NAMES.map(n => new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => { IMG[n] = im; res(); };
    im.onerror = () => rej(new Error("missing image " + n));
    im.src = "assets/img/" + n + ".png";
  })));
}

// ---------- screen fit ----------
function fit() {
  const stage = document.getElementById("stage");
  const s = Math.min(window.innerWidth / 960, window.innerHeight / 540);
  stage.style.transform = "scale(" + s + ")";
}
window.addEventListener("resize", fit);

// ---------- pitch (built once from Kenney Sports Pack tiles) ----------
let pitchLayer = null;
function buildPitch() {
  const c = document.createElement("canvas");
  c.width = W * SCALE; c.height = H * SCALE;
  const g = c.getContext("2d");
  g.imageSmoothingEnabled = false;
  g.scale(SCALE, SCALE);
  for (let y = 0; y < H; y += 64) for (let x = 0; x < W; x += 64) g.drawImage(IMG.grass, x, y);
  const M = IMG.pitch_marks;
  // straight line strips cut from the marking sheet, stretched to length
  const vline = (x, y0, y1) => g.drawImage(M, 776, 140, 2, 100, x - 1, y0, 2, y1 - y0);
  const hline = (y, x0, x1) => g.drawImage(M, 780, 136, 40, 2, x0, y - 1, x1 - x0, 2);
  hline(PITCH.top, 0, W); hline(PITCH.bottom, 0, W);
  vline(PITCH.goalX, PITCH.top, PITCH.bottom);
  vline(PITCH.halfX, PITCH.top, PITCH.bottom);
  hline(PITCH.boxTop, PITCH.goalX, PITCH.boxX); hline(PITCH.boxBottom, PITCH.goalX, PITCH.boxX);
  vline(PITCH.boxX, PITCH.boxTop, PITCH.boxBottom);
  hline(PITCH.smallTop, PITCH.goalX, PITCH.smallX); hline(PITCH.smallBottom, PITCH.goalX, PITCH.smallX);
  vline(PITCH.smallX, PITCH.smallTop, PITCH.smallBottom);
  // corner arcs
  g.drawImage(M, 328, 8, 30, 30, PITCH.goalX - 1, PITCH.top - 1, 30, 30);
  g.drawImage(M, 328, 90, 30, 30, PITCH.goalX - 1, PITCH.bottom - 29, 30, 30);
  // penalty spot
  g.drawImage(M, 28, 91, 8, 9, PITCH.spot.x - 4, PITCH.spot.y - 4, 8, 9);
  // centre circle, left half (circle in the sheet is centred at 544,96 with radius 88)
  const cx = PITCH.halfX, cy = (PITCH.top + PITCH.bottom) / 2;
  g.drawImage(M, 455, 7, 90, 57, cx - 89, cy - 89, 90, 57);
  g.drawImage(M, 455, 64, 57, 64, cx - 89, cy - 32, 57, 64);
  g.drawImage(M, 455, 128, 90, 58, cx - 89, cy + 32, 90, 58);
  // goal: net tiles at half size behind the goal line, posts from line strips
  for (let y = PITCH.goalTop; y < PITCH.goalBottom; y += 28) {
    const h = Math.min(28, PITCH.goalBottom - y);
    g.drawImage(IMG.net, 0, 0, 40, h * 2, PITCH.goalX - 20, y, 20, h);
  }
  hline(PITCH.goalTop, PITCH.goalX - 20, PITCH.goalX + 1);
  hline(PITCH.goalBottom, PITCH.goalX - 20, PITCH.goalX + 1);
  vline(PITCH.goalX - 20, PITCH.goalTop, PITCH.goalBottom);
  pitchLayer = c;
}

// ---------- main loop ----------
let last = 0;
function frame(t) {
  const dt = Math.min(0.05, (t - last) / 1000 || 0);
  last = t;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}

function update(dt) {}

function draw() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(pitchLayer, 0, 0);
}

loadImages().then(() => {
  fit();
  buildPitch();
  requestAnimationFrame(frame);
}).catch(err => console.error(err));
