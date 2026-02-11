/**
 * PBR Materials for 3D Saudi Embassy Visualization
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

export function createMaterials() {
  const panelTexture = createSolarPanelTexture();

  return {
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

    // Dome marble/stone
    domeMarble: new THREE.MeshStandardMaterial({
      color: 0xe8dcc8,
      roughness: 0.35,
      metalness: 0.08,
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
    })
  };
}
