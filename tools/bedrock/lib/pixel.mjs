export function rgba(r, g, b, a = 255) {
  return [r & 255, g & 255, b & 255, a & 255];
}

export function makeCanvas(width, height, fill = [0, 0, 0, 0]) {
  const data = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    data.set(fill, i * 4);
  }
  return { width, height, data };
}

export function setPx(canvas, x, y, color) {
  if (x < 0 || y < 0 || x >= canvas.width || y >= canvas.height) return;
  const i = (y * canvas.width + x) * 4;
  canvas.data[i + 0] = color[0];
  canvas.data[i + 1] = color[1];
  canvas.data[i + 2] = color[2];
  canvas.data[i + 3] = color[3];
}

export function fillRect(canvas, x, y, w, h, color) {
  for (let yy = y; yy < y + h; yy++) {
    for (let xx = x; xx < x + w; xx++) {
      setPx(canvas, xx, yy, color);
    }
  }
}

export function outlineRect(canvas, x, y, w, h, color) {
  for (let xx = x; xx < x + w; xx++) {
    setPx(canvas, xx, y, color);
    setPx(canvas, xx, y + h - 1, color);
  }
  for (let yy = y; yy < y + h; yy++) {
    setPx(canvas, x, yy, color);
    setPx(canvas, x + w - 1, yy, color);
  }
}

export function ditherNoise(canvas, color, amount = 0.08, seed = 1337) {
  // Deterministic noise using xorshift
  let s = seed >>> 0;
  const rnd = () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 0xffffffff;
  };
  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      if (rnd() < amount) {
        setPx(canvas, x, y, color);
      }
    }
  }
}

export function drawTextCI(canvas, scale, fg, bg) {
  // Very small blocky “CI” mark.
  // C
  // I
  const I = [
    '111',
    '.1.',
    '.1.',
    '.1.',
    '111'
  ];

  const ox = Math.floor((canvas.width - (5 + 1 + 3) * scale) / 2);
  const oy = Math.floor((canvas.height - 5 * scale) / 2);

  if (bg) {
    fillRect(canvas, 0, 0, canvas.width, canvas.height, bg);
  }

  const drawGlyph = (glyph, gx, gy) => {
    for (let y = 0; y < glyph.length; y++) {
      for (let x = 0; x < glyph[y].length; x++) {
        if (glyph[y][x] === '1') {
          fillRect(canvas, gx + x * scale, gy + y * scale, scale, scale, fg);
        }
      }
    }
  };

  // C
  const C3 = [
    '01110',
    '10000',
    '10000',
    '10000',
    '01110'
  ];
  drawGlyph(C3, ox, oy);

  drawGlyph(I, ox + (5 + 1) * scale, oy);
}
