/**
 * Generate procedural sandstone facade textures for the UAE Embassy 3D model.
 * Creates JPEG textures that Three.js TextureLoader can use as fallbacks
 * when real Street View photos are unavailable.
 *
 * Usage: node scripts/generate-procedural-textures.js
 */

const sharp = require('sharp');
const path = require('path');
const fs = require('fs');

const OUTPUT_DIR = path.join(__dirname, '..', 'public', 'textures', 'building', 'uae-embassy');

// Ensure output directory exists
fs.mkdirSync(OUTPUT_DIR, { recursive: true });

/**
 * Generate a sandstone facade texture with architectural details
 * @param {number} width - texture width
 * @param {number} height - texture height
 * @param {object} options - customization: windowRows, windowCols, hasEntrance, etc.
 * @returns {Buffer} raw RGBA pixel buffer
 */
function generateFacadeTexture(width, height, options = {}) {
  const {
    windowRows = 2,
    windowCols = 8,
    hasEntrance = false,
    hasDome = false,
    baseColor = { r: 212, g: 184, b: 150 }, // #d4b896
  } = options;

  const buf = Buffer.alloc(width * height * 4);

  // Fill with sandstone base + grain noise
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const noise = Math.floor(Math.random() * 16) - 8;

      buf[idx] = Math.max(0, Math.min(255, baseColor.r + noise));
      buf[idx + 1] = Math.max(0, Math.min(255, baseColor.g + noise));
      buf[idx + 2] = Math.max(0, Math.min(255, baseColor.b + noise));
      buf[idx + 3] = 255;
    }
  }

  // Horizontal coursing lines (stone block joints)
  const courseHeight = 40;
  for (let y = courseHeight; y < height; y += courseHeight) {
    for (let x = 0; x < width; x++) {
      for (let dy = 0; dy < 2; dy++) {
        if (y + dy >= height) continue;
        const idx = ((y + dy) * width + x) * 4;
        buf[idx] = Math.max(0, buf[idx] - 20);
        buf[idx + 1] = Math.max(0, buf[idx + 1] - 18);
        buf[idx + 2] = Math.max(0, buf[idx + 2] - 15);
      }
    }
  }

  // Vertical joints (staggered every other row)
  const blockWidth = 80;
  for (let row = 0; row < Math.ceil(height / courseHeight); row++) {
    const offset = (row % 2) * (blockWidth / 2);
    for (let bx = offset; bx < width; bx += blockWidth) {
      for (let y = row * courseHeight; y < Math.min((row + 1) * courseHeight, height); y++) {
        for (let dx = 0; dx < 2; dx++) {
          if (bx + dx >= width) continue;
          const idx = (y * width + (bx + dx)) * 4;
          buf[idx] = Math.max(0, buf[idx] - 15);
          buf[idx + 1] = Math.max(0, buf[idx + 1] - 13);
          buf[idx + 2] = Math.max(0, buf[idx + 2] - 10);
        }
      }
    }
  }

  // Window bands
  const windowMarginTop = Math.floor(height * 0.2);
  const windowMarginBottom = Math.floor(height * 0.15);
  const windowMarginSide = Math.floor(width * 0.05);
  const usableHeight = height - windowMarginTop - windowMarginBottom;
  const usableWidth = width - windowMarginSide * 2;
  const windowH = Math.floor(usableHeight / (windowRows * 2.5));
  const windowW = Math.floor(usableWidth / (windowCols * 1.8));
  const windowSpacingY = Math.floor(usableHeight / windowRows);
  const windowSpacingX = Math.floor(usableWidth / windowCols);

  for (let row = 0; row < windowRows; row++) {
    const wy = windowMarginTop + row * windowSpacingY + Math.floor(windowSpacingY * 0.3);
    for (let col = 0; col < windowCols; col++) {
      const wx = windowMarginSide + col * windowSpacingX + Math.floor((windowSpacingX - windowW) / 2);

      // Skip center windows if entrance
      if (hasEntrance && row === windowRows - 1 && col >= windowCols / 2 - 1 && col <= windowCols / 2) {
        continue;
      }

      // Window glass (dark blue-gray)
      for (let y = wy; y < Math.min(wy + windowH, height); y++) {
        for (let x = wx; x < Math.min(wx + windowW, width); x++) {
          const idx = (y * width + x) * 4;
          buf[idx] = 70 + Math.floor(Math.random() * 15);
          buf[idx + 1] = 90 + Math.floor(Math.random() * 15);
          buf[idx + 2] = 120 + Math.floor(Math.random() * 20);
          buf[idx + 3] = 255;
        }
      }

      // Window frame (dark aluminum) — 3px border
      const frameW = 3;
      const frameColor = { r: 58, g: 58, b: 58 };
      // Top & bottom
      for (let x = wx - frameW; x < wx + windowW + frameW; x++) {
        if (x < 0 || x >= width) continue;
        for (let dy = 0; dy < frameW; dy++) {
          // Top frame
          const ty = wy - frameW + dy;
          if (ty >= 0 && ty < height) {
            const idx = (ty * width + x) * 4;
            buf[idx] = frameColor.r; buf[idx + 1] = frameColor.g; buf[idx + 2] = frameColor.b; buf[idx + 3] = 255;
          }
          // Bottom frame
          const by = wy + windowH + dy;
          if (by < height) {
            const idx = (by * width + x) * 4;
            buf[idx] = frameColor.r; buf[idx + 1] = frameColor.g; buf[idx + 2] = frameColor.b; buf[idx + 3] = 255;
          }
        }
      }
      // Left & right
      for (let y = wy; y < wy + windowH; y++) {
        if (y >= height) continue;
        for (let dx = 0; dx < frameW; dx++) {
          // Left
          const lx = wx - frameW + dx;
          if (lx >= 0) {
            const idx = (y * width + lx) * 4;
            buf[idx] = frameColor.r; buf[idx + 1] = frameColor.g; buf[idx + 2] = frameColor.b; buf[idx + 3] = 255;
          }
          // Right
          const rx = wx + windowW + dx;
          if (rx < width) {
            const idx = (y * width + rx) * 4;
            buf[idx] = frameColor.r; buf[idx + 1] = frameColor.g; buf[idx + 2] = frameColor.b; buf[idx + 3] = 255;
          }
        }
      }

      // Vertical mullion in center of window
      const mullionX = wx + Math.floor(windowW / 2);
      for (let y = wy; y < wy + windowH; y++) {
        if (y >= height) continue;
        for (let dx = 0; dx < 2; dx++) {
          if (mullionX + dx < width) {
            const idx = (y * width + (mullionX + dx)) * 4;
            buf[idx] = frameColor.r; buf[idx + 1] = frameColor.g; buf[idx + 2] = frameColor.b; buf[idx + 3] = 255;
          }
        }
      }
    }
  }

  // Entrance (south facade only)
  if (hasEntrance) {
    const entrW = Math.floor(width * 0.12);
    const entrH = Math.floor(height * 0.35);
    const entrX = Math.floor((width - entrW) / 2);
    const entrY = height - entrH;

    // Recessed area (darker sandstone)
    for (let y = entrY; y < height; y++) {
      for (let x = entrX; x < entrX + entrW; x++) {
        if (x < 0 || x >= width) continue;
        const idx = (y * width + x) * 4;
        buf[idx] = Math.max(0, buf[idx] - 30);
        buf[idx + 1] = Math.max(0, buf[idx + 1] - 28);
        buf[idx + 2] = Math.max(0, buf[idx + 2] - 25);
      }
    }

    // Door panels (dark wood)
    const doorW = Math.floor(entrW * 0.35);
    const doorH = Math.floor(entrH * 0.6);
    const doorY = height - doorH;
    const doorColor = { r: 92, g: 58, b: 30 };
    for (let d = 0; d < 2; d++) {
      const dx = entrX + (d === 0 ? Math.floor(entrW * 0.1) : Math.floor(entrW * 0.55));
      for (let y = doorY; y < height; y++) {
        for (let x = dx; x < dx + doorW; x++) {
          if (x < 0 || x >= width) continue;
          const idx = (y * width + x) * 4;
          buf[idx] = doorColor.r + Math.floor(Math.random() * 10);
          buf[idx + 1] = doorColor.g + Math.floor(Math.random() * 8);
          buf[idx + 2] = doorColor.b + Math.floor(Math.random() * 5);
        }
      }
    }

    // Portico/canopy line above entrance
    const canopyY = entrY - 8;
    for (let y = canopyY; y < canopyY + 8; y++) {
      if (y < 0) continue;
      for (let x = entrX - 20; x < entrX + entrW + 20; x++) {
        if (x < 0 || x >= width) continue;
        const idx = (y * width + x) * 4;
        buf[idx] = 200; buf[idx + 1] = 185; buf[idx + 2] = 160; buf[idx + 3] = 255;
      }
    }
  }

  // Dome silhouette (for south facade if applicable)
  if (hasDome) {
    const domeRadius = Math.floor(width * 0.12);
    const domeCX = Math.floor(width / 2);
    const domeCY = Math.floor(height * 0.08);
    for (let y = 0; y < domeCY + domeRadius; y++) {
      for (let x = domeCX - domeRadius; x < domeCX + domeRadius; x++) {
        if (x < 0 || x >= width || y >= height) continue;
        const dx = x - domeCX;
        const dy = y - domeCY;
        if (dx * dx + dy * dy < domeRadius * domeRadius && dy >= 0) {
          const idx = (y * width + x) * 4;
          // Dome marble color
          buf[idx] = 232; buf[idx + 1] = 220; buf[idx + 2] = 200; buf[idx + 3] = 255;
        }
      }
    }
  }

  return buf;
}

