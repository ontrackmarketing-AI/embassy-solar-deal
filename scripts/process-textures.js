// scripts/process-textures.js
// Processes raw Street View screenshots into Three.js-ready textures
// Usage: node scripts/process-textures.js [--input-dir path] [--output-dir path]

const sharp = require('sharp');
const path = require('path');
const fs = require('fs');

// Mapping from Street View capture filenames to output texture filenames
const FACADE_MAP = {
  'south-front.png': 'facade-south.jpg',
  'north-rear.png': 'facade-north.jpg',
  'east-side.png': 'facade-east.jpg',
  'west-side.png': 'facade-west.jpg',
  'entrance-detail.png': 'facade-entrance.jpg' // 2048x2048 for entrance
};

// Per-image crop overrides (fractions: top, bottom, left, right)
// Defaults: top 15%, bottom 20%, left 10%, right 10%
const CROP_REGIONS = {
  'south-front.png':    { top: 0.15, bottom: 0.20, left: 0.10, right: 0.10 },
  'north-rear.png':     { top: 0.15, bottom: 0.20, left: 0.10, right: 0.10 },
  'east-side.png':      { top: 0.15, bottom: 0.20, left: 0.10, right: 0.10 },
  'west-side.png':      { top: 0.15, bottom: 0.20, left: 0.10, right: 0.10 },
  'entrance-detail.png': { top: 0.10, bottom: 0.15, left: 0.15, right: 0.15 }
};

// Output sizes (power-of-two for GPU texture compatibility)
const STANDARD_SIZE = 1024;
const ENTRANCE_SIZE = 2048;

// Sandstone base color for procedural fallback
const SANDSTONE_BASE = { r: 212, g: 184, b: 150 }; // #d4b896

/**
 * Parse command-line arguments.
 */
function parseArgs() {
  const args = process.argv.slice(2);
  const config = {
    inputDir: path.resolve(
      __dirname, '..', 'public', 'textures', 'reference', 'uae-embassy', 'street-view'
    ),
    outputDir: path.resolve(
      __dirname, '..', 'public', 'textures', 'building', 'uae-embassy'
    )
  };

  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--input-dir' && args[i + 1]) {
      config.inputDir = path.resolve(args[i + 1]);
      i++;
    } else if (args[i] === '--output-dir' && args[i + 1]) {
      config.outputDir = path.resolve(args[i + 1]);
      i++;
    }
  }

  return config;
}

/**
 * Process a single Street View screenshot into a facade texture.
 * Pipeline: read -> crop -> resize -> save as JPEG
 */
async function processImage(inputPath, outputPath, sourceFilename) {
  const isEntrance = sourceFilename === 'entrance-detail.png';
  const targetSize = isEntrance ? ENTRANCE_SIZE : STANDARD_SIZE;
  const crop = CROP_REGIONS[sourceFilename] || { top: 0.15, bottom: 0.20, left: 0.10, right: 0.10 };

  // Read the source image metadata to compute crop dimensions
  const metadata = await sharp(inputPath).metadata();
  const { width, height } = metadata;

  // Compute pixel crop region
  const cropTop = Math.round(height * crop.top);
  const cropBottom = Math.round(height * crop.bottom);
  const cropLeft = Math.round(width * crop.left);
  const cropRight = Math.round(width * crop.right);

  const extractWidth = width - cropLeft - cropRight;
  const extractHeight = height - cropTop - cropBottom;

  if (extractWidth <= 0 || extractHeight <= 0) {
    throw new Error(
      `Invalid crop for ${sourceFilename}: resulting dimensions ${extractWidth}x${extractHeight}`
    );
  }

  // Pipeline: crop -> resize -> save
  await sharp(inputPath)
    .extract({
      left: cropLeft,
      top: cropTop,
      width: extractWidth,
      height: extractHeight
    })
    .resize(targetSize, targetSize, {
      fit: 'cover',
      position: 'centre'
    })
    .jpeg({ quality: 85 })
    .toFile(outputPath);

  return { width: targetSize, height: targetSize };
}

/**
 * Generate a normal map from a facade texture.
 * Converts to grayscale and applies an approximate Sobel edge-detection filter
 * using sharp's convolution kernel.
 */
