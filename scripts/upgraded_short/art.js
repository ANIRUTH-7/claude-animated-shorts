// Original motion-manga artwork, drawn locally on a canvas and used as alpha-cut
// sprites in the Three.js village. Design space is 600 x 1000; the canvas is
// rendered at 1.5x so close-ups keep clean ink edges.
const INK = '#241726';
const TAU = Math.PI * 2;
const palettes = {
  boruto: { jacket: '#304c68', pants: '#263c55', boots: '#171826', hair: '#f2c65d', hairShade: '#c98b3e', skin: '#ffdfbd', skinShade: '#d99183', accent: '#ef8045' },
  naruto: { jacket: '#ed8a3e', pants: '#344d70', boots: '#1b1b29', hair: '#f4c55e', hairShade: '#cf8b3d', skin: '#ffdfbd', skinShade: '#d99183', accent: '#f4c55e' },
  kawaki: { jacket: '#4b4263', pants: '#302d46', boots: '#171826', hair: '#dedde8', hairShade: '#9296b0', skin: '#f4d3bd', skinShade: '#c98e8c', accent: '#67d9e8' },
  sarada: { jacket: '#416b91', pants: '#2d4265', boots: '#1b1b29', hair: '#6b9fc4', hairShade: '#41678e', skin: '#ffdfbd', skinShade: '#d99183', accent: '#e34b62' },
  hinata: { jacket: '#7c6aa5', pants: '#454165', boots: '#1b1b29', hair: '#6b9fc4', hairShade: '#41678e', skin: '#ffdfbd', skinShade: '#d99183', accent: '#e34b62' },
  child: { jacket: '#596273', pants: '#3c4355', boots: '#191a27', hair: '#343044', hairShade: '#211f31', skin: '#f4d3bd', skinShade: '#c98e8c', accent: '#8b98a8' },
  shinobi: { jacket: '#454b59', pants: '#303542', boots: '#151622', hair: '#302c3e', hairShade: '#1d1b2a', skin: '#e9c3aa', skinShade: '#b87e7d', accent: '#77808e' },
  mage: { jacket: '#59416f', pants: '#302b43', boots: '#171826', hair: '#b8b4c9', hairShade: '#77718e', skin: '#e9c3aa', skinShade: '#b87e7d', accent: '#67e5ef' },
};