async function generateTextures() {
  console.log('Generating procedural facade textures...\n');

  const facades = [
    {
      name: 'facade-south',
      size: 2048,
      options: { windowRows: 2, windowCols: 10, hasEntrance: true, hasDome: true }
    },
    {
      name: 'facade-north',
      size: 1024,
      options: { windowRows: 2, windowCols: 10, hasEntrance: false }
    },
    {
      name: 'facade-east',
      size: 1024,
      options: { windowRows: 2, windowCols: 7, hasEntrance: false }
    },
    {
      name: 'facade-west',
      size: 1024,
      options: { windowRows: 2, windowCols: 7, hasEntrance: false }
    }
  ];

  for (const facade of facades) {
    console.log(`  Generating ${facade.name} (${facade.size}x${facade.size})...`);
    const pixels = generateFacadeTexture(facade.size, facade.size, facade.options);

    const outPath = path.join(OUTPUT_DIR, `${facade.name}.jpg`);
    await sharp(pixels, {
      raw: { width: facade.size, height: facade.size, channels: 4 }
    })
      .jpeg({ quality: 90 })
      .toFile(outPath);

    console.log(`    -> ${outPath}`);

    // Generate normal map (edge detection approximation)
    console.log(`  Generating ${facade.name}-normal...`);
    const grayBuf = Buffer.alloc(facade.size * facade.size);
    for (let i = 0; i < facade.size * facade.size; i++) {
      const r = pixels[i * 4];
      const g = pixels[i * 4 + 1];
      const b = pixels[i * 4 + 2];
      grayBuf[i] = Math.floor(0.299 * r + 0.587 * g + 0.114 * b);
    }

    // Simple Sobel-like normal map
    const normalBuf = Buffer.alloc(facade.size * facade.size * 4);
    for (let y = 1; y < facade.size - 1; y++) {
      for (let x = 1; x < facade.size - 1; x++) {
        const idx = y * facade.size + x;
        // Sobel X
        const gx = -grayBuf[(y - 1) * facade.size + (x - 1)] - 2 * grayBuf[y * facade.size + (x - 1)] - grayBuf[(y + 1) * facade.size + (x - 1)]
                  + grayBuf[(y - 1) * facade.size + (x + 1)] + 2 * grayBuf[y * facade.size + (x + 1)] + grayBuf[(y + 1) * facade.size + (x + 1)];
        // Sobel Y
        const gy = -grayBuf[(y - 1) * facade.size + (x - 1)] - 2 * grayBuf[(y - 1) * facade.size + x] - grayBuf[(y - 1) * facade.size + (x + 1)]
                  + grayBuf[(y + 1) * facade.size + (x - 1)] + 2 * grayBuf[(y + 1) * facade.size + x] + grayBuf[(y + 1) * facade.size + (x + 1)];

        const nIdx = idx * 4;
        normalBuf[nIdx] = Math.max(0, Math.min(255, 128 + gx / 4));     // R = X
        normalBuf[nIdx + 1] = Math.max(0, Math.min(255, 128 + gy / 4)); // G = Y
        normalBuf[nIdx + 2] = 255;                                       // B = Z (pointing out)
        normalBuf[nIdx + 3] = 255;
      }
    }

    const normalPath = path.join(OUTPUT_DIR, `${facade.name}-normal.jpg`);
    await sharp(normalBuf, {
      raw: { width: facade.size, height: facade.size, channels: 4 }
    })
      .jpeg({ quality: 85 })
      .toFile(normalPath);

    console.log(`    -> ${normalPath}`);
  }

  console.log('\nDone! Generated facade textures:');
  const files = fs.readdirSync(OUTPUT_DIR);
  files.forEach(f => console.log(`  ${f}`));
}

generateTextures().catch(err => {
  console.error('Error generating textures:', err);
  process.exit(1);
});