async function generateNormalMap(inputPath, outputPath) {
  const metadata = await sharp(inputPath).metadata();
  const size = metadata.width; // Already square from processing

  // Read the image as raw grayscale pixels
  const { data: grayData, info } = await sharp(inputPath)
    .grayscale()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const w = info.width;
  const h = info.height;

  // Create normal map: 3 channels (RGB)
  const normalData = Buffer.alloc(w * h * 3);
  const strength = 2.0; // Normal map intensity

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;

      // Sample neighboring pixels (clamped to edges)
      const left  = grayData[y * w + Math.max(0, x - 1)];
      const right = grayData[y * w + Math.min(w - 1, x + 1)];
      const up    = grayData[Math.max(0, y - 1) * w + x];
      const down  = grayData[Math.min(h - 1, y + 1) * w + x];

      // Approximate Sobel gradients
      const dx = (right - left) / 255.0 * strength;
      const dy = (down - up) / 255.0 * strength;

      // Normal vector: (-dx, -dy, 1.0), normalized
      const len = Math.sqrt(dx * dx + dy * dy + 1.0);
      const nx = (-dx / len) * 0.5 + 0.5; // Map [-1,1] to [0,1]
      const ny = (-dy / len) * 0.5 + 0.5;
      const nz = (1.0 / len) * 0.5 + 0.5;

      const outIdx = idx * 3;
      normalData[outIdx + 0] = Math.round(nx * 255);
      normalData[outIdx + 1] = Math.round(ny * 255);
      normalData[outIdx + 2] = Math.round(nz * 255);
    }
  }

  await sharp(normalData, { raw: { width: w, height: h, channels: 3 } })
    .jpeg({ quality: 85 })
    .toFile(outputPath);
}

/**
 * Generate a roughness map.
 * Mostly uniform gray at 0.85 intensity (217/255) with slight variation.
 */
async function generateRoughnessMap(outputPath, size) {
  const baseValue = Math.round(0.85 * 255); // 217
  const data = Buffer.alloc(size * size);

  for (let i = 0; i < size * size; i++) {
    // Add subtle variation: +/- 5
    const variation = Math.floor(Math.random() * 11) - 5;
    data[i] = Math.max(0, Math.min(255, baseValue + variation));
  }

  await sharp(data, { raw: { width: size, height: size, channels: 1 } })
    .jpeg({ quality: 85 })
    .toFile(outputPath);
}

/**
 * Generate a procedural sandstone texture as a fallback when no source image exists.
 * Creates a 1024x1024 image with:
 *   - Base sandstone color (#d4b896) with random grain noise
 *   - Horizontal coursing lines every 40px
 *   - Faint vertical joints every 80px
 *   - Window-like darker bands
 */
async function generateProceduralTexture(outputPath, size) {
  const channels = 3; // RGB
  const data = Buffer.alloc(size * size * channels);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * channels;

      // Base sandstone color with grain noise (+/- 8 per channel)
      let r = SANDSTONE_BASE.r + Math.floor(Math.random() * 17) - 8;
      let g = SANDSTONE_BASE.g + Math.floor(Math.random() * 17) - 8;
      let b = SANDSTONE_BASE.b + Math.floor(Math.random() * 17) - 8;

      // Horizontal coursing lines every 40px (2px tall, slightly darker)
      if (y % 40 < 2) {
        r -= 20;
        g -= 18;
        b -= 15;
      }

      // Faint vertical joints every 80px (1px wide, slightly darker)
      if (x % 80 === 0) {
        r -= 12;
        g -= 10;
        b -= 8;
      }

      // Window rectangles: darker bands suggesting window openings
      // Band 1: y=200-280
      if (y >= 200 && y <= 280 && x % 160 >= 20 && x % 160 <= 100) {
        r -= 40;
        g -= 38;
        b -= 30;
      }
      // Band 2: y=400-480
      if (y >= 400 && y <= 480 && x % 160 >= 20 && x % 160 <= 100) {
        r -= 40;
        g -= 38;
        b -= 30;
      }

      // Clamp values to [0, 255]
      data[idx + 0] = Math.max(0, Math.min(255, r));
      data[idx + 1] = Math.max(0, Math.min(255, g));
      data[idx + 2] = Math.max(0, Math.min(255, b));
    }
  }

  await sharp(data, { raw: { width: size, height: size, channels } })
    .jpeg({ quality: 85 })
    .toFile(outputPath);
}

/**
 * Generate a procedural normal map to accompany the procedural texture.
 * Derives from the same sandstone pattern (coursing lines create normals).
 */
async function generateProceduralNormalMap(outputPath, size) {
  // First generate the procedural texture to a buffer, then derive normals
  const channels = 3;
  const data = Buffer.alloc(size * size * channels);

  // Generate grayscale height map from sandstone pattern
  const heightMap = Buffer.alloc(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let h = 128; // Base height

      // Coursing lines are indented
      if (y % 40 < 2) h -= 20;

      // Vertical joints
      if (x % 80 === 0) h -= 10;

      // Noise
      h += Math.floor(Math.random() * 7) - 3;

      heightMap[y * size + x] = Math.max(0, Math.min(255, h));
    }
  }

  // Derive normals from height map
  const strength = 2.0;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const left  = heightMap[y * size + Math.max(0, x - 1)];
      const right = heightMap[y * size + Math.min(size - 1, x + 1)];
      const up    = heightMap[Math.max(0, y - 1) * size + x];
      const down  = heightMap[Math.min(size - 1, y + 1) * size + x];

      const dx = (right - left) / 255.0 * strength;
      const dy = (down - up) / 255.0 * strength;
      const len = Math.sqrt(dx * dx + dy * dy + 1.0);

      const nx = (-dx / len) * 0.5 + 0.5;
      const ny = (-dy / len) * 0.5 + 0.5;
      const nz = (1.0 / len) * 0.5 + 0.5;

      const idx = (y * size + x) * channels;
      data[idx + 0] = Math.round(nx * 255);
      data[idx + 1] = Math.round(ny * 255);
      data[idx + 2] = Math.round(nz * 255);
    }
  }

  await sharp(data, { raw: { width: size, height: size, channels } })
    .jpeg({ quality: 85 })
    .toFile(outputPath);
}

