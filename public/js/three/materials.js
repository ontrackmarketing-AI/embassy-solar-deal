/**
 * PBR Materials for 3D UAE Embassy Solar Visualization
 * Uses Three.js MeshStandardMaterial for physically-based rendering
 */

import * as THREE from 'three';

// Generate procedural solar cell grid texture
function createSolarPanelTexture(width = 512, height = 512) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  // Dark blue base (monocrystalline silicon)
  ctx.fillStyle = '#1a2744';
  ctx.fillRect(0, 0, width, height);

  // Cell grid
  const cellsX = 6;
  const cellsY = 10;
  const cellW = width / cellsX;
  const cellH = height / cellsY;
  const gap = 2;

  for (let i = 0; i < cellsX; i++) {
    for (let j = 0; j < cellsY; j++) {
      // Slight color variation per cell
      const shade = 25 + Math.random() * 15;
      ctx.fillStyle = `rgb(${shade}, ${shade + 15}, ${shade + 50})`;
      ctx.fillRect(
        i * cellW + gap,
        j * cellH + gap,
        cellW - gap * 2,
        cellH - gap * 2
      );

      // Bus bar lines (silver conductors)
      ctx.strokeStyle = 'rgba(180, 190, 210, 0.4)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(i * cellW + cellW * 0.33, j * cellH + gap);
      ctx.lineTo(i * cellW + cellW * 0.33, j * cellH + cellH - gap);
      ctx.moveTo(i * cellW + cellW * 0.66, j * cellH + gap);
      ctx.lineTo(i * cellW + cellW * 0.66, j * cellH + cellH - gap);
      ctx.stroke();
    }
  }

  // Frame border
  ctx.strokeStyle = '#2a2a2a';
  ctx.lineWidth = 8;
  ctx.strokeRect(0, 0, width, height);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

/**
 * Generate a procedural sandstone Canvas texture (512x512)
 * - Base color #d4b896
 * - Subtle grain noise (random pixel variation +/-10 in RGB)
 * - Faint horizontal coursing lines every 32px (slightly darker, 2px wide)
 * @returns {THREE.CanvasTexture}
 */
function createSandstoneTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Base color #d4b896 -> RGB(212, 184, 150)
  const baseR = 212;
  const baseG = 184;
  const baseB = 150;

  // Fill with base color first
  ctx.fillStyle = '#d4b896';
  ctx.fillRect(0, 0, size, size);

  // Apply grain noise pixel-by-pixel
  const imageData = ctx.getImageData(0, 0, size, size);
  const data = imageData.data;
  for (let i = 0; i < data.length; i += 4) {
    const noise = Math.floor(Math.random() * 21) - 10; // -10 to +10
    data[i]     = Math.min(255, Math.max(0, baseR + noise));     // R
    data[i + 1] = Math.min(255, Math.max(0, baseG + noise));     // G
    data[i + 2] = Math.min(255, Math.max(0, baseB + noise));     // B
    // Alpha stays at 255
  }
  ctx.putImageData(imageData, 0, 0);

  // Faint horizontal coursing lines every 32px, 2px wide, slightly darker
  ctx.fillStyle = 'rgba(0, 0, 0, 0.08)';
  for (let y = 32; y < size; y += 32) {
    ctx.fillRect(0, y, size, 2);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

/**
 * Generate procedural dome rib bump map.
 * In SphereGeometry UV space:
 *   u (horizontal) maps around circumference → vertical lines = radial ribs
 *   v (vertical) maps pole to equator → horizontal lines = concentric ring courses
 */
function createDomeRibBumpMap(size = 512) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Neutral gray base
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  // Concentric ring courses (horizontal bands)
  const numRings = 12;
  ctx.strokeStyle = '#b8b8b8';
  ctx.lineWidth = 6;
  for (let i = 1; i <= numRings; i++) {
    const y = (i / (numRings + 1)) * size;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
  }

  // Radial ribs (vertical lines)
  const numRibs = 24;
  ctx.strokeStyle = '#a8a8a8';
  ctx.lineWidth = 4;
  for (let i = 0; i < numRibs; i++) {
    const x = (i / numRibs) * size;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, size);
    ctx.stroke();
  }

  // Subtle groove shadows at intersections
  ctx.fillStyle = 'rgba(60, 60, 60, 0.15)';
  for (let i = 1; i <= numRings; i++) {
    const y = (i / (numRings + 1)) * size;
    for (let j = 0; j < numRibs; j++) {
      const x = (j / numRibs) * size;
      ctx.fillRect(x - 2, y - 2, 4, 4);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

/**
 * Load a texture via THREE.TextureLoader wrapped in a Promise.
 * Resolves to the loaded texture, or null on failure.
 */
function loadTextureAsync(loader, path) {
  return new Promise((resolve) => {
    loader.load(
      path,
      (texture) => resolve(texture),
      undefined,
      () => resolve(null) // on error, resolve null instead of rejecting
    );
  });
}

/**
 * Create all PBR materials for the scene.
 * Attempts to load facade textures from the given base path; falls back to
 * procedural sandstone if textures are unavailable.
 *
 * @param {string} textureBasePath - URL path prefix for facade textures
 * @returns {Promise<Object>} materials dictionary
 */
export async function createMaterials(textureBasePath = '/textures/building/uae-embassy') {
  const panelTexture = createSolarPanelTexture();
  const sandstoneTexture = createSandstoneTexture();

  // Attempt to load facade textures in parallel
  const loader = new THREE.TextureLoader();
  const directions = ['south', 'north', 'east', 'west'];
  const facadeTextures = {};

  try {
    const results = await Promise.all(
      directions.map(dir =>
        loadTextureAsync(loader, `${textureBasePath}/facade-${dir}.jpg`)
      )
    );
    directions.forEach((dir, i) => {
      facadeTextures[dir] = results[i]; // may be null if load failed
    });
  } catch (e) {
    // If Promise.all itself fails somehow, leave all as null
    directions.forEach(dir => {
      facadeTextures[dir] = null;
    });
  }

  // Helper: create a facade material for a given direction
  function makeFacadeMaterial(dir) {
    const tex = facadeTextures[dir];
    const opts = {
      roughness: 0.85,
      metalness: 0.05
    };
    if (tex) {
      opts.map = tex;
    } else {
      // Fallback: use procedural sandstone texture (clone so each face can tile independently)
      opts.map = sandstoneTexture.clone();
      opts.map.needsUpdate = true;
      opts.color = new THREE.Color(0xd4b896);
    }
    return new THREE.MeshStandardMaterial(opts);
  }

  return {
    // ── Existing materials (unchanged) ──────────────────────────────────

    // Building facade - sandstone
    sandstone: new THREE.MeshStandardMaterial({
      color: 0xd4b896,
      roughness: 0.85,
      metalness: 0.05,
      flatShading: false
    }),

    // TPO roof membrane
    tpoRoof: new THREE.MeshStandardMaterial({
      color: 0xe8e8e0,
      roughness: 0.7,
      metalness: 0.02,
      side: THREE.DoubleSide
    }),

    // Solar panels (textured)
    solarPanel: new THREE.MeshStandardMaterial({
      map: panelTexture,
      roughness: 0.2,
      metalness: 0.35,
      envMapIntensity: 0.8
    }),

    // Solar panel frame (aluminum)
    panelFrame: new THREE.MeshStandardMaterial({
      color: 0x3a3a3a,
      roughness: 0.4,
      metalness: 0.7
    }),

    // Dome marble/stone (for drum)
    domeMarble: new THREE.MeshStandardMaterial({
      color: 0xe8dcc8,
      roughness: 0.35,
      metalness: 0.08,
      envMapIntensity: 0.5
    }),

    // Dome ribbed surface (for hemisphere — visible rib pattern from 4K image)
    domeRibbed: new THREE.MeshStandardMaterial({
      color: 0xd8cbb8,
      roughness: 0.45,
      metalness: 0.08,
      bumpMap: createDomeRibBumpMap(),
      bumpScale: 1.5,
      envMapIntensity: 0.5
    }),

    // Gold finials on domes
    goldFinial: new THREE.MeshStandardMaterial({
      color: 0xffd700,
      roughness: 0.2,
      metalness: 0.9,
      envMapIntensity: 1.0
    }),

    // Parapet walls
    parapet: new THREE.MeshStandardMaterial({
      color: 0xc4a882,
      roughness: 0.8,
      metalness: 0.05
    }),

    // Glass windows (semi-transparent)
    glass: new THREE.MeshStandardMaterial({
      color: 0x88bbdd,
      roughness: 0.1,
      metalness: 0.1,
      transparent: true,
      opacity: 0.4,
      envMapIntensity: 1.0
    }),

    // Concrete/sidewalk
    concrete: new THREE.MeshStandardMaterial({
      color: 0xcccccc,
      roughness: 0.9,
      metalness: 0.0
    }),

    // Asphalt (parking/driveway)
    asphalt: new THREE.MeshStandardMaterial({
      color: 0x4a4a4a,
      roughness: 0.95,
      metalness: 0.0
    }),

    // Grass ground
    grass: new THREE.MeshStandardMaterial({
      color: 0x4a7c3f,
      roughness: 0.95,
      metalness: 0.0
    }),

    // Tree trunk (bark)
    bark: new THREE.MeshStandardMaterial({
      color: 0x5c3a1e,
      roughness: 0.95,
      metalness: 0.0
    }),

    // Tree canopy (foliage)
    foliage: new THREE.MeshStandardMaterial({
      color: 0x2d6b30,
      roughness: 0.9,
      metalness: 0.0
    }),

    // Auxiliary building
    auxiliaryWall: new THREE.MeshStandardMaterial({
      color: 0xd4b896,
      roughness: 0.85,
      metalness: 0.05
    }),

    // HVAC units - light gray metallic
    hvacUnit: new THREE.MeshStandardMaterial({
      color: 0xaaaaaa,
      roughness: 0.5,
      metalness: 0.4
    }),

    // Mechanical boxes / penthouses - medium gray
    mechanicalBox: new THREE.MeshStandardMaterial({
      color: 0x777777,
      roughness: 0.7,
      metalness: 0.2
    }),

    // ── Per-face facade materials (texture or procedural sandstone fallback) ──

    facadeSouth: makeFacadeMaterial('south'),
    facadeNorth: makeFacadeMaterial('north'),
    facadeEast:  makeFacadeMaterial('east'),
    facadeWest:  makeFacadeMaterial('west'),

    // ── New architectural detail materials ───────────────────────────────

    // Iron (fences, gates)
    iron: new THREE.MeshStandardMaterial({
      color: 0x2a2a2a,
      roughness: 0.4,
      metalness: 0.7
    }),

    // Window frame (dark aluminum)
    windowFrame: new THREE.MeshStandardMaterial({
      color: 0x3a3a3a,
      roughness: 0.3,
      metalness: 0.6
    }),

    // Door (dark wood)
    door: new THREE.MeshStandardMaterial({
      color: 0x5c3a1e,
      roughness: 0.7,
      metalness: 0.1
    }),

    // Column (light stone)
    column: new THREE.MeshStandardMaterial({
      color: 0xe0d5c0,
      roughness: 0.6,
      metalness: 0.05
    }),

    // Steel bollards
    bollardMaterial: new THREE.MeshStandardMaterial({
      color: 0x555555,
      roughness: 0.5,
      metalness: 0.3
    }),

    // Street lamp (dark metal)
    streetLampMetal: new THREE.MeshStandardMaterial({
      color: 0x333333,
      roughness: 0.3,
      metalness: 0.6
    }),

    // Flagpole (silver metal)
    flagpoleMetal: new THREE.MeshStandardMaterial({
      color: 0xcccccc,
      roughness: 0.2,
      metalness: 0.8
    }),

    // Trimmed hedge (green)
    hedgeGreen: new THREE.MeshStandardMaterial({
      color: 0x2d5a27,
      roughness: 0.95,
      metalness: 0.0
    }),

    // Neighbor building (generic beige)
    neighborBuilding: new THREE.MeshStandardMaterial({
      color: 0xc8b8a0,
      roughness: 0.85,
      metalness: 0.05
    }),

    // Road asphalt (darker road)
    roadAsphalt: new THREE.MeshStandardMaterial({
      color: 0x3a3a3a,
      roughness: 0.95,
      metalness: 0.0
    }),

    // Concrete curb
    curb: new THREE.MeshStandardMaterial({
      color: 0xbbbbbb,
      roughness: 0.9,
      metalness: 0.0
    }),

    // UAE flag fabric (green, double-sided)
    flagFabric: new THREE.MeshStandardMaterial({
      color: 0x00732f,
      roughness: 0.9,
      metalness: 0.0,
      side: THREE.DoubleSide
    }),

    // Portico / entrance canopy stone
    portico: new THREE.MeshStandardMaterial({
      color: 0xd8c8a8,
      roughness: 0.6,
      metalness: 0.05
    }),

    // Road markings (white paint)
    roadMarkings: new THREE.MeshStandardMaterial({
      color: 0xeeeeee,
      roughness: 0.8,
      metalness: 0.0
    })
  };
}
