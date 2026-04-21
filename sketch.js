// ============================================================
// 加速する乗り物と風船 (p5.js only)
// 慣性の法則デモ — スケルトン電車・スクロール地面
// ============================================================

// ── 定数 ─────────────────────────────────────────────────
const CAR_W = 380, CAR_H = 220;
const HOOK_AX = -75, HOOK_AY = -70;
const HOOK_BX =  75, HOOK_BY =  70;
const PEND_L = 105, PEND_DAMP = 0.97;
const GRAV = 0.40, AX_SCALE = 2.5;
const ENGINE_ACC = 0.15, FRICTION = 0.993;
const TIE_W = 24, TIE_H = 10, TIE_GAP = 55;
const POLE_GAP = 160;

// ── 状態 ─────────────────────────────────────────────────
let carVx = 0, prevVx = 0, smoothAx = 0, trackOffset = 0;
let engineOn = false, engineDir = 0, enginePwr = 1.0;
let appleA, appleW, ballA, ballW;
let showApple = true, showBalloon = true, showVectors = true;

// ── p5.js setup ───────────────────────────────────────────
function setup() {
  const c = document.getElementById('canvas-container');
  createCanvas(c.offsetWidth, c.offsetHeight).parent('canvas-container');
  initUI();
  resetAll();
}

function windowResized() {
  const c = document.getElementById('canvas-container');
  resizeCanvas(c.offsetWidth, c.offsetHeight);
  resetAll();
}

// ── UI 初期化 ─────────────────────────────────────────────
function initUI() {
  const $ = id => document.getElementById(id);

  $('engineBtn').addEventListener('click', () => {
    engineOn = !engineOn;
    $('engineBtn').textContent = engineOn ? '🛑 エンジン停止' : '🚀 エンジン点火！';
    $('engineBtn').classList.toggle('active', engineOn);
  });

  document.querySelectorAll('.dir-btn').forEach(b =>
    b.addEventListener('click', () => {
      document.querySelectorAll('.dir-btn').forEach(x => x.classList.remove('selected'));
      b.classList.add('selected');
      engineDir = parseFloat(b.dataset.angle);
    })
  );

  $('forcePower').addEventListener('input', e => {
    enginePwr = parseFloat(e.target.value);
    $('forceVal').textContent = enginePwr.toFixed(1);
  });

  $('toggleApple').addEventListener('click', () => {
    showApple = !showApple;
    $('toggleApple').classList.toggle('active', showApple);
  });

  $('toggleBalloon').addEventListener('click', () => {
    showBalloon = !showBalloon;
    $('toggleBalloon').classList.toggle('active', showBalloon);
  });

  $('showVecCheck').addEventListener('change', e => showVectors = e.target.checked);

  $('resetBtn').addEventListener('click', () => {
    engineOn = false;
    $('engineBtn').textContent = '🚀 エンジン点火！';
    $('engineBtn').classList.remove('active');
    resetAll();
  });
}

function resetAll() {
  carVx = prevVx = smoothAx = trackOffset = 0;
  appleA = HALF_PI; appleW = 0;
  ballA  = -HALF_PI; ballW = 0;
}

// ── [バグ修正] touchStarted/touchEnded を未定義にする ─────
// 旧コードは touchStarted が return false することで
// p5.js がドキュメント全体の touchstart を preventDefault() し、
// ボタンへのタップで合成 click が発生せず engineOn が切り替わらなかった。
// 未定義にすると p5.js が自動でタッチをマウスイベントに変換し
// HTML ボタンのタップも正常に機能する。

// ── メインループ ──────────────────────────────────────────
function draw() {
  background('#dae8f5');

  const tx = width / 2;
  const ty = height - CAR_H / 2 - 30;

  // 1. 速度・スクロール更新
  if (engineOn) carVx += Math.cos(engineDir) * ENGINE_ACC * enginePwr;
  carVx *= FRICTION;
  trackOffset += carVx;

  // 2. 加速度
  const rawAx = carVx - prevVx;
  prevVx   = carVx;
  smoothAx = smoothAx * 0.8 + rawAx * 0.2;

  // 3. 見かけの重力ベクトル
  const gx   = -smoothAx * AX_SCALE, gy = GRAV;
  const gMag = Math.sqrt(gx * gx + gy * gy);
  const gDir = Math.atan2(gy, gx);

  // 4. 振り子物理
  appleW += -(gMag / PEND_L) * Math.sin(angleDiff(appleA, gDir));
  appleW *= PEND_DAMP; appleA += appleW;
  ballW  += -(gMag / PEND_L) * Math.sin(angleDiff(ballA, gDir + PI));
  ballW  *= PEND_DAMP; ballA  += ballW;

  // 5. 描画（レイヤー順）
  drawScenery();
  drawGround();
  drawTrainBack(tx, ty);
  if (showApple)   drawApple(tx, ty, gx, gy, gMag);
  if (showBalloon) drawBalloon(tx, ty, gx, gy, gMag);
  drawTrainFront(tx, ty);
  drawInfo(gMag);

  // ヒントバー（背景付き）
  noStroke(); fill(30, 50, 100, 180);
  rect(0, height - 22, width, 22);
  fill(255, 255, 255, 230);
  textAlign(CENTER, BOTTOM); textSize(11); textStyle(BOLD);
  text('🚀 エンジンを点火して加速と慣性を体験しよう！', width / 2, height - 4);
}