/**
 * Main processing function.
 */
async function main() {
  const config = parseArgs();
  const { inputDir, outputDir } = config;

  console.log('=== UAE Embassy Texture Processor ===');
  console.log(`Input directory:  ${inputDir}`);
  console.log(`Output directory: ${outputDir}`);
  console.log('');

  // Ensure output directory exists
  fs.mkdirSync(outputDir, { recursive: true });

  const results = {
    processed: [],
    procedural: [],
    failed: []
  };

  // Check which source images exist
  const inputExists = fs.existsSync(inputDir);
  const availableSources = inputExists
    ? fs.readdirSync(inputDir).filter(f => f.endsWith('.png'))
    : [];

  console.log(`Source images found: ${availableSources.length}`);
  if (availableSources.length > 0) {
    console.log(`  ${availableSources.join(', ')}`);
  }
  console.log('');

  // Process each facade
  for (const [sourceFile, outputFile] of Object.entries(FACADE_MAP)) {
    const direction = outputFile.replace('facade-', '').replace('.jpg', '');
    const isEntrance = sourceFile === 'entrance-detail.png';
    const size = isEntrance ? ENTRANCE_SIZE : STANDARD_SIZE;

    const normalFile = `facade-${direction}-normal.jpg`;
    const roughnessFile = `facade-${direction}-roughness.jpg`;

    const outputPath = path.join(outputDir, outputFile);
    const normalPath = path.join(outputDir, normalFile);
    const roughnessPath = path.join(outputDir, roughnessFile);

    const sourcePath = path.join(inputDir, sourceFile);
    const sourceExists = availableSources.includes(sourceFile);

    console.log(`Processing: ${direction} facade`);

    try {
      if (sourceExists) {
        // --- Real image pipeline ---
        console.log(`  Source: ${sourcePath}`);

        // Step 1-4: Crop, resize, save as JPEG
        const dims = await processImage(sourcePath, outputPath, sourceFile);
        console.log(`  Texture: ${outputFile} (${dims.width}x${dims.height})`);

        // Step 5: Generate normal map
        await generateNormalMap(outputPath, normalPath);
        console.log(`  Normal:  ${normalFile}`);

        // Step 6: Generate roughness map
        await generateRoughnessMap(roughnessPath, size);
        console.log(`  Rough:   ${roughnessFile}`);

        results.processed.push(direction);
      } else {
        // --- Procedural fallback ---
        console.log(`  No source image found, generating procedural fallback`);

        // Generate procedural sandstone texture
        await generateProceduralTexture(outputPath, size);
        console.log(`  Texture: ${outputFile} (${size}x${size}) [procedural]`);

        // Generate procedural normal map
        await generateProceduralNormalMap(normalPath, size);
        console.log(`  Normal:  ${normalFile} [procedural]`);

        // Generate roughness map
        await generateRoughnessMap(roughnessPath, size);
        console.log(`  Rough:   ${roughnessFile}`);

        results.procedural.push(direction);
      }
    } catch (err) {
      console.error(`  FAILED: ${err.message}`);
      results.failed.push({ direction, error: err.message });
    }

    console.log('');
  }

  // Print summary
  console.log('=== Processing Summary ===');
  console.log(`Total facades:     ${Object.keys(FACADE_MAP).length}`);
  console.log(`From real images:  ${results.processed.length}`);
  console.log(`Procedural:        ${results.procedural.length}`);
  console.log(`Failed:            ${results.failed.length}`);

  if (results.processed.length > 0) {
    console.log('');
    console.log('Processed from source:');
    results.processed.forEach(d => console.log(`  - ${d}`));
  }

  if (results.procedural.length > 0) {
    console.log('');
    console.log('Generated procedurally:');
    results.procedural.forEach(d => console.log(`  - ${d}`));
  }

  if (results.failed.length > 0) {
    console.log('');
    console.log('Failed:');
    results.failed.forEach(({ direction, error }) =>
      console.log(`  - ${direction}: ${error}`)
    );
  }

  console.log('');
  console.log(`Output directory: ${outputDir}`);

  // List all generated files
  const outputFiles = fs.readdirSync(outputDir).filter(f => f.endsWith('.jpg'));
  if (outputFiles.length > 0) {
    console.log('');
    console.log('Generated files:');
    outputFiles.forEach(f => {
      const stats = fs.statSync(path.join(outputDir, f));
      const sizeKB = (stats.size / 1024).toFixed(1);
      console.log(`  ${f} (${sizeKB} KB)`);
    });
  }
}

main().catch(err => {
  console.error('Unhandled error:', err);
  process.exit(1);
});
