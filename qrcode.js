/**
 * ตัวสร้าง QR Code มาตรฐาน ISO/IEC 18004 (Byte Mode, ECC Level M, Version 1-10)
 * ทำงานได้แบบ Offline 100% โดยไม่ต้องพึ่ง API ภายนอก
 */
(function (global) {
  "use strict";

  // ตารางโครงสร้างบล็อกสำหรับ ECC Level M (Version 1 - 10)
  // [version, totalDataCodewords, [[numBlocks, dataPerBlock, eccPerBlock], ...]]
  const VERSION_SPECS = [
    null,
    { ver: 1, dataCW: 16, blocks: [[1, 16, 10]], align: [] },
    { ver: 2, dataCW: 28, blocks: [[1, 28, 16]], align: [6, 18] },
    { ver: 3, dataCW: 44, blocks: [[1, 44, 26]], align: [6, 22] },
    { ver: 4, dataCW: 64, blocks: [[2, 32, 18]], align: [6, 26] },
    { ver: 5, dataCW: 86, blocks: [[2, 43, 24]], align: [6, 30] },
    { ver: 6, dataCW: 108, blocks: [[4, 27, 16]], align: [6, 34] },
    { ver: 7, dataCW: 124, blocks: [[4, 31, 18]], align: [6, 22, 38] },
    { ver: 8, dataCW: 154, blocks: [[2, 38, 22], [2, 39, 22]], align: [6, 24, 42] },
    { ver: 9, dataCW: 182, blocks: [[3, 36, 22], [2, 37, 22]], align: [6, 26, 46] },
    { ver: 10, dataCW: 216, blocks: [[4, 43, 26], [1, 44, 26]], align: [6, 28, 50] }
  ];

  // ตาราง GF(256) สำหรับ Reed-Solomon (primitive poly 0x11D)
  const GF_EXP = new Uint8Array(512);
  const GF_LOG = new Uint8Array(256);
  (function initGF() {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      GF_EXP[i] = x;
      GF_LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) {
      GF_EXP[i] = GF_EXP[i - 255];
    }
  })();

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return GF_EXP[GF_LOG[a] + GF_LOG[b]];
  }

  function rsGeneratorPoly(degree) {
    let poly = [1];
    for (let i = 0; i < degree; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const factor = GF_EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  }

  function rsComputeRemainder(data, eccLen) {
    const gen = rsGeneratorPoly(eccLen);
    const rem = new Uint8Array(eccLen);
    for (let i = 0; i < data.length; i++) {
      const factor = data[i] ^ rem[0];
      for (let j = 0; j < eccLen - 1; j++) {
        rem[j] = rem[j + 1];
      }
      rem[eccLen - 1] = 0;
      if (factor !== 0) {
        for (let j = 0; j < eccLen; j++) {
          rem[j] ^= gfMul(gen[j + 1], factor);
        }
      }
    }
    return Array.from(rem);
  }

  function encodeUTF8(str) {
    if (typeof TextEncoder !== "undefined") {
      return Array.from(new TextEncoder().encode(str));
    }
    const bytes = [];
    for (let i = 0; i < str.length; i++) {
      const c = str.charCodeAt(i);
      if (c < 0x80) bytes.push(c);
      else if (c < 0x800) bytes.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
      else bytes.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
    }
    return bytes;
  }

  function chooseVersion(byteLen) {
    for (let v = 1; v <= 10; v++) {
      const ccBits = v <= 9 ? 8 : 16;
      const totalBitsNeeded = 4 + ccBits + byteLen * 8;
      if (totalBitsNeeded <= VERSION_SPECS[v].dataCW * 8) {
        return VERSION_SPECS[v];
      }
    }
    throw new Error("URL ยาวเกินไปสำหรับ QR Code (รองรับสูงสุด ~213 ไบต์)");
  }

  function buildCodewords(bytes, spec) {
    const bits = [];
    const pushBits = (val, len) => {
      for (let i = len - 1; i >= 0; i--) {
        bits.push((val >> i) & 1);
      }
    };

    // Byte mode = 0100
    pushBits(0b0100, 4);
    pushBits(bytes.length, spec.ver <= 9 ? 8 : 16);
    bytes.forEach((b) => pushBits(b, 8));

    const maxBits = spec.dataCW * 8;
    // Terminator (สูงสุด 4 บิต)
    for (let i = 0; i < 4 && bits.length < maxBits; i++) bits.push(0);
    // เติม 0 ให้ครบไบต์
    while (bits.length % 8 !== 0) bits.push(0);

    const dataCW = [];
    for (let i = 0; i < bits.length; i += 8) {
      let val = 0;
      for (let j = 0; j < 8; j++) val = (val << 1) | bits[i + j];
      dataCW.push(val);
    }

    // Pad bytes 0xEC, 0x11
    let padToggle = true;
    while (dataCW.length < spec.dataCW) {
      dataCW.push(padToggle ? 0xec : 0x11);
      padToggle = !padToggle;
    }

    // แยกบล็อกและสร้าง ECC
    const dataBlocks = [];
    const eccBlocks = [];
    let offset = 0;
    let maxDataLen = 0;
    let eccLen = 0;

    for (const [numBlocks, dLen, eLen] of spec.blocks) {
      eccLen = eLen;
      if (dLen > maxDataLen) maxDataLen = dLen;
      for (let b = 0; b < numBlocks; b++) {
        const slice = dataCW.slice(offset, offset + dLen);
        offset += dLen;
        dataBlocks.push(slice);
        eccBlocks.push(rsComputeRemainder(slice, eLen));
      }
    }

    // Interleave data codewords + ecc codewords
    const finalCW = [];
    for (let i = 0; i < maxDataLen; i++) {
      for (const blk of dataBlocks) {
        if (i < blk.length) finalCW.push(blk[i]);
      }
    }
    for (let i = 0; i < eccLen; i++) {
      for (const blk of eccBlocks) {
        finalCW.push(blk[i]);
      }
    }
    return finalCW;
  }

  function createMatrix(spec) {
    const size = spec.ver * 4 + 17;
    // null = ว่าง, 0 = ขาว, 1 = ดำ
    const mat = Array.from({ length: size }, () => new Array(size).fill(null));
    const isFunc = Array.from({ length: size }, () => new Array(size).fill(false));

    const setFunc = (r, c, val) => {
      if (r >= 0 && r < size && c >= 0 && c < size) {
        mat[r][c] = val ? 1 : 0;
        isFunc[r][c] = true;
      }
    };

    // Finder patterns + separators
    const drawFinder = (r0, c0) => {
      for (let dr = -1; dr <= 7; dr++) {
        for (let dc = -1; dc <= 7; dc++) {
          const r = r0 + dr;
          const c = c0 + dc;
          if (r < 0 || r >= size || c < 0 || c >= size) continue;
          const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
          const onBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
          const inCenter = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
          setFunc(r, c, inOuter && (onBorder || inCenter) ? 1 : 0);
        }
      }
    };

    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    // Alignment patterns
    const coords = spec.align;
    for (let i = 0; i < coords.length; i++) {
      for (let j = 0; j < coords.length; j++) {
        const cr = coords[i];
        const cc = coords[j];
        // ข้ามตำแหน่งที่ทับกับ Finder ทั้ง 3 มุม
        const isTopLeft = i === 0 && j === 0;
        const isTopRight = i === 0 && j === coords.length - 1;
        const isBottomLeft = i === coords.length - 1 && j === 0;
        if (isTopLeft || isTopRight || isBottomLeft) continue;

        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            const dist = Math.max(Math.abs(dr), Math.abs(dc));
            setFunc(cr + dr, cc + dc, dist !== 1 ? 1 : 0);
          }
        }
      }
    }

    // Timing patterns
    for (let i = 8; i < size - 8; i++) {
      setFunc(6, i, i % 2 === 0 ? 1 : 0);
      setFunc(i, 6, i % 2 === 0 ? 1 : 0);
    }

    // จองพื้นที่ Format Info (จะเขียนจริงหลังเลือก Mask)
    for (let i = 0; i <= 8; i++) {
      if (i !== 6) {
        setFunc(8, i, 0);
        setFunc(i, 8, 0);
      }
    }
    for (let i = size - 8; i < size; i++) {
      setFunc(8, i, 0);
      setFunc(i, 8, 0);
    }
    // Dark module
    setFunc(size - 8, 8, 1);

    // Version info สำหรับ Version >= 7
    if (spec.ver >= 7) {
      let rem = spec.ver;
      for (let i = 0; i < 12; i++) {
        rem = (rem << 1) ^ ((rem >> 11) * 0x1f25);
      }
      const vBits = (spec.ver << 12) | rem;
      for (let i = 0; i < 18; i++) {
        const bit = (vBits >> i) & 1;
        const a = Math.floor(i / 3);
        const b = size - 11 + (i % 3);
        setFunc(a, b, bit);
        setFunc(b, a, bit);
      }
    }

    return { mat, isFunc, size };
  }

  function placeDataBits(mat, isFunc, size, codewords) {
    const bits = [];
    for (const cw of codewords) {
      for (let i = 7; i >= 0; i--) bits.push((cw >> i) & 1);
    }

    let bitIdx = 0;
    let upward = true;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5; // ข้ามคอลัมน์ Timing
      for (let step = 0; step < size; step++) {
        const r = upward ? size - 1 - step : step;
        for (let dx = 0; dx < 2; dx++) {
          const c = right - dx;
          if (!isFunc[r][c]) {
            mat[r][c] = bitIdx < bits.length ? bits[bitIdx++] : 0;
          }
        }
      }
      upward = !upward;
    }
  }

  function maskCondition(mask, r, c) {
    switch (mask) {
      case 0: return (r + c) % 2 === 0;
      case 1: return r % 2 === 0;
      case 2: return c % 3 === 0;
      case 3: return (r + c) % 3 === 0;
      case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
      case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
      case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
      case 7: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
      default: return false;
    }
  }

  function writeFormatInfo(mat, size, mask) {
    // ECC Level M = 00 -> 5-bit data = (00 << 3) | mask = mask
    let rem = mask;
    for (let i = 0; i < 10; i++) {
      rem = (rem << 1) ^ ((rem >> 9) * 0x537);
    }
    const bits = ((mask << 10) | rem) ^ 0x5412;

    // เขียนรอบ Finder ซ้ายบน (MSB bit 14 -> LSB bit 0)
    const tlCoords = [
      [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
      [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]
    ];
    for (let i = 0; i < 15; i++) {
      const bit = (bits >> (14 - i)) & 1;
      const [r, c] = tlCoords[i];
      mat[r][c] = bit;
    }

    // เขียนซ้ำด้านล่างซ้าย (bit 14..8) และบนขวา (bit 7..0)
    for (let i = 0; i < 7; i++) {
      mat[size - 1 - i][8] = (bits >> (14 - i)) & 1;
    }
    mat[size - 8][8] = 1; // Dark module
    for (let i = 0; i < 8; i++) {
      mat[8][size - 8 + i] = (bits >> (7 - i)) & 1;
    }
  }

  function computePenalty(mat, size) {
    let penalty = 0;
    // Rule 1: แถว/คอลัมน์สีเดียวกันติดกัน >= 5
    for (let r = 0; r < size; r++) {
      let run = 1;
      for (let c = 1; c < size; c++) {
        if (mat[r][c] === mat[r][c - 1]) {
          run++;
        } else {
          if (run >= 5) penalty += 3 + (run - 5);
          run = 1;
        }
      }
      if (run >= 5) penalty += 3 + (run - 5);
    }
    for (let c = 0; c < size; c++) {
      let run = 1;
      for (let r = 1; r < size; r++) {
        if (mat[r][c] === mat[r - 1][c]) {
          run++;
        } else {
          if (run >= 5) penalty += 3 + (run - 5);
          run = 1;
        }
      }
      if (run >= 5) penalty += 3 + (run - 5);
    }
    // Rule 2: บล็อก 2x2 สีเดียวกัน
    for (let r = 0; r < size - 1; r++) {
      for (let c = 0; c < size - 1; c++) {
        const v = mat[r][c];
        if (v === mat[r][c + 1] && v === mat[r + 1][c] && v === mat[r + 1][c + 1]) {
          penalty += 3;
        }
      }
    }
    // Rule 4: สัดส่วนสีดำ
    let dark = 0;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) dark += mat[r][c];
    }
    const pct = (dark * 100) / (size * size);
    penalty += Math.floor(Math.abs(pct - 50) / 5) * 10;
    return penalty;
  }

  function generateMatrix(text) {
    const bytes = encodeUTF8(text);
    const spec = chooseVersion(bytes.length);
    const codewords = buildCodewords(bytes, spec);
    const { mat: baseMat, isFunc, size } = createMatrix(spec);
    placeDataBits(baseMat, isFunc, size, codewords);

    let bestMat = null;
    let bestPenalty = Infinity;

    for (let mask = 0; mask < 8; mask++) {
      const candidate = baseMat.map((row) => row.slice());
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          if (!isFunc[r][c] && maskCondition(mask, r, c)) {
            candidate[r][c] ^= 1;
          }
        }
      }
      writeFormatInfo(candidate, size, mask);
      const pen = computePenalty(candidate, size);
      if (pen < bestPenalty) {
        bestPenalty = pen;
        bestMat = candidate;
      }
    }

    return bestMat;
  }

  function renderToCanvas(canvas, text, options = {}) {
    const {
      pixelSize = 260,
      quietZone = 4,
      darkColor = "#1f2937",
      lightColor = "#ffffff"
    } = options;

    const matrix = generateMatrix(text);
    const count = matrix.length;
    const totalModules = count + quietZone * 2;
    const scale = Math.max(4, Math.floor(pixelSize / totalModules));
    const finalSize = totalModules * scale;

    canvas.width = finalSize;
    canvas.height = finalSize;

    const ctx = canvas.getContext("2d");
    ctx.fillStyle = lightColor;
    ctx.fillRect(0, 0, finalSize, finalSize);

    ctx.fillStyle = darkColor;
    for (let r = 0; r < count; r++) {
      for (let c = 0; c < count; c++) {
        if (matrix[r][c]) {
          ctx.fillRect((c + quietZone) * scale, (r + quietZone) * scale, scale, scale);
        }
      }
    }

    return { size: finalSize, modules: count };
  }

  global.QRCodeGen = {
    generateMatrix,
    renderToCanvas
  };
})(typeof window !== "undefined" ? window : globalThis);