function angleDiff(a, b) {
  return Math.atan2(Math.sin(a - b), Math.cos(a - b));
}

// ── 背景・電柱（世界スクロール） ─────────────────────────
function drawScenery() {
  const off     = ((trackOffset % POLE_GAP) + POLE_GAP) % POLE_GAP;
  const poleTop = 20;          // 画面上端付近まで伸ばして電車と重ならない
  const wireY   = poleTop + 12;

  stroke(80, 95, 120); strokeWeight(1.2);
  for (let x = -off; x <= width; x += POLE_GAP) {
    line(x - 12, wireY, x - 12 + POLE_GAP, wireY);
    line(x + 12, wireY, x + 12 + POLE_GAP, wireY);
  }
  for (let x = -off; x <= width + POLE_GAP; x += POLE_GAP) {
    stroke('#7a6040'); strokeWeight(5); line(x, height - 30, x, poleTop);
    strokeWeight(2);                    line(x - 22, wireY,  x + 22, wireY);
    fill('#e8e8e8'); noStroke();
    circle(x - 16, wireY, 5);
    circle(x + 16, wireY, 5);
  }
}

// ── 地面・枕木・レール ────────────────────────────────────
function drawGround() {
  fill('#b8c4d8'); noStroke();
  rect(0, height - 30, width, 30);

  const off = ((trackOffset % TIE_GAP) + TIE_GAP) % TIE_GAP;
  fill('#7a5c1e'); noStroke();
  for (let x = -off; x <= width + TIE_GAP; x += TIE_GAP)
    rect(x - TIE_W / 2, height - 30, TIE_W, TIE_H, 2);

  stroke('#99a4bc'); strokeWeight(4); line(0, height - 12, width, height - 12);
  stroke('#a8b4cc'); strokeWeight(2); line(0, height -  8, width, height -  8);
}

// ── 電車・背景レイヤー（タイヤ・支点フック） ─────────────
function drawTrainBack(tx, ty) {
  push(); translate(tx, ty);

  noStroke(); fill(0, 0, 0, 10);
  ellipse(0, CAR_H / 2 + 24, CAR_W * 0.88, 14);

  const tireY = CAR_H / 2 + 2;
  for (const x of [-CAR_W/2 + 50, -CAR_W/6, CAR_W/6, CAR_W/2 - 50]) {
    fill('#1a1a1a'); noStroke(); circle(x, tireY, 52);
    fill('#c0c5d0'); noStroke(); circle(x, tireY, 32);
    fill('#666');   noStroke(); circle(x, tireY, 12);
  }

  fill('#7888a8'); noStroke();
  circle(HOOK_AX, HOOK_AY, 9);
  circle(HOOK_BX, HOOK_BY, 9);

  pop();
}

// ── 電車・前景レイヤー（スケルトン車体） ─────────────────
function drawTrainFront(tx, ty) {
  push(); translate(tx, ty);
  const W = CAR_W, H = CAR_H;
  const pillar = 16, roofH = 28, floorH = 20;

  // 内装は塗らず、車内のりんご・風船を隠さない
  noFill(); stroke('#5090d0'); strokeWeight(1);
  rect(-W / 2 + pillar, -H / 2 + roofH, W - 2 * pillar, H - roofH - floorH, 3);

  // ルーフバー
  fill('#1b3d8a'); noStroke();
  rect(-W / 2, -H / 2, W, roofH, 14, 14, 0, 0);

  // フロアバー
  fill('#1b3d8a'); noStroke();
  rect(-W / 2, H / 2 - floorH, W, floorH, 0, 0, 14, 14);

  // 左右ピラー
  fill('#1e4499'); noStroke();
  rect(-W / 2,          -H / 2 + roofH, pillar, H - roofH - floorH);
  rect( W / 2 - pillar, -H / 2 + roofH, pillar, H - roofH - floorH);

  // 白帯
  fill(255, 255, 255, 130); noStroke();
  rect(-W / 2, H * 0.22, W, 10, 2);

  // 車体外枠
  noFill(); stroke('#1a4a9a'); strokeWeight(3);
  rect(-W / 2, -H / 2, W, H, 16);

  // ヘッドライト・テールライト
  const goRight = engineDir === 0;
  fill('#fffde0'); stroke('#ddb800'); strokeWeight(2);
  ellipse(goRight ? W/2 - 12 : -W/2 + 12, 0, 22, 16);
  fill('#ff3838'); stroke('#b00'); strokeWeight(2);
  ellipse(goRight ? -W/2 + 12 : W/2 - 12, 0, 18, 14);

  // 排気炎
  if (engineOn) {
    strokeCap(ROUND);
    const ex = -Math.cos(engineDir) * (W / 2 + 5);
    for (let i = 0; i < 5; i++) {
      const len = random(16, 34 + enginePwr * 14);
      stroke(i < 2 ? color(255, 165, 0, 210 - i * 38) : color(255, 55, 0, 172 - i * 38));
      strokeWeight(4.5 - i * 0.7);
      line(ex, (i - 2) * 8, ex - Math.cos(engineDir) * len, (i - 2) * 8);
    }
  }

  pop();
}

