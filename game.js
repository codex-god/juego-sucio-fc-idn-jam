// Juego Sucio FC
// Logical playfield is 640x360; the canvas is 1280x720 and drawn at 2x.
"use strict";

const W = 640, H = 360, SCALE = 2;
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
ctx.imageSmoothingEnabled = false;

// ---------- layout ----------
const PITCH = {
  top: 10, bottom: 350, goalX: 24, halfX: 620, defendX: 460,
  boxX: 120, boxTop: 80, boxBottom: 280,
  smallX: 52, smallTop: 135, smallBottom: 225,
  goalTop: 152, goalBottom: 208, spot: { x: 88, y: 180 },
};

// ---------- assets ----------
const IMG_NAMES = [
  "grass", "pitch_marks", "net", "ball", "card_yellow", "card_red", "dust", "star",
  "defender_body", "defender_arm", "ref_body", "ref_arm", "keeper_body", "keeper_arm",
  "striker_body_1", "striker_body_2", "striker_body_3", "striker_body_4", "striker_body_5",
  "striker_arm_1", "striker_arm_2", "linesman_body", "flag",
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
  // penalty arc: the right edge of the sheet's big circle, centred on the penalty spot
  // (scaled to 0.6 so its radius matches the box; drawn twice to keep the line weight)
  for (const o of [0, 0.8]) g.drawImage(M, 597, 24, 37, 144, PITCH.spot.x + 31.8 + o, PITCH.spot.y - 43.2, 22.2, 86.4);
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


// ---------- text (Spanish first, English toggle) ----------
const STR = {
  es: {
    tagline: "¡Que no te vea el árbitro!",
    pitchLine: "Eres el último defensa del barrio y los delanteros rivales vienen de a uno. Bótalos cuando el árbitro mire para otro lado... o juega limpio, si te atreves.",
    ctrlMove: "moverse", ctrlFoul: "jugada sucia (tirón, zancadilla)", ctrlClean: "entrada limpia (arriesgada)",
    keySpace: "ESPACIO", keyShift: "SHIFT", play: "JUGAR", tFoul: "FALTA", tClean: "LIMPIA", lang: "ENGLISH",
    tutFoul: "falta (si no te ve el árbitro)", tutClean: "entrada limpia (si fallas, te rematan)", tutCards: "y te vas a las duchas",
    suspicion: "Sospecha", rivals: "RIVAL",
    rankLabel: "Tu título", again: "REVANCHA", againHint: "o presiona Enter",
    win: "¡GANASTE!", lose: "PERDISTE", draw: "EMPATE", red: "¡EXPULSADO!",
    statFouls: "Faltas cometidas", statSeen: "Faltas que vio el árbitro", statUnseen: "Faltas que no vio", statClean: "Entradas limpias",
    rankClean: "Jugador limpio", rankPillo: "Pillo", rankChoro: "Choro del barrio", rankMaster: "Maestro del juego sucio", rankRed: "Patudo sin suerte",
    foul_shirt: "¡Tirón de camiseta!", foul_trip: "¡Zancadilla!", foul_elbow: "¡Codazo!",
    d1: "mirando las nubes", d2: "atándose el zapato", d3: "saludando a su mamá",
    d4: "discutiendo con el DT", d5: "mirando el celular", d6: "buscando su silbato",
    stare: "¡Te estoy mirando!", yellow: "¡Tarjeta amarilla!", redCard: "¡ROJA! Expulsado",
    clean: "¡Entrada limpia!", whiff: "¡Al aire!", shot: "¡Remate!", save: "¡Atajada!",
    goal: "¡GOL!", goalBig: "¡GOOOL!", goalThem: "Gol del rival", miss1: "Atajó el arquero rival", miss2: "¡Afuera por poco!", miss3: "¡En el palo!",
    didHeSee: "¿¡LO VIO!?", peek: "¡Mirada rápida!", didntSee: "¡No vio nada!",
    leash: "¡El DT: vuelve atrás!",
    refLabel: "Árbitro", refEasy: "DESPISTADO", refNormal: "NORMAL", refHard: "ESTRICTO",
    masterHint: "Título de Maestro: solo contra el árbitro ESTRICTO",
    nothing: "...", soundOn: "SONIDO: SÍ", soundOff: "SONIDO: NO",
    credit: "Arte, audio y fuentes: Kenney.nl (CC0)",
  },
  en: {
    tagline: "Don't let the referee see you!",
    pitchLine: "You are the last defender on the block and rival strikers come at you one by one. Knock them down while the referee looks away... or play clean, if you dare.",
    ctrlMove: "move", ctrlFoul: "dirty play (shirt pull, trip)", ctrlClean: "clean tackle (risky)",
    keySpace: "SPACE", keyShift: "SHIFT", play: "PLAY", tFoul: "FOUL", tClean: "CLEAN", lang: "ESPAÑOL",
    tutFoul: "foul (if the referee isn't looking)", tutClean: "clean tackle (miss and they shoot)", tutCards: "and you're off",
    suspicion: "Suspicion", rivals: "RIVALS",
    rankLabel: "Your title", again: "REMATCH", againHint: "or press Enter",
    win: "YOU WIN!", lose: "YOU LOSE", draw: "DRAW", red: "SENT OFF!",
    statFouls: "Fouls committed", statSeen: "Fouls the referee saw", statUnseen: "Fouls he missed", statClean: "Clean tackles",
    rankClean: "Clean player", rankPillo: "Sneaky", rankChoro: "Street hustler", rankMaster: "Master of foul play", rankRed: "Cheeky and unlucky",
    foul_shirt: "Shirt pull!", foul_trip: "Trip!", foul_elbow: "Elbow!",
    d1: "watching the clouds", d2: "tying his shoe", d3: "waving to his mum",
    d4: "arguing with the coach", d5: "checking his phone", d6: "looking for his whistle",
    stare: "I'm watching you!", yellow: "Yellow card!", redCard: "RED! Sent off",
    clean: "Clean tackle!", whiff: "Missed!", shot: "Shot!", save: "Saved!",
    goal: "GOAL!", goalBig: "GOOOAL!", goalThem: "Rival goal", miss1: "Their keeper saves", miss2: "Just wide!", miss3: "Off the post!",
    didHeSee: "DID HE SEE IT?!", peek: "Quick look!", didntSee: "He saw nothing!",
    leash: "Coach: get back!",
    refLabel: "Referee", refEasy: "DOZY", refNormal: "NORMAL", refHard: "STRICT",
    masterHint: "Master title: only against the STRICT referee",
    nothing: "...", soundOn: "SOUND: ON", soundOff: "SOUND: OFF",
    credit: "Art, audio and fonts: Kenney.nl (CC0)",
  },
};
// radio commentary lines, picked at random per event
const RADIO = {
  es: {
    label: "RADIO BARRIO",
    kickoff: ["¡Rueda la pelota en la cancha del barrio!", "¡Empieza el clásico de Arica!", "Pitazo inicial... ¡y ojo con el defensa!"],
    unseen: ["¡Qué patudo! Y el árbitro ni se enteró.", "¡El árbitro estaba {d}!", "¡Bien pillo el defensa!", "¡Al suelo! Y aquí no ha pasado nada.", "¡Ni el VAR lo habría visto!"],
    seen: ["¡Te cacharon!", "¡Tarjetazo! El juez no perdona.", "¡Lo pilló el árbitro con las manos en la masa!"],
    stare: ["El árbitro ya sospecha... ¡cuidado!", "El juez no le saca los ojos de encima."],
    clean: ["¡Entrada limpia, de manual!", "¡Así se defiende, sin trampa!", "¡Carrerón y quite perfecto!"],
    whiff: ["¡Al aire! Eso fue un baile, no una entrada.", "¡Se pasó de largo el defensa!"],
    goalUs: ["¡GOOOL del barrio! ¡Contragolpe letal!", "¡Golazo! La galería se viene abajo."],
    goalThem: ["Gol del rival... hay que ponerse más pillo.", "¡Nos marcaron! Despierta, defensa."],
    half: ["¡Segundo tiempo! Los delanteros vienen con todo."],
    late: ["¡Últimos minutos! Ahora vienen de a dos."],
    stoppage: ["¡Tres minutos de descuento!"],
  },
  en: {
    label: "BLOCK RADIO",
    kickoff: ["The ball is rolling on the neighbourhood pitch!", "Kick-off in the big local derby!", "And we're off... keep an eye on that defender!"],
    unseen: ["The cheek of it! And the referee missed it.", "The referee was {d}!", "Sneaky defending!", "Down he goes! And nothing to see here.", "Not even VAR would have caught that!"],
    seen: ["Caught red-handed!", "Card! The referee shows no mercy.", "The referee saw every bit of that!"],
    stare: ["The referee is getting suspicious... careful!", "The referee won't take his eyes off him."],
    clean: ["Textbook clean tackle!", "That's how you defend, no tricks!", "Great run and a perfect tackle!"],
    whiff: ["Missed! That was a dance, not a tackle.", "The defender slid right past!"],
    goalUs: ["GOOOAL for the block! Lethal counter!", "What a goal! The stand goes wild."],
    goalThem: ["Rival goal... you need to be sneakier.", "They scored! Wake up, defence."],
    half: ["Second half! The strikers are coming hard."],
    late: ["Final minutes! Now they come in pairs."],
    stoppage: ["Three minutes of stoppage time!"],
  },
};
let radioTimer = 0;
function radio(kind) {
  const el = document.getElementById("ticker-text");
  if (!el) return;
  // a "{d}" line names what the referee is busy with right now; skip it if he is not distracted
  const busy = G && G.ref && G.ref.state === "away" && G.ref.label ? G.ref.label : "";
  const lines = RADIO[LANG][kind].filter(l => busy || !l.includes("{d}"));
  el.textContent = pick(lines).replace("{d}", busy);
  const box = document.getElementById("ticker");
  box.classList.remove("hidden", "flash"); void box.offsetWidth; box.classList.add("flash");
  radioTimer = 4.5;
}

let LANG = "es";
const TOUCH = window.matchMedia("(pointer: coarse)").matches;
// on phones the key hints name the on-screen buttons instead
const TOUCH_KEYS = { keySpace: "tFoul", keyShift: "tClean" };
const t = k => {
  if (TOUCH && TOUCH_KEYS[k]) k = TOUCH_KEYS[k];
  return STR[LANG][k] !== undefined ? STR[LANG][k] : k;
};

// ---------- audio (all Kenney: Music Jingles, Impact, RPG, Interface, Voiceover) ----------
const SFX_NAMES = ["kick", "kick2", "thud", "thud2", "tackle", "step1", "step2", "post", "cloth1", "cloth2",
  "whistle", "question", "relief", "click", "toggle", "whiff", "error",
  "vo_go", "vo_you_win", "vo_you_lose", "vo_game_over", "vo_hurry_up", "vo_time_over", "vo_its_a_tie", "vo_correct"];
const MUSIC_NAMES = ["pizzi_01", "pizzi_02", "pizzi_03", "pizzi_04", "pizzi_05", "pizzi_07", "pizzi_10", "pizzi_11",
  "pizzi_12", "pizzi_13", "pizzi_14", "pizzi_15", "goal", "goal_against", "card", "red", "win", "lose", "kickoff"];
const AUDIO = {
  ctx: null, master: null, buf: {}, muted: false, ready: false,
  unlock() {
    if (this.ctx) { if (this.ctx.state === "suspended") this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.9;
    this.master.connect(this.ctx.destination);
    const load = (dir, n) => fetch("assets/" + dir + "/" + n + ".ogg")
      .then(r => r.arrayBuffer())
      .then(a => new Promise((res, rej) => this.ctx.decodeAudioData(a, res, rej)))
      .then(b => { this.buf[n] = b; })
      .catch(() => {});
    Promise.all([...SFX_NAMES.map(n => load("sfx", n)), ...MUSIC_NAMES.map(n => load("music", n))]).then(() => { this.ready = true; });
  },
  play(name, vol = 1, rate = 1, delay = 0) {
    if (!this.ctx || !this.buf[name]) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.buf[name];
    src.playbackRate.value = rate;
    const g = this.ctx.createGain();
    g.gain.value = vol;
    src.connect(g); g.connect(this.master);
    src.start(this.ctx.currentTime + delay);
  },
  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.9;
  },
};
const sfx = (...a) => AUDIO.play(...a);
const whistle = (n = 2) => { for (let i = 0; i < n; i++) sfx("whistle", 0.8, 1.15, i * 0.16); };

// ---------- helpers ----------
const rand = (a, b) => a + Math.random() * (b - a);
const pick = arr => arr[(Math.random() * arr.length) | 0];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const angDiff = (a, b) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
const turnToward = (cur, target, maxStep) => { const d = angDiff(cur, target); return cur + clamp(d, -maxStep, maxStep); };

// ---------- input ----------
const keys = {};
const pressed = {};
window.addEventListener("keydown", e => {
  const k = e.key.toLowerCase();
  if (!keys[k]) pressed[k] = true;
  keys[k] = true;
  if ([" ", "arrowup", "arrowdown", "arrowleft", "arrowright", "shift"].includes(k)) e.preventDefault();
});
window.addEventListener("keyup", e => { keys[e.key.toLowerCase()] = false; });
// touch: drag anywhere on the left side to move, two buttons on the right
const touch = { id: null, sx: 0, sy: 0, dx: 0, dy: 0 };
function setupTouch() {
  const pad = document.getElementById("touch");
  if (!TOUCH) return;
  const stage = document.getElementById("stage");
  stage.addEventListener("touchstart", e => {
    for (const t0 of e.changedTouches) {
      if (touch.id === null && t0.clientX < window.innerWidth * 0.6) { touch.id = t0.identifier; touch.sx = t0.clientX; touch.sy = t0.clientY; touch.dx = touch.dy = 0; }
    }
  }, { passive: true });
  stage.addEventListener("touchmove", e => {
    for (const t0 of e.changedTouches) if (t0.identifier === touch.id) { touch.dx = t0.clientX - touch.sx; touch.dy = t0.clientY - touch.sy; }
  }, { passive: true });
  const end = e => { for (const t0 of e.changedTouches) if (t0.identifier === touch.id) { touch.id = null; touch.dx = touch.dy = 0; } };
  stage.addEventListener("touchend", end); stage.addEventListener("touchcancel", end);
  const bind = (id, key) => document.getElementById(id).addEventListener("touchstart", e => { e.preventDefault(); e.stopPropagation(); pressed[key] = true; AUDIO.unlock(); }, { passive: false });
  bind("t-foul", " "); bind("t-clean", "shift");
}
const takePress = (...ks) => { let hit = false; for (const k of ks) if (pressed[k]) { hit = true; pressed[k] = false; } return hit; };

// ---------- match rules ----------
const SEC_PER_MIN = 1.5;      // 90' last about 2 minutes 15 seconds
const STOPPAGE = 3;           // minutes of added time
const SHOOT_SAVE_CHANCE = 0.12;
const CLEAN_HOLD = 0.3;       // a well-timed clean tackle still loses to a strong striker this often
const COUNTER_CLEAN = 0.18, COUNTER_FOUL = 0.36; // a dirty steal catches the rivals off balance
const VISION_RANGE = 250;
const VISION_HALF = 0.55;     // radians either side of where the referee looks
const PERIPHERAL = 0.4;       // extra band where he only gets suspicious

let G = null;

// three referees: how long he looks away, how often he sneaks a peek, how fast he gets suspicious
const REFS = [
  { id: "refEasy", away: 1.3, peek: 0.5, sus: 0.75, watch: 0.8 },
  { id: "refNormal", away: 1.0, peek: 1.0, sus: 1.0, watch: 1.0 },
  { id: "refHard", away: 0.75, peek: 1.6, sus: 1.35, watch: 1.3 },
];
let refLevel = 1;
const REF = () => REFS[refLevel];

function newMatch(mode = "play") {
  G = {
    mode, tutorial: 0, clock: 0, us: 0, them: 0,
    fouls: 0, foulsSeen: 0, cleanTackles: 0,
    player: { x: 150, y: 180, angle: 0, vx: 0, vy: 0, phase: 0, stumble: 0, cooldown: 0 },
    keeper: { x: PITCH.goalX + 8, y: 180, angle: 0, phase: 0 },
    linesman: { x: 300, y: PITCH.bottom + 3, angle: -Math.PI / 2, phase: 0, moving: false },
    strikers: [], spawnTimer: 1.2,
    ball: { x: 660, y: 180, vx: 0, vy: 0, owner: null, spin: 0, shot: null, counter: false },
    counterTimer: 0, counterClean: false,
    ref: { x: 380, y: 110, angle: Math.PI, phase: 0, state: "watch", timer: 2.6, label: "", moving: false, card: null },
    yellows: 0, suspicion: 0, freeze: 0, endReason: "",
    pending: null, slow: 0, hitstop: 0, shake: 0, cam: { x: W / 2, y: H / 2, z: 1, tx: W / 2, ty: H / 2, tz: 1 },
    parts: [],
    pops: [],
  };
}

function minute() { return G.clock / SEC_PER_MIN; }

// pizzicato phrases chained in a fixed order on a steady bar, scheduled ahead on the audio clock;
// while the referee looks away a quick high pizzicato layer sneaks in on the off-beat
const BED = ["pizzi_01", "pizzi_04", "pizzi_02", "pizzi_05", "pizzi_10", "pizzi_11", "pizzi_12", "pizzi_04",
  "pizzi_13", "pizzi_14", "pizzi_15", "pizzi_05"];
const LAYER = ["pizzi_04", "pizzi_05"];
const music = { next: 0, i: 0 };
function updateMusic(dt) {
  const ac = AUDIO.ctx;
  if (ac && AUDIO.ready) {
    const now = ac.currentTime, bar = minute() >= 80 ? 1.0 : 1.2;
    if (music.next < now) music.next = now + 0.05;
    while (music.next < now + 0.3) {
      const at = music.next - now;
      sfx(BED[music.i % BED.length], 0.26, 1, at);
      if (G.ref.state === "away") sfx(LAYER[music.i % 2], 0.13, 1.5, at + bar / 2);
      music.next += bar; music.i++;
    }
  }
  if (!G.hurry && minute() >= 80) { G.hurry = true; sfx("vo_hurry_up", 0.8); radio("late"); }
  if (!G.half && minute() >= 45) { G.half = true; whistle(2); radio("half"); }
  if (!G.added && minute() >= 90) { G.added = true; radio("stoppage"); }
}

// ---------- strikers ----------
function spawnStriker() {
  const m = minute();
  const n = 1 + ((Math.random() * 5) | 0);
  const s = {
    x: 668, y: rand(70, 290), angle: Math.PI, phase: rand(0, 6),
    body: "striker_body_" + n, arm: n % 2 ? "striker_arm_1" : "striker_arm_2",
    speed: (m >= 45 ? 58 : 48) + rand(-3, 5) + (m >= 75 ? 6 : 0),
    weave: rand(0, 6.28), shootX: rand(128, 150), state: "carry", timer: 0, vx: 0, vy: 0,
    dodge: 0, dodgeCd: 0, dodgeSide: 1,
  };
  G.strikers.push(s);
  if (!G.ball.owner && !G.ball.shot && !G.ball.counter) { G.ball.owner = s; }
  return s;
}

function carrier() { return G.ball.owner; }

function updateStriker(s, dt) {
  s.timer -= dt;
  if (s.state === "carry") {
    if (G.ball.owner !== s) {
      // ball got loose while this striker was still running: chase it if free
      if (!G.ball.owner && !G.ball.shot && !G.ball.counter && dist(s, G.ball) < 14) G.ball.owner = s;
    }
    const goal = { x: PITCH.goalX, y: 180 };
    let ty = 180 + Math.sin(G.clock * 1.4 + s.weave) * 75;
    if (s.x < 260) ty = 180 + (ty - 180) * 0.4;
    let dx = goal.x - s.x, dy = ty - s.y;
    const d = Math.hypot(dx, dy) || 1;
    dx /= d; dy /= d;
    // a defender standing in the way gets a quick feint; then the move needs a moment to recharge
    const p = G.player;
    const px = p.x - s.x, py = p.y - s.y, pd = Math.hypot(px, py);
    s.dodge -= dt; s.dodgeCd -= dt;
    if (G.ball.owner === s && pd < 34 && px * dx + py * dy > 0 && s.dodgeCd <= 0) {
      s.dodge = 0.4; s.dodgeCd = minute() >= 45 ? 1.1 : 1.5;
      s.dodgeSide = (px * dy - py * dx) > 0 ? 1 : -1;
      if (s.y < 60) s.dodgeSide = -Math.sign(-dx) || 1;
    }
    let sp = s.speed;
    if (s.dodge > 0) {
      const fx = dx, fy = dy;
      dx = fx * 0.45 + fy * s.dodgeSide * 1.5; dy = fy * 0.45 - fx * s.dodgeSide * 1.5;
      sp *= 1.7;
    }
    const n2 = Math.hypot(dx, dy) || 1;
    s.vx = dx / n2 * sp; s.vy = dy / n2 * sp;
    s.x += s.vx * dt; s.y += s.vy * dt;
    s.y = clamp(s.y, PITCH.top + 14, PITCH.bottom - 14);
    s.angle = turnToward(s.angle, Math.atan2(s.vy, s.vx), 8 * dt);
    s.phase += dt * 10;
    if (G.ball.owner === s && s.x <= s.shootX) shoot(s);
  } else if (s.state === "down") {
    if (s.timer <= 0) { s.state = s.regain ? "carry" : "leave"; if (s.regain && !G.ball.owner) { G.ball.owner = s; G.ball.vx = G.ball.vy = 0; } s.regain = false; }
  } else if (s.state === "stagger") {
    s.x += s.vx * dt; s.y += s.vy * dt; s.vx *= 0.9; s.vy *= 0.9;
    if (s.timer <= 0) s.state = "leave";
  } else if (s.state === "leave") {
    s.vx = 60; s.vy = 0;
    s.x += s.vx * dt;
    s.angle = turnToward(s.angle, 0, 6 * dt);
    s.phase += dt * 9;
  }
}

function shoot(s) {
  const b = G.ball;
  b.owner = null;
  const ty = rand(PITCH.goalTop + 6, PITCH.goalBottom - 6);
  const dx = PITCH.goalX - 6 - b.x, dy = ty - b.y, d = Math.hypot(dx, dy);
  b.vx = dx / d * 270; b.vy = dy / d * 270;
  b.shot = { saved: Math.random() < SHOOT_SAVE_CHANCE, targetY: ty };
  sfx("kick2", 0.9);
  s.state = "leave";
  pop(s.x, s.y - 20, t("shot"), "#fff");
}

// ---------- referee ----------
const DISTRACTIONS = ["d1", "d2", "d3", "d4", "d5", "d6"];

function refSees(pt) {
  const r = G.ref;
  const d = dist(r, pt);
  const off = Math.abs(angDiff(r.angle, Math.atan2(pt.y - r.y, pt.x - r.x)));
  if (d < 26) return "seen";                       // right next to him
  if (d > VISION_RANGE) return "far";
  if (off < VISION_HALF) return "seen";
  if (off < VISION_HALF + PERIPHERAL) return "corner";
  return "far";
}

function updateRef(dt) {
  const r = G.ref, b = G.ball, m = minute();
  // follow the play from a few metres away
  const tx = clamp(b.x + 95, 170, 590), ty = clamp(b.y + (b.y < 180 ? 80 : -80), 30, 330);
  const dx = tx - r.x, dy = ty - r.y, d = Math.hypot(dx, dy);
  r.moving = d > 6;
  if (r.moving) { r.x += dx / d * 58 * dt; r.y += dy / d * 58 * dt; r.phase += dt * 9; }
  r.timer -= dt;
  const toBall = Math.atan2(b.y - r.y, b.x - r.x);
  if (r.state === "watch") {
    r.angle = turnToward(r.angle, toBall, 6.5 * dt);
    if (r.timer <= 0) {
      r.state = "away";
      r.timer = rand(1.7, 3.0) * (m >= 60 ? 0.8 : 1) * REF().away;
      r.awayAngle = toBall + Math.PI + rand(-0.9, 0.9);
      r.label = t(pick(DISTRACTIONS));
      const peekChance = Math.min(0.85, ((m >= 30 ? 0.2 : 0) + (G.suspicion >= 50 ? 0.3 : 0) + (refLevel === 2 ? 0.1 : 0)) * REF().peek);
      r.peek = Math.random() < peekChance ? r.timer - rand(0.6, 1.0) : 0;
    }
  } else if (r.state === "away") {
    r.angle = turnToward(r.angle, r.awayAngle, 5 * dt);
    if (r.timer <= 0) { r.state = "warn"; r.timer = m >= 60 ? 0.35 : 0.5; sfx("question", 0.55); }
    // a suspicious referee sometimes snaps back with no warning at all
    else if (r.peek && r.timer < r.peek) { r.state = "watch"; r.timer = rand(1.6, 2.6); r.label = ""; r.peek = 0; pop(r.x, r.y - 30, t("peek"), "#ff8080"); sfx("question", 0.7, 1.3); }
  } else if (r.state === "warn") {
    r.angle = r.awayAngle + Math.sin(r.timer * 40) * 0.08;
    if (r.timer <= 0) { r.state = "watch"; r.timer = rand(2.0, 3.4) * REF().watch; r.label = ""; }
  } else if (r.state === "stare") {
    r.angle = turnToward(r.angle, Math.atan2(G.player.y - r.y, G.player.x - r.x), 8 * dt);
    if (r.timer <= 0) { r.state = "watch"; r.timer = rand(1.5, 2.5); r.label = ""; G.suspicion = 35; }
  }
  G.suspicion = Math.max(0, G.suspicion - 2.5 * dt);
}

function showCard(type) {
  const r = G.ref, p = G.player;
  const side = p.y > 180 ? -1 : 1;
  const dx = p.x > 480 ? -30 : 30;
  r.x = p.x + dx; r.y = clamp(p.y + side * 26, 24, 336);
  r.angle = Math.atan2(p.y - r.y, p.x - r.x);
  r.card = type; r.cardT = 0;
  r.state = "watch"; r.timer = 2.5; r.label = "";
  // the card headline gets the screen to itself: drop floating calls that would print under it
  G.pops = G.pops.filter(o => o.screen);
  G.freeze = 1.6;
  G.shake = 0.3;
  focusCam((r.x + p.x) / 2, (r.y + p.y) / 2, 1.7);
}

// ---------- defender actions ----------
const FOULS = [{ id: "shirt" }, { id: "trip" }, { id: "elbow" }];

function nearestCarrier(maxD) {
  let best = null, bd = maxD;
  for (const s of G.strikers) {
    if (s.state !== "carry") continue;
    const d = dist(s, G.player);
    if (d < bd) { bd = d; best = s; }
  }
  return best;
}

function dirtyPlay() {
  const p = G.player;
  if (p.cooldown > 0 || p.stumble > 0) return;
  p.cooldown = 0.45;
  const s = nearestCarrier(30);
  if (!s) { pop(p.x, p.y - 22, t("nothing"), "#ddd"); return; }
  const foul = pick(FOULS);
  G.fouls++;
  if (foul.id === "shirt") { sfx(pick(["cloth1", "cloth2"]), 1); sfx("thud2", 0.5, 1, 0.12); }
  else sfx(foul.id === "elbow" ? "thud" : "thud2", 1);
  s.state = "down"; s.timer = 1.1; s.fallAngle = s.angle + (Math.random() < 0.5 ? 1.4 : -1.4);
  const at = { x: (s.x + G.player.x) / 2, y: (s.y + G.player.y) / 2 };
  dust(at.x, at.y, 6);
  G.shake = Math.max(G.shake, 0.18);
  // if the referee is about to turn back, let the moment hang in slow motion
  const r = G.ref;
  const off = Math.abs(angDiff(r.angle, Math.atan2(at.y - r.y, at.x - r.x)));
  const close = r.state === "warn" || (r.state === "watch" && off > VISION_HALF && off < VISION_HALF + 1.4 && dist(r, at) < VISION_RANGE);
  if (close && refSees(at) !== "seen") {
    G.pending = { s, foul, at, t: 0.7 };
    G.slow = 0.7;
    focusCam(at.x, at.y, 1.35);
    pop(at.x, at.y - 34, t("didHeSee"), "#fff", 1.8, false, "suspense");
    sfx("question", 0.8, 0.9);
    return;
  }
  G.hitstop = 0.07;
  resolveFoul(s, foul);
}

function finishPending() {
  const { s, foul } = G.pending;
  G.pending = null;
  G.pops = G.pops.filter(p => p.tag !== "suspense");
  const before = G.foulsSeen;
  resolveFoul(s, foul);
  if (G.foulsSeen === before) {
    pop(G.player.x, G.player.y - 40, t("didntSee"), "#9f9", 1.5);
    sfx("relief", 0.7);
  }
  if (!G.freeze) focusCam(W / 2, H / 2, 1);
}

// ---------- juice: camera, dust, stars ----------
function focusCam(x, y, z) { G.cam.tx = x; G.cam.ty = y; G.cam.tz = z; }

let tintedDust = null, tintedStar = null;
function tint(img, color) {
  const c = document.createElement("canvas");
  c.width = img.width; c.height = img.height;
  const g = c.getContext("2d");
  g.drawImage(img, 0, 0);
  g.globalCompositeOperation = "source-in";
  g.fillStyle = color; g.fillRect(0, 0, c.width, c.height);
  return c;
}
function dust(x, y, n) {
  for (let i = 0; i < n; i++) {
    const a = rand(0, Math.PI * 2), sp = rand(15, 45);
    G.parts.push({ kind: "dust", x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: 0, life: rand(0.4, 0.7), size: rand(10, 18), rot: rand(0, 6) });
  }
}
function stars(x, y) {
  for (let i = 0; i < 3; i++) G.parts.push({ kind: "star", x, y, ox: x, oy: y, ang: i * 2.09, t: 0, life: 1.1, size: 9, rot: 0 });
}
function updateParts(dt) {
  for (const p of G.parts) {
    p.t += dt;
    if (p.kind === "dust") { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.9; p.vy *= 0.9; p.rot += dt; }
    else { p.ang += dt * 5; p.x = p.ox + Math.cos(p.ang) * 10; p.y = p.oy - 4 + Math.sin(p.ang) * 4; p.rot += dt * 4; }
  }
  G.parts = G.parts.filter(p => p.t < p.life);
}
function drawParts() {
  for (const p of G.parts) {
    const k = p.t / p.life;
    ctx.globalAlpha = p.kind === "dust" ? 0.55 * (1 - k) : (k > 0.7 ? (1 - k) / 0.3 : 1);
    const img = p.kind === "dust" ? tintedDust : tintedStar;
    const sz = p.size * (p.kind === "dust" ? 0.7 + k * 0.6 : 1);
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
    ctx.drawImage(img, -sz / 2, -sz / 2, sz, sz);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function resolveFoul(s, foul) {
  const at = { x: (s.x + G.player.x) / 2, y: (s.y + G.player.y) / 2 };
  const seen = G.ref.state === "stare" ? "seen" : refSees(at);
  if (seen === "seen") {
    G.foulsSeen++;
    G.yellows++;
    s.regain = true; s.timer = 0.9;
    const b = G.ball; b.owner = null; b.vx = b.vy = 0;
    if (G.yellows >= 2) {
      showCard("card_red");
      whistle(3); sfx("red", 0.8, 1, 0.3); sfx("vo_game_over", 0.9, 1, 0.9);
      popScreen(W / 2, 110, t("redCard"), "#ff5050", 2.6);
      G.endReason = "red";
    } else {
      showCard("card_yellow");
      whistle(2); sfx("card", 0.8, 1, 0.3);
      radio("seen");
      popScreen(W / 2, 110, t("yellow"), "#ffe066", 2.2);
    }
    return;
  }
  pop(s.x, s.y - 24, t("foul_" + foul.id), "#ffe066");
  stars(s.x, s.y);
  radio("unseen");
  // he may not see it, but he can hear it when it happens close by
  G.suspicion += (seen === "corner" ? 50 : dist(G.ref, s) < 130 ? 38 : 22) * REF().sus;
  if (G.suspicion >= 100) {
    G.ref.state = "stare"; G.ref.timer = 3;
    sfx("error", 0.7);
    radio("stare"); G.ref.label = t("stare");
    G.suspicion = 100;
  }
  winBall(false);
}

function cleanTackle() {
  const p = G.player;
  if (p.cooldown > 0 || p.stumble > 0) return;
  p.cooldown = 0.45;
  const s = nearestCarrier(22);
  let ok = false;
  if (s && G.ball.owner === s) {
    const toBall = Math.atan2(G.ball.y - p.y, G.ball.x - p.x);
    const facing = Math.abs(angDiff(p.angle, toBall)) < 0.7;
    // must be squarely in front of the striker: he is running straight at you
    const d = dist(p, s) || 1;
    const inFront = ((p.x - s.x) * Math.cos(s.angle) + (p.y - s.y) * Math.sin(s.angle)) / d > 0.5;
    ok = facing && inFront && s.dodge <= 0 && Math.random() > CLEAN_HOLD;
  }
  if (ok) {
    G.cleanTackles++;
    s.state = "stagger"; s.timer = 0.5; s.vx = Math.cos(s.angle) * -30; s.vy = Math.sin(s.angle) * -30;
    pop(p.x, p.y - 24, t("clean"), "#9cf");
    sfx("tackle", 1); sfx("vo_correct", 0.45, 1, 0.15);
    dust(s.x, s.y, 4); G.hitstop = 0.06;
    radio("clean");
    winBall(true);
  } else {
    p.stumble = 0.6;
    p.vx = Math.cos(p.angle) * 120; p.vy = Math.sin(p.angle) * 120;
    pop(p.x, p.y - 22, t("whiff"), "#fbb");
    sfx("whiff", 0.7);
    radio("whiff");
    // a missed tackle leaves the striker free to shoot
    const free = nearestCarrier(28);
    if (free && G.ball.owner === free) shoot(free);
  }
}

function winBall(clean) {
  const b = G.ball;
  b.owner = null; b.shot = null; b.counter = true;
  b.x = G.player.x + 8; b.y = G.player.y;
  const a = Math.atan2(rand(-60, 60), 300);
  b.vx = Math.cos(a) * 330; b.vy = Math.sin(a) * 330;
  sfx("kick", 1);
  G.counterTimer = 1.6; G.counterClean = clean;
  focusCam(W - 140, b.y, 1.3);
}

function resolveCounter() {
  const chance = G.counterClean ? COUNTER_CLEAN : COUNTER_FOUL;
  if (Math.random() < chance) {
    G.us++;
    goalCard(true);
    sfx("goal", 0.75); sfx("win", 0.45, 1, 0.5); sfx("vo_correct", 0.6, 1, 0.2);
    G.shake = 0.35;
    for (let i = 0; i < 4; i++) stars(W - 30 - i * 26, 120 + i * 40);
    radio("goalUs");
  } else {
    goalCard(false, t(pick(["miss1", "miss2", "miss3"])));
    sfx("post", 0.6);
  }
  focusCam(W / 2, H / 2, 1);
  const b = G.ball;
  b.counter = false; b.vx = b.vy = 0; b.x = 700; b.y = 180;
}

// ---------- ball & keeper ----------
function updateBall(dt) {
  const b = G.ball;
  if (b.owner) {
    const o = b.owner;
    const lead = 11 + Math.sin(o.phase * 0.5) * 2;
    b.x = o.x + Math.cos(o.angle) * lead; b.y = o.y + Math.sin(o.angle) * lead;
    b.spin += dt * 8;
    return;
  }
  b.x += b.vx * dt; b.y += b.vy * dt;
  b.spin += Math.hypot(b.vx, b.vy) * dt * 0.05;
  if (b.counter) {
    // the camera rides with the counter attack towards the far end
    focusCam(Math.min(b.x, W - 120), clamp(b.y, 90, 270), 1.3);
    G.counterTimer -= dt;
    if (G.counterTimer <= 0) resolveCounter();
    return;
  }
  if (b.shot) {
    const k = G.keeper;
    if (b.shot.saved && b.x < k.x + 6 && Math.abs(b.y - k.y) < 22) {
      b.shot = null;
      b.vx = rand(120, 180); b.vy = (b.y < 180 ? -1 : 1) * rand(120, 180);
      pop(k.x + 20, k.y - 20, t("save"), "#9f9");
      sfx("tackle", 0.9, 1.2);
      return;
    }
    if (b.x <= PITCH.goalX - 4) {
      b.shot = null;
      G.them++;
      b.vx *= 0.1; b.vy *= 0.1;
      popScreen(W / 2, 90, t("goalThem"), "#ff8080", 2);
      sfx("goal_against", 0.7); whistle(1);
      G.shake = 0.3;
      radio("goalThem");
      setTimeout(() => { if (G) { b.x = 700; b.y = 180; b.vx = b.vy = 0; } }, 900);
    }
    return;
  }
  b.vx *= Math.pow(0.25, dt); b.vy *= Math.pow(0.25, dt);
  if (b.y < PITCH.top + 4 || b.y > PITCH.bottom - 4) { b.vy *= -0.6; b.y = clamp(b.y, PITCH.top + 4, PITCH.bottom - 4); }
}

// assistant referee on the near touchline: keeps level with the ball, flag in hand
function updateLinesman(dt) {
  const l = G.linesman, b = G.ball;
  const dx = clamp(b.x, 40, 600) - l.x;
  l.moving = Math.abs(dx) > 4;
  if (l.moving) { l.x += Math.sign(dx) * Math.min(Math.abs(dx), 75 * dt); l.phase += dt * 10; }
  l.angle = turnToward(l.angle, l.moving ? (dx > 0 ? -0.6 : -Math.PI + 0.6) : Math.atan2(b.y - l.y, b.x - l.x), 5 * dt);
}

function updateKeeper(dt) {
  const k = G.keeper, b = G.ball;
  const target = b.shot ? b.shot.targetY : clamp(b.y, PITCH.goalTop + 6, PITCH.goalBottom - 6);
  const sp = b.shot ? (b.shot.saved ? 220 : 70) : 60;
  const dy = clamp(target - k.y, -sp * dt, sp * dt);
  k.y += dy;
  k.angle = turnToward(k.angle, Math.atan2(b.y - k.y, b.x - k.x), 6 * dt);
  k.phase += Math.abs(dy) * 0.4;
}

// ---------- player ----------
function updatePlayer(dt) {
  const p = G.player;
  p.cooldown -= dt;
  if (p.stumble > 0) {
    p.stumble -= dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vx *= Math.pow(0.02, dt); p.vy *= Math.pow(0.02, dt);
  } else {
    let mx = 0, my = 0;
    if (keys["arrowleft"] || keys["a"]) mx -= 1;
    if (keys["arrowright"] || keys["d"]) mx += 1;
    if (keys["arrowup"] || keys["w"]) my -= 1;
    if (keys["arrowdown"] || keys["s"]) my += 1;
    if (touch.id !== null && Math.hypot(touch.dx, touch.dy) > 12) { mx = touch.dx; my = touch.dy; }
    const m = Math.hypot(mx, my);
    if (m > 0) {
      mx /= m; my /= m;
      p.x += mx * 105 * dt; p.y += my * 105 * dt;
      p.angle = turnToward(p.angle, Math.atan2(my, mx), 12 * dt);
      p.moving = true;
      p.phase += dt * 12;
      p.stepT = (p.stepT || 0) - dt;
      if (p.stepT <= 0) { p.stepT = 0.27; sfx(p.stepAlt ? "step1" : "step2", 0.18); p.stepAlt = !p.stepAlt; }
    }
  }
  // jockey: square up to a nearby ball carrier, like a real defender backing off
  const near = nearestCarrier(60);
  if (near && G.ball.owner === near && p.stumble <= 0) p.angle = turnToward(p.angle, Math.atan2(G.ball.y - p.y, G.ball.x - p.x), 14 * dt);
  // the last defender holds his zone: duels happen in front of goal, where the referee's view matters
  if (p.x > PITCH.defendX) {
    p.x = PITCH.defendX;
    p.leashT = (p.leashT || 0) - dt;
    if (p.leashT <= 0) { p.leashT = 3; pop(p.x, p.y - 26, t("leash"), "#fff"); }
  }
  p.x = Math.max(p.x, PITCH.goalX + 12);
  p.y = clamp(p.y, PITCH.top + 12, PITCH.bottom - 12);
  if (takePress(" ")) dirtyPlay();
  if (takePress("shift")) cleanTackle();
}

// ---------- pop text ----------
function pop(x, y, text, color, size = 1, screen = false, tag = "") {
  // nudge upwards so stacked messages stay readable
  for (let tries = 0; tries < 6; tries++) {
    const clash = G.pops.find(o => o.screen === screen && o.t < o.life * 0.8 && Math.abs(o.y - y) < 9 * Math.max(o.size, size) && Math.abs(o.x - x) < 140);
    if (!clash) break;
    y -= 10 * Math.max(clash.size, size);
  }
  G.pops.push({ x, y, text, color, size, screen, tag, t: 0, life: size > 1.5 ? 1.6 : 1.1 });
}
const popScreen = (x, y, text, color, size) => pop(x, y, text, color, size, true);

// ---------- update ----------
function updateCam(dt) {
  const c = G.cam, k = 1 - Math.pow(0.0005, dt);
  c.x += (c.tx - c.x) * k; c.y += (c.ty - c.y) * k; c.z += (c.tz - c.z) * k;
  G.shake = Math.max(0, G.shake - dt);
}

function update(dt) {
  if (!G) return;
  updateCam(dt);
  if (G.mode !== "play") return;
  for (const p of G.pops) p.t += dt;
  G.pops = G.pops.filter(p => p.t < p.life);
  updateParts(dt);
  if (G.freeze > 0) {
    G.freeze -= dt;
    G.ref.cardT = (G.ref.cardT || 0) + dt;
    if (G.freeze <= 0) { G.ref.card = null; focusCam(W / 2, H / 2, 1); if (G.endReason === "red") endMatch(); }
    return;
  }
  if (G.hitstop > 0) { G.hitstop -= dt; return; }
  if (G.pending) {
    G.slow -= dt;
    dt *= 0.18;
    G.pending.t -= dt / 0.18;
    updateRef(dt);
    if (G.pending.t <= 0) finishPending();
    return;
  }
  G.clock += dt;
  updateMusic(dt);
  if (G.tutorial > 0) { G.tutorial -= dt; if (G.tutorial <= 0) $("tutorial").classList.add("hidden"); }
  const m = minute();
  updatePlayer(dt);
  G.spawnTimer -= dt;
  const want = m >= 60 ? 2 : 1;
  const active = G.strikers.filter(s => s.state === "carry").length;
  if (active < want && G.spawnTimer <= 0 && !G.ball.shot && !G.ball.counter) {
    spawnStriker();
    G.spawnTimer = m >= 45 ? 0.7 : 1.0;
  }
  for (const s of G.strikers) updateStriker(s, dt);
  G.strikers = G.strikers.filter(s => s.x < 700);
  if (!G.ball.owner && !G.ball.shot && !G.ball.counter) {
    const free = G.strikers.find(s => s.state === "carry");
    if (free) G.ball.owner = free;
  }
  updateBall(dt);
  updateKeeper(dt);
  updateLinesman(dt);
  updateRef(dt);
  if (m >= 90 + STOPPAGE) { G.endReason = "time"; endMatch(); }
}

// ---------- drawing ----------
function drawChar(body, arm, x, y, angle, phase, moving, opts = {}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  const sw = moving ? Math.sin(phase) * 4 : 0;
  const A = IMG[arm], B = IMG[body];
  if (opts.hold) {
    // one arm swinging, the other holding a flag out to the side
    ctx.drawImage(A, -4 + sw, -17.5, 19, 13);
    ctx.drawImage(A, -4, 4.5, 19, 13);
    ctx.drawImage(IMG[opts.hold], 8, 6, 16, 13.5);
  } else if (opts.armUp) {
    // referee showing a card: one arm raised straight out with the card in hand
    ctx.drawImage(A, -2 + sw, -16, 19, 13);
    ctx.save(); ctx.translate(16, 6); ctx.rotate(-0.5);
    ctx.drawImage(A, -4, -6, 19, 13);
    ctx.drawImage(IMG[opts.armUp], 12, -8, 11, 12);
    ctx.restore();
  } else {
    ctx.drawImage(A, -4 + sw, -17.5, 19, 13);
    ctx.drawImage(A, -4 - sw, 4.5, 19, 13);
  }
  ctx.drawImage(B, -10.5, -15.5);
  ctx.restore();
}

function drawVision() {
  const r = G.ref;
  const col = r.state === "stare" ? "255,70,70" : r.state === "away" ? "255,255,255" : "255,225,80";
  const a = r.state === "away" ? 0.16 : 0.24;
  ctx.save();
  ctx.translate(r.x, r.y);
  ctx.rotate(r.angle);
  const g = ctx.createRadialGradient(0, 0, 10, 0, 0, VISION_RANGE);
  g.addColorStop(0, "rgba(" + col + "," + a + ")");
  g.addColorStop(1, "rgba(" + col + ",0)");
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, VISION_RANGE, -VISION_HALF, VISION_HALF); ctx.closePath(); ctx.fill();
  // faint edges so the limits of his view read clearly
  ctx.strokeStyle = "rgba(" + col + "," + (a * 1.4) + ")"; ctx.lineWidth = 1;
  for (const e of [-VISION_HALF, VISION_HALF]) {
    ctx.beginPath(); ctx.moveTo(Math.cos(e) * 14, Math.sin(e) * 14); ctx.lineTo(Math.cos(e) * VISION_RANGE * 0.7, Math.sin(e) * VISION_RANGE * 0.7); ctx.stroke();
  }
  ctx.restore();
}

function drawRefLabel() {
  const r = G.ref;
  let text = r.label;
  if (r.state === "warn") text = "?";
  if (!text) return;
  ctx.font = (r.state === "warn" ? 16 : 8) + "px KFuture, sans-serif";
  ctx.textAlign = "center"; ctx.textBaseline = "bottom";
  ctx.lineWidth = 3; ctx.strokeStyle = "rgba(0,0,0,0.6)";
  const half = ctx.measureText(text).width / 2 + 4;
  const x = clamp(r.x, half, W - half), y = Math.max(r.y - 20, 22);
  ctx.strokeText(text, x, y);
  ctx.fillStyle = r.state === "stare" ? "#ff8080" : "#fff";
  ctx.fillText(text, x, y);
}

function drawCardPunch(r) {
  // the card itself punches in above the referee's hand
  const k = Math.min(1, (r.cardT || 0) / 0.18);
  const sc = 3.2 - 1.6 * k;
  ctx.save();
  ctx.translate(r.x, r.y - 26);
  ctx.rotate(Math.sin((r.cardT || 0) * 3) * 0.08);
  ctx.drawImage(IMG[r.card], -5.5 * sc, -6 * sc, 11 * sc, 12 * sc);
  ctx.restore();
}

function drawBall() {
  const b = G.ball;
  ctx.save();
  ctx.translate(b.x, b.y); ctx.rotate(b.spin);
  ctx.drawImage(IMG.ball, -6, -6, 12, 12);
  ctx.restore();
}

function drawPops(toScreen) {
  // pop text is placed in world space but drawn at screen scale so zooms never blow it up
  ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  for (const p of G.pops) {
    const [sx, sy] = p.screen ? [p.x, p.y] : toScreen(p.x, p.y);
    const k = p.t / p.life;
    const s = p.size * (k < 0.15 ? 0.6 + k / 0.15 * 0.4 : 1);
    ctx.globalAlpha = k > 0.75 ? (1 - k) / 0.25 : 1;
    ctx.font = Math.round(11 * s) + "px KFuture, sans-serif";
    ctx.lineWidth = 3; ctx.strokeStyle = "rgba(0,0,0,0.65)";
    const y = clamp(sy, p.screen ? 40 : 60, H - 20) - k * 12;
    const half = ctx.measureText(p.text).width / 2 + 6;
    const x = clamp(sx, half, W - half);
    ctx.strokeText(p.text, x, y);
    ctx.fillStyle = p.color; ctx.fillText(p.text, x, y);
  }
  ctx.globalAlpha = 1;
}

function draw() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (!G) { ctx.drawImage(pitchLayer, 0, 0); return; }
  const c = G.cam, z = c.z;
  const fx = clamp(c.x, W / (2 * z), W - W / (2 * z)), fy = clamp(c.y, H / (2 * z), H - H / (2 * z));
  const sh = G.shake > 0 ? G.shake * 14 : 0;
  const ox = (W / 2 - fx * z) * SCALE + rand(-sh, sh), oy = (H / 2 - fy * z) * SCALE + rand(-sh, sh);
  ctx.fillStyle = "#2ecc71"; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(SCALE * z, 0, 0, SCALE * z, ox, oy);
  ctx.drawImage(pitchLayer, 0, 0, W, H);
  drawVision();
  const l = G.linesman;
  drawChar("linesman_body", "ref_arm", l.x, l.y, l.angle, l.phase, l.moving, { hold: "flag" });
  const k = G.keeper;
  drawChar("keeper_body", "keeper_arm", k.x, k.y, k.angle, k.phase, true);
  const all = [...G.strikers];
  for (const s of all) {
    const ang = s.state === "down" ? s.fallAngle : s.angle;
    drawChar(s.body, s.arm, s.x, s.y, ang, s.phase, s.state !== "down");
  }
  const p = G.player;
  drawChar("defender_body", "defender_arm", p.x, p.y, p.angle, p.phase, keys["arrowleft"] || keys["arrowright"] || keys["arrowup"] || keys["arrowdown"] || keys["a"] || keys["d"] || keys["w"] || keys["s"]);
  const r = G.ref;
  drawChar("ref_body", "ref_arm", r.x, r.y, r.angle, r.phase, r.moving, { armUp: r.card });
  drawBall();
  drawParts();
  if (r.card) drawCardPunch(r);
  drawRefLabel();
  drawPops((x, y) => [(x - fx) * z + W / 2 + (ox - (W / 2 - fx * z) * SCALE) / SCALE, (y - fy) * z + H / 2]);
}

// ---------- screens & HUD ----------
const $ = id => document.getElementById(id);

function applyLang() {
  document.documentElement.lang = LANG;
  for (const el of document.querySelectorAll("[data-t]")) el.textContent = t(el.dataset.t);
  $("lang").textContent = t("lang");
  $("ref").textContent = t("refLabel") + ": " + t(REF().id);
  setMute(AUDIO.muted);
}

function startMatch() {
  AUDIO.unlock();
  sfx("click", 0.7);
  newMatch("play");
  for (const k in pressed) pressed[k] = false;
  music.i = 0; music.next = AUDIO.ctx ? AUDIO.ctx.currentTime + 1.2 : 0;
  setTimeout(() => { sfx("kickoff", 0.7); whistle(1); sfx("vo_go", 0.9, 1, 0.25); }, AUDIO.ready ? 0 : 400);
  $("ticker-label").textContent = RADIO[LANG].label;
  radio("kickoff");
  G.tutorial = 9;
  $("title").classList.add("hidden");
  $("goalcard").classList.add("hidden");
  $("end").classList.add("hidden");
  $("credit").classList.add("hidden");
  $("hud").classList.remove("hidden");
  $("tutorial").classList.remove("hidden");
  if (TOUCH) $("touch").classList.remove("hidden");
}

function rankFor() {
  const unseen = G.fouls - G.foulsSeen;
  if (G.endReason === "red") return t("rankRed");
  if (G.fouls === 0) return t("rankClean");
  if (unseen >= 8 && G.us > G.them && refLevel === 2) return t("rankMaster");
  if (unseen >= 4) return t("rankChoro");
  return t("rankPillo");
}

function endMatch() {
  G.mode = "end";
  const res = G.endReason === "red" ? "red" : G.us > G.them ? "win" : G.us < G.them ? "lose" : "draw";
  G.result = res;
  if (res !== "red") { whistle(3); sfx("vo_time_over", 0.8, 1, 0.6); }
  if (res === "win") { sfx("win", 0.8, 1, 1.4); sfx("vo_you_win", 0.9, 1, 2.6); }
  else if (res === "lose") { sfx("lose", 0.8, 1, 1.4); sfx("vo_you_lose", 0.9, 1, 2.6); }
  else if (res === "draw") sfx("vo_its_a_tie", 0.9, 1, 1.6);
  $("tutorial").classList.add("hidden");
  $("ticker").classList.add("hidden");
  $("touch").classList.add("hidden");
  $("end-title").textContent = t(res);
  $("end-score").textContent = "JSFC " + G.us + " - " + G.them + " " + t("rivals");
  $("end-rank").textContent = rankFor();
  const rows = [["refLabel", t(REF().id)], ["statFouls", G.fouls], ["statUnseen", G.fouls - G.foulsSeen], ["statSeen", G.foulsSeen], ["statClean", G.cleanTackles]];
  $("end-stats").innerHTML = rows.map(r => "<tr><td>" + t(r[0]) + "</td><td>" + r[1] + "</td></tr>").join("");
  setTimeout(() => { $("end").classList.remove("hidden"); $("credit").classList.remove("hidden"); }, 500);
}

// big card for our counter goals: the score ticks up on it
let goalCardTimer = null;
function goalCard(scored, text) {
  const el = $("goalcard");
  el.className = scored ? "scored" : "missed";
  $("goalcard-big").textContent = scored ? t("goalBig") : text;
  $("goalcard-score").textContent = scored ? "JSFC " + (G.us - 1) + " - " + G.them : "";
  void el.offsetWidth; el.classList.add("show");
  if (scored) setTimeout(() => { $("goalcard-score").textContent = "JSFC " + G.us + " - " + G.them; $("goalcard-score").classList.add("tick"); }, 450);
  $("goalcard-score").classList.remove("tick");
  $("board").classList.remove("bump"); void $("board").offsetWidth; if (scored) $("board").classList.add("bump");
  clearTimeout(goalCardTimer);
  goalCardTimer = setTimeout(() => el.classList.add("hidden"), scored ? 1900 : 1100);
}

function updateHud() {
  if (!G || G.mode === "title") return;
  if (radioTimer > 0 && G.mode === "play") { radioTimer -= 1 / 60; if (radioTimer <= 0) $("ticker").classList.add("hidden"); }
  const m = Math.min(Math.floor(minute()), 90 + STOPPAGE);
  $("clock").textContent = m > 90 ? "90+" + (m - 90) + "'" : m + "'";
  $("score").textContent = G.us + " - " + G.them;
  $("sus").style.width = Math.min(100, G.suspicion) + "%";
  $("sus").parentElement.parentElement.classList.toggle("hot", G.suspicion >= 70);
  const cards = G.yellows >= 2 ? ["card_red"] : Array(G.yellows).fill("card_yellow");
  const html = cards.map(c => '<img src="assets/img/' + c + '.png" alt="">').join("");
  if ($("cards").dataset.html !== html) { $("cards").innerHTML = html; $("cards").dataset.html = html; }
}

function setMute(m) {
  AUDIO.setMuted(m);
  for (const b of document.querySelectorAll(".mute")) {
    b.textContent = t(m ? "soundOff" : "soundOn");
    b.classList.toggle("off", m);
  }
}
for (const b of document.querySelectorAll(".mute")) b.addEventListener("click", e => {
  AUDIO.unlock(); setMute(!AUDIO.muted); sfx("toggle", 0.7); e.currentTarget.blur();
});
window.addEventListener("pointerdown", () => AUDIO.unlock(), { once: true });

$("play").addEventListener("click", startMatch);
$("again").addEventListener("click", startMatch);
$("ref").addEventListener("click", e => {
  AUDIO.unlock(); refLevel = (refLevel + 1) % REFS.length; sfx("whistle", 0.5, 1.15); applyLang(); e.currentTarget.blur();
});
$("lang").addEventListener("click", () => { LANG = LANG === "es" ? "en" : "es"; applyLang(); });
window.addEventListener("keydown", e => {
  if (!G) return;
  if (e.key.toLowerCase() === "m") { AUDIO.unlock(); setMute(!AUDIO.muted); return; }
  if (G.mode === "title" && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); startMatch(); }
  else if (G.mode === "end" && (e.key === "Enter" || e.key.toLowerCase() === "r") && !$("end").classList.contains("hidden")) startMatch();
});

// ---------- main loop ----------
let last = 0;
function frame(t) {
  const dt = Math.min(0.05, (t - last) / 1000 || 0);
  last = t;
  update(dt);
  draw();
  updateHud();
  requestAnimationFrame(frame);
}

Promise.all([loadImages(), document.fonts.load("12px KFuture"), document.fonts.load("12px KNarrow")]).then(() => {
  fit();
  buildPitch();
  tintedDust = tint(IMG.dust, "#8a6a3a");
  tintedStar = tint(IMG.star, "#ffe066");
  applyLang();
  setupTouch();
  newMatch("title");
  requestAnimationFrame(frame);
}).catch(err => console.error(err));