function poly(ctx, points, fill, lw = 7, stroke = INK) {
  ctx.beginPath(); points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (lw) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.stroke(); }
}
function ellipse(ctx, x, y, rx, ry, fill, lw = 6, rotation = 0) {
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rotation, 0, TAU);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (lw) { ctx.strokeStyle = INK; ctx.lineWidth = lw; ctx.stroke(); }
}
function stroke(ctx, points, color, width, outline = false) {
  ctx.beginPath(); points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (outline) { ctx.strokeStyle = INK; ctx.lineWidth = width + 10; ctx.stroke(); }
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke();
}
function limb(ctx, points, color, width = 29) {
  stroke(ctx, points, color, width, true);
  // A narrow painted highlight keeps the limbs from reading as flat sticks.
  ctx.beginPath(); points.forEach(([x, y], i) => i ? ctx.lineTo(x - 3, y - 3) : ctx.moveTo(x - 3, y - 3));
  ctx.strokeStyle = 'rgba(255,255,255,.10)'; ctx.lineWidth = 5; ctx.stroke();
}
function headPath(ctx) {
  ctx.beginPath(); ctx.moveTo(300, 145);
  ctx.bezierCurveTo(385, 143, 425, 215, 420, 315);
  ctx.bezierCurveTo(416, 395, 366, 447, 300, 460);
  ctx.bezierCurveTo(234, 447, 184, 395, 180, 315);
  ctx.bezierCurveTo(175, 215, 215, 143, 300, 145); ctx.closePath();
}
function hairBack(ctx, kind, c) {
  if (kind === 'sarada' || kind === 'hinata') {
    poly(ctx, [[365, 185], [438, 154], [485, 195], [493, 300], [462, 425], [418, 390], [438, 275]], c.hair, 8);
    ellipse(ctx, 465, 205, 42, 58, c.hair, 7, -.35);
  } else if (kind === 'kawaki') {
    poly(ctx, [[190, 210], [155, 355], [175, 515], [225, 455], [215, 300]], c.hair, 8);
    poly(ctx, [[410, 210], [445, 355], [425, 515], [375, 455], [385, 300]], c.hair, 8);
  } else if (kind === 'shinobi' || kind === 'child') {
    poly(ctx, [[175, 235], [160, 390], [205, 485], [395, 485], [440, 390], [425, 235]], c.hair, 9);
  } else {
    poly(ctx, [[185, 235], [175, 165], [215, 185], [230, 105], [270, 160], [305, 70], [335, 155], [390, 105], [385, 185], [430, 165], [415, 250]], c.hair, 8);
  }
}
function hairFront(ctx, kind, c) {
  if (kind === 'shinobi' || kind === 'child') {
    // Hood and a small dark fringe.
    poly(ctx, [[180, 275], [185, 185], [240, 135], [360, 135], [415, 185], [420, 275], [385, 235], [350, 260], [300, 220], [250, 260], [215, 235]], c.hair, 8);
    return;
  }
  if (kind === 'sarada' || kind === 'hinata') {
    poly(ctx, [[180, 280], [188, 195], [235, 145], [300, 135], [365, 150], [412, 205], [420, 280], [385, 240], [355, 275], [320, 225], [285, 270], [245, 230], [215, 275]], c.hair, 8);
    poly(ctx, [[185, 260], [155, 390], [195, 440], [220, 335]], c.hair, 7);
    poly(ctx, [[415, 260], [445, 390], [405, 440], [380, 335]], c.hair, 7);
    return;
  }
  if (kind === 'kawaki') {
    poly(ctx, [[180, 280], [185, 190], [240, 140], [300, 130], [365, 145], [415, 200], [420, 280], [385, 235], [350, 275], [315, 220], [280, 270], [240, 225], [210, 280]], c.hair, 8);
    // Uneven silver locks, longer on one side.
    poly(ctx, [[195, 220], [160, 355], [190, 475], [225, 420], [215, 275]], c.hair, 7);
    poly(ctx, [[405, 220], [440, 355], [410, 475], [375, 420], [385, 275]], c.hair, 7);
    return;
  }
  // Blond spiky silhouette: overlapping, asymmetric locks rather than a crown.
  const locks = [
    [[190, 235], [155, 145], [225, 180], [240, 245]],
    [[220, 190], [215, 75], [270, 155], [275, 220]],
    [[265, 165], [300, 45], [330, 155], [330, 220]],
    [[320, 160], [385, 70], [370, 175], [365, 225]],
    [[365, 190], [435, 130], [405, 235], [385, 250]],
  ];
  locks.forEach((pts, i) => poly(ctx, pts, i % 2 ? c.hair : c.hairShade, 7));
  poly(ctx, [[180, 280], [188, 195], [235, 145], [300, 135], [365, 150], [412, 205], [420, 280], [385, 240], [355, 275], [320, 225], [285, 270], [245, 230], [215, 275]], c.hair, 8);
  stroke(ctx, [[230, 180], [255, 155], [275, 160]], c.hairShade, 6);
  stroke(ctx, [[340, 165], [365, 180], [385, 205]], c.hairShade, 6);
}
function drawEye(ctx, x, y, side, c, kind, expr) {
  const shock = expr === 'shock', pained = expr === 'pained';
  if (pained) {
    stroke(ctx, [[x - 25, y], [x, y - 8], [x + 25, y]], INK, 7);
    return;
  }
  const rx = shock ? 29 : 27, ry = shock ?  thirty(30) : 22;
  ctx.beginPath(); ctx.moveTo(x - rx, y); ctx.quadraticCurveTo(x, y - ry - 8, x + rx, y); ctx.quadraticCurveTo(x, y + ry, x - rx, y); ctx.closePath();
  ctx.fillStyle = '#fff8e9'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.stroke();
  const iris = kind === 'sarada' || kind === 'hinata' ? c.accent : kind === 'kawaki' ? c.accent : kind === 'naruto' || kind === 'boruto' ? '#9a6838' : '#2c3d5a';
  ellipse(ctx, x + side * 2, y + 1, shock ? 8 : 11, shock ? 11 : 15, iris, 0);
  ellipse(ctx, x + side * 2, y + 2, 5, 9, INK, 0);
  ellipse(ctx, x - 4, y - 6, 4, 5, '#ffffff', 0);
  if (kind === 'sarada' || kind === 'hinata') {
    ctx.beginPath(); ctx.arc(x + side * 2, y + 1, 17, 0, TAU); ctx.strokeStyle = c.accent; ctx.lineWidth = 4; ctx.stroke();
  }
  // Lidded upper line gives the stern expression.
  if (!shock) stroke(ctx, [[x - 27, y - 5], [x + 27, y - 10 - side * 2]], INK, 6);
}
function thirty(n) { return n; }
function drawFace(ctx, kind, c, expr) {
  const shock = expr === 'shock';
  drawEye(ctx, 250, 315, -1, c, kind, expr);
  drawEye(ctx, 350, 315, 1, c, kind, expr);
  if (!shock) {
    stroke(ctx, [[218, 275], [250, 265], [278, 273]], INK, 7);
    stroke(ctx, [[322, 273], [350, 265], [382, 275]], INK, 7);
  } else {
    stroke(ctx, [[218, 265], [250, 250], [278, 258]], INK, 6);
    stroke(ctx, [[322, 258], [350, 250], [382, 265]], INK, 6);
  }
  stroke(ctx, [[300, 337], [292, 350], [305, 352]], c.skinShade, 4);
  if (shock) ellipse(ctx, 300, 392, 16, 22, '#6b2938', 5);
  else if (expr === 'grin' || expr === 'smile') {
    ctx.beginPath(); ctx.moveTo(270, 385); ctx.quadraticCurveTo(300, 410, 330, 385); ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.stroke();
  } else {
    ctx.beginPath(); ctx.moveTo(275, 395); ctx.quadraticCurveTo(300, 378, 325, 395); ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.stroke();
  }
  if (kind === 'boruto') {
    stroke(ctx, [[365, 333], [350, 390]], '#d94b52', 6);
    stroke(ctx, [[372, 340], [360, 380]], '#f58a85', 2.5);
  }
  if (kind === 'naruto') for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
    stroke(ctx, [[300 + side * 28, 360 + i * 10], [300 + side * 72, 350 + i * 13]], INK, 2.5);
  }
}
function headband(ctx, kind) {
  if (kind !== 'boruto' && kind !== 'naruto') return;
  poly(ctx, [[187, 238], [413, 238], [413, 270], [187, 270]], '#292735', 6);
  poly(ctx, [[274, 235], [326, 235], [326, 273], [274, 273]], '#aeb9c1', 4);
  ellipse(ctx, 300, 254, 7, 7, '#35404c', 0);
  stroke(ctx, [[300, 247], [300, 261]], '#d5dee0', 2);
}
function drawTorso(ctx, kind, c) {
  const grad = ctx.createLinearGradient(190, 450, 410, 710);
  grad.addColorStop(0, c.jacket); grad.addColorStop(.58, c.jacket); grad.addColorStop(1, '#202b43');
  ctx.beginPath(); ctx.moveTo(220, 450); ctx.quadraticCurveTo(300, 425, 380, 450);
  ctx.lineTo(365, 700); ctx.quadraticCurveTo(300, 725, 235, 700); ctx.closePath();
  ctx.fillStyle = grad; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 8; ctx.stroke();
  ctx.save(); ctx.clip();
  ctx.fillStyle = 'rgba(20,20,40,.18)'; ctx.beginPath(); ctx.moveTo(190, 450); ctx.lineTo(260, 450); ctx.lineTo(245, 710); ctx.lineTo(190, 710); ctx.closePath(); ctx.fill();
  stroke(ctx, [[300, 470], [300, 675]], 'rgba(15,20,35,.45)', 4);
  for (let i = 0; i < 3; i++) ellipse(ctx, 320, 505 + i * 48, 4, 4, '#b5b6c0', 0);
  ctx.restore();
  poly(ctx, [[235, 675], [365, 675], [365, 710], [235, 710]], '#242638', 6);
  poly(ctx, [[282, 680], [318, 680], [318, 705], [282, 705]], '#d5b76a', 4);
}
function drawScarf(ctx, kind, c, front = true) {
  if (kind !== 'boruto' && kind !== 'child') return;
  if (!front) {
    poly(ctx, [[335, 430], [405, 475], [455, 610], [405, 630], [350, 500]], c.accent, 7);
    return;
  }
  poly(ctx, [[220, 435], [380, 435], [390, 470], [210, 470]], c.accent, 7);
  poly(ctx, [[350, 458], [410, 490], [445, 585], [400, 600], [355, 500]], c.accent, 6);
  stroke(ctx, [[225, 450], [375, 450]], 'rgba(255,220,160,.45)', 4);
}
function drawArm(ctx, points, c, hand = true) {
  limb(ctx, points, c.jacket, 30);
  if (hand) {
    const [x, y] = points[points.length - 1]; ellipse(ctx, x, y, 18, 18, c.skin, 6);
    stroke(ctx, [[x - 10, y - 8], [x + 8, y - 10]], c.skinShade, 3);
  }
}
function armPoints(pose, time) {
  const q = Math.sin(time * 7);
  if (pose === 'run') return {
    back: [[220, 480], [175, 555], [135 + q * 25, 640]],
    front: [[380, 480], [425, 550], [460 - q * 25, 630]],
  };
  if (pose === 'cast') return {
    back: [[220, 480], [160, 430], [115, 325]],
    front: [[380, 480], [440, 430], [485, 325]],
  };
  if (pose === 'sword' || pose === 'attack') return {
    back: [[220, 480], [175, 585], [190, 690]],
    front: pose === 'attack' ? [[380, 480], [465, 435], [520, 360]] : [[380, 480], [440, 400], [455, 320]],
  };
  return {
    back: [[220, 480], [175, 585], [185, 690]],
    front: [[380, 480], [425, 585], [415, 690]],
  };
}
function drawSword(ctx, pose, front = true) {
  if (pose === 'sword' || pose === 'attack') {
    const hand = pose === 'attack' ? [520, 360] : [455, 320];
    const tip = pose === 'attack' ? [585, 185] : [545, 75];
    stroke(ctx, [[hand[0] - 20, hand[1] + 65], hand], '#6b432e', 18, true);
    stroke(ctx, [hand, tip], '#d7e1e5', 13, true);
    stroke(ctx, [[hand[0] + 3, hand[1] - 5], [tip[0] - 2, tip[1] + 8]], '#ffffff', 3);
    const gx = hand[0] - 4, gy = hand[1] + 4;
    stroke(ctx, [[gx - 22, gy - 8], [gx + 22, gy + 8]], '#d5b76a', 9, true);
  } else if (front) {
    // Sheathed sword at the hip.
    stroke(ctx, [[250, 690], [165, 500]], '#c5d0d5', 12, true);
    stroke(ctx, [[245, 700], [220, 645]], '#6b432e', 17, true);
  }
}
function drawLegs(ctx, kind, c, pose, time) {
  const q = Math.sin(time * 7);
  let left, right;
  if (pose === 'run') {
    left = [[265, 690], [240 + q * 20, 795], [215 + q * 50, 930 - Math.max(0, q) * 65]];
    right = [[335, 690], [360 - q * 20, 795], [385 - q * 50, 930 - Math.max(0, -q) * 65]];
  } else if (pose === 'sword' || pose === 'attack' || pose === 'cast') {
    left = [[265, 690], [235, 810], [215, 940]];
    right = [[335, 690], [370, 810], [395, 940]];
  } else {
    left = [[265, 690], [255, 810], [245, 940]];
    right = [[335, 690], [345, 810], [355, 940]];
  }
  limb(ctx, left, c.pants, 35); limb(ctx, right, c.pants, 35);
  for (const pts of [left, right]) {
    const [x, y] = pts[pts.length - 1];
    poly(ctx, [[x - 20, y - 12], [x + 20, y - 12], [x + 34, y + 8], [x - 25, y + 8]], c.boots, 7);
  }
}
function drawHuman(ctx, kind, pose, time, expression) {
  const c = palettes[kind] || palettes.boruto;
  const expr = expression || (pose === 'cast' || pose === 'sword' || pose === 'attack' ? 'stern' : kind === 'child' ? 'nervous' : 'neutral');
  drawLegs(ctx, kind, c, pose, time);
  const arms = armPoints(pose, time);
  ctx.save();
  const lean = pose === 'run' ? -.075 : pose === 'attack' ? .07 : pose === 'cast' ? -.025 : 0;
  ctx.translate(300, 700); ctx.rotate(lean); ctx.translate(-300, -700);
  drawScarf(ctx, kind, c, false);
  hairBack(ctx, kind, c);
  drawArm(ctx, arms.back, c);
  if (kind === 'boruto' || kind === 'shinobi') drawSword(ctx, pose, false);
  drawTorso(ctx, kind, c);
  drawArm(ctx, arms.front, c);
  // Neck and head.
  poly(ctx, [[265, 425], [335, 425], [335, 475], [265, 475]], c.skin, 7);
  headPath(ctx);
  const skinGrad = ctx.createLinearGradient(190, 160, 410, 450);
  skinGrad.addColorStop(0, '#fff0d4'); skinGrad.addColorStop(.55, c.skin); skinGrad.addColorStop(1, c.skinShade);
  ctx.fillStyle = skinGrad; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 9; ctx.stroke();
  ctx.save(); headPath(ctx); ctx.clip();
  ctx.fillStyle = 'rgba(177,94,105,.14)'; ctx.beginPath(); ctx.moveTo(365, 160); ctx.lineTo(440, 180); ctx.lineTo(440, 450); ctx.lineTo(340, 450); ctx.closePath(); ctx.fill();
  ctx.restore();
  hairFront(ctx, kind, c);
  if (kind === 'shinobi') {
    poly(ctx, [[195, 355], [405, 355], [375, 445], [225, 445]], '#303542', 7);
    stroke(ctx, [[220, 375], [380, 375]], '#77808e', 4);
  }
  headband(ctx, kind);
  drawFace(ctx, kind, c, expr);
  drawScarf(ctx, kind, c, true);
  if (kind === 'boruto' || kind === 'shinobi') drawSword(ctx, pose, true);
  if (kind === 'mage') {
    stroke(ctx, [[485, 325], [510, 900]], '#8b765e', 15, true);
    ellipse(ctx, 485, 300,  thirty(30), thirty(30), c.accent, 7);
    ctx.beginPath(); ctx.arc(485, 300, 48, 0, TAU); ctx.strokeStyle = c.accent; ctx.lineWidth = 5; ctx.stroke();
  }
  ctx.restore();
}
function drawCreature(ctx, time) {
  const q = Math.sin(time * 3) * 10;
  // Tendrils behind the body.
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * TAU, x = 300 + Math.cos(a) * 150, y = 460 + Math.sin(a) * 150;
    stroke(ctx, [[300 + Math.cos(a) * 70, 460 + Math.sin(a) * 70], [x, y], [x + Math.cos(a) * 80, y + Math.sin(a) * 80 + q]], '#211b31', 24, true);
  }
  const body = ctx.createRadialGradient(260, 300, 30, 300, 460, 260);
  body.addColorStop(0, '#51405f'); body.addColorStop(.45, '#2b223b'); body.addColorStop(1, '#15121f');
  ctx.beginPath(); ctx.moveTo(300, 190); ctx.bezierCurveTo(430, 170, 480, 330, 445, 480); ctx.bezierCurveTo(420, 610, 350, 690, 300, 700); ctx.bezierCurveTo(230, 680, 160, 590, 155, 460); ctx.bezierCurveTo(145, 320, 190, 200, 300, 190); ctx.closePath();
  ctx.fillStyle = body; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 10; ctx.stroke();
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * TAU, x = 300 + Math.cos(a) * 175, y = 440 + Math.sin(a) * 205;
    poly(ctx, [[x - 20, y + 15], [x + Math.cos(a) * 75, y + Math.sin(a) * 75], [x + 22, y - 12]], '#211b31', 6);
  }
  for (const [x, y, r] of [[235, 370,  thirty(30)], [365, 370, thirty(30)], [300, 500, 24]]) {
    ellipse(ctx, x, y, r, r * .65, '#ff334f', 5);
    ellipse(ctx, x, y, r * .35, r * .55, '#fff0d0', 0);
  }
  stroke(ctx, [[245, 580], [300, 550], [355, 580]], '#ff334f', 8);
}

export function drawCharacter(canvas, kind = 'boruto', pose = 'idle', time = 0, expression) {
  const ctx = canvas.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height);
  const sx = canvas.width / 600, sy = canvas.height / 1000; ctx.setTransform(sx, 0, 0, sy, 0, 0);
  if (kind === 'creature') drawCreature(ctx, time); else drawHuman(ctx, kind, pose, time, expression);
  return canvas;
}
