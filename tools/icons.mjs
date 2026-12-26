// Original minimalist fasting dial icon for Fasting Clock.
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function u32(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}

function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([u32(data.length), input, u32(crc32(input))]);
}

function blend(bg, fg, alpha) {
  const a = Math.max(0, Math.min(1, alpha));
  return [
    Math.round(bg[0] * (1 - a) + fg[0] * a),
    Math.round(bg[1] * (1 - a) + fg[1] * a),
    Math.round(bg[2] * (1 - a) + fg[2] * a)
  ];
}

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function renderIcon(size) {
  const bg = [0x2f, 0x5d, 0x4f];       // Deep sage green
  const track = [0x4c, 0x76, 0x69];    // Softened sage track
  const ink = [0xf6, 0xf4, 0xee];      // Warm paper dial arc
  const dot = [0xd6, 0x9b, 0x68];      // Warm terracotta marker (eating window / goal)

  const cx = size / 2;
  const cy = size / 2;
  const radius = size * 0.30;
  const thickness = size * 0.072;
  const halfT = thickness / 2;
  const aa = Math.max(1.0, size / 128);

  // 16:8 dial: 240 deg fasting arc starting at 12 o'clock (-PI/2) clockwise
  const startAngle = -Math.PI / 2;
  const arcSpan = (16 / 24) * Math.PI * 2;
  const endAngle = startAngle + arcSpan;
  const capRadius = halfT;

  const startCapX = cx + Math.cos(startAngle) * radius;
  const startCapY = cy + Math.sin(startAngle) * radius;
  const endCapX = cx + Math.cos(endAngle) * radius;
  const endCapY = cy + Math.sin(endAngle) * radius;

  // Marker dot centered in the 8h eating window (midway between endAngle and startAngle+2PI)
  const dotAngle = endAngle + (Math.PI * 2 - arcSpan) / 2;
  const dotX = cx + Math.cos(dotAngle) * radius;
  const dotY = cy + Math.sin(dotAngle) * radius;
  const dotR = size * 0.044;

  // Minimalist dial hand pointing to 12 o'clock inside the ring
  const handTopY = cy - radius * 0.44;
  const handBottomY = cy;
  const handHalfW = size * 0.022;

  const data = Buffer.alloc((size * 3 + 1) * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      const dx = px - cx;
      const dy = py - cy;
      const dist = Math.hypot(dx, dy);
      const ringDist = Math.abs(dist - radius);

      let color = bg;

      // Subtle full circular track
      const trackAlpha = clamp01((halfT - ringDist) / aa + 0.5);
      if (trackAlpha > 0) color = blend(color, track, trackAlpha);

      // Determine clockwise angle offset from 12 o'clock [0, 2PI)
      let rel = Math.atan2(dy, dx) - startAngle;
      while (rel < 0) rel += Math.PI * 2;
      while (rel >= Math.PI * 2) rel -= Math.PI * 2;

      // 16:8 solid warm-paper arc with rounded caps
      let arcAlpha = 0;
      if (rel <= arcSpan) {
        arcAlpha = clamp01((halfT - ringDist) / aa + 0.5);
      }
      const dStart = Math.hypot(px - startCapX, py - startCapY);
      const dEnd = Math.hypot(px - endCapX, py - endCapY);
      arcAlpha = Math.max(
        arcAlpha,
        clamp01((capRadius - dStart) / aa + 0.5),
        clamp01((capRadius - dEnd) / aa + 0.5)
      );
      if (arcAlpha > 0) color = blend(color, ink, arcAlpha);

      // Terracotta eating-window dot
      const dDot = Math.hypot(px - dotX, py - dotY);
      const dotAlpha = clamp01((dotR - dDot) / aa + 0.5);
      if (dotAlpha > 0) color = blend(color, dot, dotAlpha);

      // Tiny inner clock hand + center pivot (reads clearly as a clock at 18px-512px)
      const clampedHandY = Math.max(handTopY, Math.min(handBottomY, py));
      const dHand = Math.hypot(px - cx, py - clampedHandY);
      const handAlpha = clamp01((handHalfW - dHand) / aa + 0.5);
      if (handAlpha > 0) color = blend(color, ink, handAlpha);

      const dPivot = Math.hypot(dx, dy);
      const pivotAlpha = clamp01((size * 0.036 - dPivot) / aa + 0.5);
      if (pivotAlpha > 0) color = blend(color, ink, pivotAlpha);

      const off = y * (size * 3 + 1) + 1 + x * 3;
      data[off] = color[0];
      data[off + 1] = color[1];
      data[off + 2] = color[2];
    }
  }

  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([u32(size), u32(size), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data)),
    chunk('IEND', Buffer.alloc(0))
  ]);
}

mkdirSync('icons', { recursive: true });
for (const size of [180, 192, 512]) {
  writeFileSync('icons/app-' + size + '.png', renderIcon(size));
}
console.log('Generated fasting-clock icons (180, 192, 512).');
