/**
 * Solar panel 3D rendering using InstancedMesh
 * Single draw call for all ~750 panels = guaranteed 60fps
 */

import * as THREE from 'three';

const PANEL_WIDTH = 3.6;   // ~1.1m commercial panel width in ft
const PANEL_LENGTH = 6.9;  // ~2.1m commercial panel length in ft
const PANEL_THICKNESS = 0.15;
const TILT_ANGLE = 15 * (Math.PI / 180); // 15 degrees south-facing tilt
const ROW_SPACING = 2.0;   // ft between rows
const PANEL_GAP = 0.3;     // ft gap between panels

export function createPanelArray(panelPositions, materials) {
  const group = new THREE.Group();
  group.name = 'solar-panels';

  if (!panelPositions || panelPositions.length === 0) return group;

  const count = panelPositions.length;

  // Panel face (textured top surface)
  const panelGeo = new THREE.BoxGeometry(PANEL_WIDTH, PANEL_THICKNESS, PANEL_LENGTH);
  const instancedMesh = new THREE.InstancedMesh(panelGeo, materials.solarPanel, count);
  instancedMesh.castShadow = true;
  instancedMesh.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const roofY = 45.2; // slightly above roof surface

  panelPositions.forEach((pos, i) => {
    dummy.position.set(pos.x, roofY + Math.sin(TILT_ANGLE) * PANEL_LENGTH / 2, pos.z);
    dummy.rotation.x = -TILT_ANGLE; // tilt south
    dummy.rotation.y = pos.rotation || 0;
    dummy.updateMatrix();
    instancedMesh.setMatrixAt(i, dummy.matrix);
  });

  instancedMesh.instanceMatrix.needsUpdate = true;
  group.add(instancedMesh);

  // Store reference for toggling
  group.userData.instancedMesh = instancedMesh;
  group.userData.panelCount = count;

  return group;
}

/**
 * Calculate panel positions for all roof sections
 * Avoids dome exclusion zones, respects fire code setbacks
 */
export function calculatePanelPositions(geometry) {
  const positions = [];
  const setback = 6; // ft fire code

  geometry.wings.forEach(wing => {
    const minX = wing.x + setback;
    const maxX = wing.x + wing.width - setback;
    const minZ = wing.z + setback;
    const maxZ = wing.z + wing.depth - setback;

    // Grid layout
    const stepX = PANEL_WIDTH + PANEL_GAP;
    const stepZ = PANEL_LENGTH + ROW_SPACING;

    for (let x = minX; x + PANEL_WIDTH <= maxX; x += stepX) {
      for (let z = minZ; z + PANEL_LENGTH <= maxZ; z += stepZ) {
        const cx = x + PANEL_WIDTH / 2;
        const cz = z + PANEL_LENGTH / 2;

        // Check dome exclusion zones
        let blocked = false;
        for (const dome of geometry.domes) {
          const dx = cx - dome.x;
          const dz = cz - dome.z;
          const dist = Math.sqrt(dx * dx + dz * dz);
          if (dist < dome.exclusionRadius) {
            blocked = true;
            break;
          }
        }

        if (!blocked) {
          positions.push({ x: cx, z: cz, rotation: 0 });
        }
      }
    }
  });

  return positions;
}

export function getPanelStats(positions) {
  const panelWatts = 550;
  const count = positions.length;
  const capacityKw = (count * panelWatts) / 1000;
  const areaPerPanel = PANEL_WIDTH * PANEL_LENGTH;
  const totalArea = count * areaPerPanel;
  const annualProduction = Math.round(capacityKw * 1217); // DC specific yield

  return {
    panelCount: count,
    capacityKw: Math.round(capacityKw * 10) / 10,
    coverageArea: Math.round(totalArea),
    annualProductionKwh: annualProduction
  };
}
