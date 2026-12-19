// aircraft.js — the Brasswing herself, drawn big in chase view: wide
// teal-and-brass wings with roundels, a riveted copper fuselage, glass
// cockpit with the pilot's scarf streaming, steam pipes, blinking
// navigation lamps and a blurred propeller disc at the nose.

function poly(ctx, pts, fill) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function ellipse(ctx, x, y, rx, ry, fill, rot = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

export function drawAircraft(ctx, cx, cy, s, f, t) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(f.roll * 0.92);
  ctx.scale(s, s);
  const bob = Math.sin(t * 2.1) * 2.2;
  ctx.translate(0, bob - f.pitch * 46);
  const squash = 1 - Math.abs(f.pitch) * 0.22;
  ctx.scale(1, squash);

  // ---- propeller blur disc at the nose (far end of the fuselage)
  const propY = -120;
  const blur = ctx.createRadialGradient(0, propY, 4, 0, propY, 96);
  blur.addColorStop(0, 'rgba(255,236,200,0.16)');
  blur.addColorStop(0.72, 'rgba(240,214,170,0.26)');
  blur.addColorStop(0.94, 'rgba(255,244,214,0.52)');
  blur.addColorStop(1, 'rgba(255,244,214,0)');
  ellipse(ctx, 0, propY, 98, 27, blur);
  ctx.strokeStyle = 'rgba(255,240,205,0.5)';
  ctx.lineWidth = 2.4;
  for (let i = 0; i < 3; i++) {
    const a = f.propAngle + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.ellipse(0, propY, 92, 25, 0, a, a + 0.85);
    ctx.stroke();
  }

  // ---- main wings: broad, swept, teal canvas over brass ribs
  for (const side of [-1, 1]) {
    const tipX = side * 384;
    const wingGrad = ctx.createLinearGradient(0, 0, tipX, 0);
    wingGrad.addColorStop(0, '#1d6f6a');
    wingGrad.addColorStop(0.55, '#2a9184');
    wingGrad.addColorStop(1, '#57b8a2');
    poly(ctx, [
      [side * 24, -40], [side * 215, -26], [tipX, -2], [side * 392, 20],
      [side * 225, 32], [side * 28, 38],
    ], wingGrad);
    // cream cheatline + rib stitching
    poly(ctx, [
      [side * 58, -31], [side * 225, -17], [side * 364, 4], [side * 366, 15],
      [side * 225, -5], [side * 58, -19],
    ], 'rgba(255,232,190,0.85)');
    ctx.strokeStyle = 'rgba(10,52,50,0.35)';
    ctx.lineWidth = 1.6;
    for (let i = 1; i <= 7; i++) {
      const x = side * (46 + i * 44);
      ctx.beginPath();
      ctx.moveTo(x, -37 + i * 4.6);
      ctx.lineTo(x + side * 6, 34 - i * 1.1);
      ctx.stroke();
    }
    // aileron hinge line
    ctx.strokeStyle = 'rgba(8,44,44,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(side * 212, 16);
    ctx.lineTo(side * 380, 17);
    ctx.stroke();
    // roundel: brass ring, cream field, teal star-gear
    const rx = side * 278, ry = -2;
    ellipse(ctx, rx, ry, 30, 21, '#c9973f');
    ellipse(ctx, rx, ry, 24, 16.5, '#f6e7c8');
    ellipse(ctx, rx, ry, 13, 9.5, '#1d6f6a');
    ellipse(ctx, rx, ry, 5, 4, '#e8b64c');
    // wingtip navigation lamp (port red, starboard green), blinking
    const blink = (Math.sin(t * 4.4) > 0.25) ? 1 : 0.25;
    const lamp = side < 0 ? `rgba(255,64,52,${blink})` : `rgba(64,255,140,${blink})`;
    const glow = ctx.createRadialGradient(side * 388, 10, 1, side * 388, 10, 26);
    glow.addColorStop(0, lamp);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ellipse(ctx, side * 388, 10, 26, 18, glow);
    ellipse(ctx, side * 388, 10, 4.5, 3.5, lamp);
  }

  // ---- tailplane + fin
  for (const side of [-1, 1]) {
    const tailGrad = ctx.createLinearGradient(0, 0, side * 150, 0);
    tailGrad.addColorStop(0, '#1a5f5b');
    tailGrad.addColorStop(1, '#3d9c8a');
    poly(ctx, [
      [side * 12, 72], [side * 132, 84], [side * 150, 100], [side * 124, 112], [side * 14, 106],
    ], tailGrad);
    poly(ctx, [[side * 98, 88], [side * 144, 96], [side * 142, 106], [side * 98, 102]], 'rgba(255,232,190,0.8)');
  }
  const finGrad = ctx.createLinearGradient(0, 30, 0, 128);
  finGrad.addColorStop(0, '#e8b64c');
  finGrad.addColorStop(1, '#9a6a24');
  poly(ctx, [[-6, 114], [-8, 48], [0, 26], [9, 48], [7, 114]], finGrad);
  ellipse(ctx, 0, 66, 8, 12, '#173f4a');
  ctx.fillStyle = '#ffe9b8';
  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('A', 0, 72);

  // ---- fuselage: riveted copper-brass, nose far, tail near
  const body = ctx.createLinearGradient(-46, 0, 46, 0);
  body.addColorStop(0, '#7c4a1e');
  body.addColorStop(0.28, '#c98a3d');
  body.addColorStop(0.5, '#f0c06a');
  body.addColorStop(0.74, '#c98a3d');
  body.addColorStop(1, '#6e3f18');
  ctx.beginPath();
  ctx.moveTo(0, -124);
  ctx.bezierCurveTo(25, -118, 37, -80, 38, -28);
  ctx.bezierCurveTo(39, 24, 28, 78, 15, 114);
  ctx.lineTo(-15, 114);
  ctx.bezierCurveTo(-28, 78, -39, 24, -38, -28);
  ctx.bezierCurveTo(-37, -80, -25, -118, 0, -124);
  ctx.closePath();
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = 'rgba(74,40,10,0.65)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // panel rings + rivets
  ctx.strokeStyle = 'rgba(90,50,14,0.5)';
  ctx.lineWidth = 1.6;
  for (const [y, w] of [[-90, 31], [-54, 37], [28, 38], [68, 29], [96, 21]]) {
    ctx.beginPath();
    ctx.ellipse(0, y, w, 9, 0, 0.15, Math.PI - 0.15);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,226,160,0.85)';
    for (let i = -4; i <= 4; i++) {
      ellipse(ctx, i * (w / 4.6), y + 6 - Math.abs(i) * 0.8, 1.7, 1.7, 'rgba(255,226,160,0.85)');
    }
  }
  // spine stripe
  poly(ctx, [[-5, -110], [5, -110], [3.4, 110], [-3.4, 110]], 'rgba(23,63,74,0.55)');

  // ---- engine cowling + spinner
  ellipse(ctx, 0, -110, 26, 17, '#8a5a22');
  ellipse(ctx, 0, -114, 20, 13, '#d9a84e');
  ellipse(ctx, 0, -120, 9, 7, '#f4d488');
  ellipse(ctx, 0, -122, 4, 3.4, '#fff3d0');

  // ---- steam pipes along the flanks
  for (const side of [-1, 1]) {
    ctx.strokeStyle = '#5d3a14';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(side * 34, -88);
    ctx.bezierCurveTo(side * 50, -40, side * 48, 26, side * 34, 78);
    ctx.stroke();
    ctx.strokeStyle = '#d9a84e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(side * 33, -88);
    ctx.bezierCurveTo(side * 48, -40, side * 46, 26, side * 33, 78);
    ctx.stroke();
    for (const y of [-52, -6, 42]) ellipse(ctx, side * 47, y, 5, 5, '#8a5a22');
  }

  // ---- cockpit: glass dome, pilot, streaming scarf
  const glass = ctx.createLinearGradient(-26, -66, 26, 6);
  glass.addColorStop(0, '#bfeaf2');
  glass.addColorStop(0.45, '#4d93a8');
  glass.addColorStop(1, '#173f4a');
  ctx.beginPath();
  ctx.ellipse(0, -28, 21, 36, 0, 0, Math.PI * 2);
  ctx.fillStyle = glass;
  ctx.fill();
  ctx.strokeStyle = '#6e4517';
  ctx.lineWidth = 3.4;
  ctx.stroke();
  // pilot silhouette + goggles strap
  ellipse(ctx, 0, -32, 9, 11, '#2a1c10');
  ellipse(ctx, 0, -38, 9.5, 6, '#4a2e16');
  ctx.strokeStyle = 'rgba(255,240,200,0.9)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-9, -36); ctx.lineTo(9, -36);
  ctx.stroke();
  // scarf fluttering behind the cockpit
  ctx.fillStyle = '#c0392b';
  ctx.beginPath();
  const wave = Math.sin(t * 11) * 5;
  ctx.moveTo(6, -22);
  ctx.quadraticCurveTo(30, -14 + wave, 44, 4 + wave * 1.6);
  ctx.quadraticCurveTo(28, 8 + wave, 10, 2);
  ctx.closePath();
  ctx.fill();
  // glass highlight
  ctx.beginPath();
  ctx.ellipse(-8, -48, 6, 16, 0.35, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.38)';
  ctx.fill();
  // canopy frame bars
  ctx.strokeStyle = 'rgba(60,36,10,0.8)';
  ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(-20, -28); ctx.lineTo(20, -28); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, -64); ctx.lineTo(0, 8); ctx.stroke();

  // ---- wing struts
  ctx.strokeStyle = 'rgba(70,42,12,0.85)';
  ctx.lineWidth = 3.4;
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(side * 30, 34); ctx.lineTo(side * 150, 30); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(side * 30, -8); ctx.lineTo(side * 150, 8); ctx.stroke();
  }

  // ---- landing gear (when down): struts, spatted wheels
  if (f.gear) {
    for (const side of [-1, 1]) {
      ctx.strokeStyle = '#4a2e10';
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(side * 66, 40); ctx.lineTo(side * 92, 92); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(side * 34, 52); ctx.lineTo(side * 92, 92); ctx.stroke();
      ellipse(ctx, side * 96, 102, 17, 22, '#8a5a22');
      ellipse(ctx, side * 96, 106, 12, 17, '#1c1410');
      ellipse(ctx, side * 96, 106, 5, 7, '#d9a84e');
    }
    ctx.strokeStyle = '#4a2e10';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(0, 118); ctx.lineTo(0, 140); ctx.stroke();
    ellipse(ctx, 0, 146, 7, 9, '#1c1410');
  }

  // warm rim light from the sunset on the upper surfaces
  ctx.beginPath();
  ctx.ellipse(0, -28, 38, 96, 0, Math.PI * 1.08, Math.PI * 1.62);
  ctx.strokeStyle = 'rgba(255,190,110,0.55)';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.restore();
}