// ── りんご ────────────────────────────────────────────────
function drawApple(tx, ty, gx, gy, gMag) {
  const px = tx + HOOK_AX, py = ty + HOOK_AY;
  const bx = px + PEND_L * Math.cos(appleA);
  const by = py + PEND_L * Math.sin(appleA);

  stroke('#8898b8'); strokeWeight(2); line(px, py, bx, by);
  fill('#ff3838'); noStroke(); circle(bx, by, 44);
  fill(255, 90, 90); noStroke(); circle(bx - 5, by - 7, 17);
  stroke('#4a2008'); strokeWeight(2.5); line(bx, by - 22, bx + 5, by - 30);
  fill(70, 130, 40); noStroke(); ellipse(bx + 5, by - 28, 12, 8);

  if (showVectors && gMag > 0.05)
    drawArrow(bx, by, (gx / gMag) * 54, (gy / gMag) * 54, color(60, 120, 255), '見かけの重力');
}

// ── 風船 ─────────────────────────────────────────────────
function drawBalloon(tx, ty, gx, gy, gMag) {
  const px = tx + HOOK_BX, py = ty + HOOK_BY;
  const bx = px + PEND_L * Math.cos(ballA);
  const by = py + PEND_L * Math.sin(ballA);

  stroke('#8898b8'); strokeWeight(2); line(px, py, bx, by);
  fill('#ffcc00'); noStroke(); circle(bx, by, 58);
  fill('#ffe05a'); noStroke(); circle(bx - 10, by - 12, 22);
  fill('#c88a00'); noStroke(); triangle(bx - 5, by + 29, bx + 5, by + 29, bx, by + 40);

  if (showVectors && gMag > 0.05)
    drawArrow(bx, by, -(gx / gMag) * 54, -(gy / gMag) * 54, color(30, 185, 60), '見かけの浮力');
}

// ── 矢印 ─────────────────────────────────────────────────
function drawArrow(x0, y0, vx, vy, col, lbl) {
  if (Math.sqrt(vx * vx + vy * vy) < 3) return;
  push();
  translate(x0, y0);
  const ang = Math.atan2(vy, vx);
  stroke(col); strokeWeight(3.5); fill(col);
  line(0, 0, vx, vy);
  push(); translate(vx, vy); rotate(ang);
  triangle(0, 0, -10, -5, -10, 5);
  pop();
  if (lbl) {
    noStroke(); fill(col);
    textSize(12); textAlign(CENTER, CENTER); textStyle(BOLD);
    text(lbl, vx * 0.5, vy * 0.5 - 14);
  }
  pop();
}

// ── 情報パネル ────────────────────────────────────────────
function drawInfo(gMag) {
  fill(255, 255, 255, 220); stroke('#c0c8e0'); strokeWeight(1.5);
  rectMode(CORNER);
  rect(12, 12, 200, 90, 12);

  noStroke(); fill('#2a3a6a');
  textSize(12); textAlign(LEFT, TOP); textStyle(BOLD);
  text('📊 加速度・速度', 22, 20);

  fill('#4a5680'); textStyle(NORMAL); textSize(13);
  text('加速: a = ' + (smoothAx / GRAV).toFixed(2) + ' g', 22, 38);
  text('速度: v = ' + nf(abs(carVx), 1, 1) + ' px/f',      22, 56);

  textSize(11);
  if (engineOn)              { fill('#58cc02'); textStyle(BOLD);   text('🚀 エンジン稼働中',    22, 76); }
  else if (abs(carVx) > 0.3) { fill('#4a90e2'); textStyle(NORMAL); text('💨 等速走行中 (a≈0)', 22, 76); }
  else                       { fill('#aaa');    textStyle(NORMAL); text('⏸ 停車中',            22, 76); }
}
