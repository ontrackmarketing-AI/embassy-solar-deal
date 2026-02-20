/**
 * Solar panel 3D rendering using InstancedMesh
 * Section-based placement with equipment exclusion zones
 */
import * as THREE from 'three';
const PANEL_WIDTH = 3.6, PANEL_LENGTH = 6.9, PANEL_THICKNESS = 0.15;
const TILT_ANGLE = 15 * (Math.PI / 180);
const ROW_SPACING = 2.0, PANEL_GAP = 0.3, SETBACK = 6, EQUIPMENT_BUFFER = 3;

export function createPanelArray(panelPositions, materials) {
  const group = new THREE.Group();
  group.name = 'solar-panels';
  if (!panelPositions || panelPositions.length === 0) return group;
  const count = panelPositions.length;
  const panelGeo = new THREE.BoxGeometry(PANEL_WIDTH, PANEL_THICKNESS, PANEL_LENGTH);
  const instancedMesh = new THREE.InstancedMesh(panelGeo, materials.solarPanel, count);
  instancedMesh.castShadow = true;
  instancedMesh.receiveShadow = true;
  const dummy = new THREE.Object3D();
  panelPositions.forEach((pos, i) => {
    const roofY = (pos.roofHeight || 45) + 0.2;
    dummy.position.set(pos.x, roofY + Math.sin(TILT_ANGLE) * PANEL_LENGTH / 2, pos.z);
    dummy.rotation.x = -TILT_ANGLE;
    dummy.rotation.y = pos.rotation || 0;
    dummy.updateMatrix();
    instancedMesh.setMatrixAt(i, dummy.matrix);
  });
  instancedMesh.instanceMatrix.needsUpdate = true;
  group.add(instancedMesh);
  group.userData.instancedMesh = instancedMesh;
  group.userData.panelCount = count;
  return group;
}

export function calculatePanelPositions(geometry) {
  const positions = [];
  geometry.sections.forEach(section => {
    positions.push(...placePanelsOnSection(section, geometry));
  });
  return positions;
}

function getSectionBounds(section, allSections) {
  const sx1 = section.x, sz1 = section.z;
  const sx2 = section.x + section.width, sz2 = section.z + section.depth;
  let westSetback = SETBACK, eastSetback = SETBACK;
  let southSetback = SETBACK, northSetback = SETBACK;
  for (const other of allSections) {
    if (other.id === section.id) continue;
    const ox1 = other.x, oz1 = other.z;
    const ox2 = other.x + other.width, oz2 = other.z + other.depth;
    if (Math.abs(ox2 - sx1) < 1 && oz1 < sz2 && oz2 > sz1) westSetback = 0;
    if (Math.abs(ox1 - sx2) < 1 && oz1 < sz2 && oz2 > sz1) eastSetback = 0;
    if (Math.abs(oz2 - sz1) < 1 && ox1 < sx2 && ox2 > sx1) southSetback = 0;
    if (Math.abs(oz1 - sz2) < 1 && ox1 < sx2 && ox2 > sx1) northSetback = 0;
  }
  return {
    minX: sx1 + westSetback, maxX: sx2 - eastSetback,
    minZ: sz1 + southSetback, maxZ: sz2 - northSetback
  };
}

function placePanelsOnSection(section, geometry) {
  const positions = [];
  const bounds = getSectionBounds(section, geometry.sections);
  const usableWidth = bounds.maxX - bounds.minX;
  const usableDepth = bounds.maxZ - bounds.minZ;
  if (usableWidth < PANEL_WIDTH || usableDepth < PANEL_LENGTH) return positions;
  const minX = bounds.minX, maxX = bounds.maxX;
  const minZ = bounds.minZ, maxZ = bounds.maxZ;
  const stepX = PANEL_WIDTH + PANEL_GAP, stepZ = PANEL_LENGTH + ROW_SPACING;
  for (let x = minX; x + PANEL_WIDTH <= maxX; x += stepX) {
    for (let z = minZ; z + PANEL_LENGTH <= maxZ; z += stepZ) {
      const cx = x + PANEL_WIDTH / 2, cz = z + PANEL_LENGTH / 2;
      let blocked = false;
      for (const dome of geometry.domes) {
        const dx = cx - dome.x, dz = cz - dome.z;
        if (Math.sqrt(dx * dx + dz * dz) < dome.exclusionRadius) { blocked = true; break; }
      }
      if (blocked) continue;
      if (geometry.rooftopEquipment) {
        for (const equip of geometry.rooftopEquipment) {
          if (x + PANEL_WIDTH > equip.x - EQUIPMENT_BUFFER && x < equip.x + equip.width + EQUIPMENT_BUFFER &&
              z + PANEL_LENGTH > equip.z - EQUIPMENT_BUFFER && z < equip.z + equip.depth + EQUIPMENT_BUFFER) {
            blocked = true; break;
          }
        }
      }
      if (blocked) continue;
      positions.push({ x: cx, z: cz, rotation: 0, roofHeight: section.height });
    }
  }
  return positions;
}

export function getPanelStats(positions) {
  const panelWatts = 550, count = positions.length;
  const capacityKw = (count * panelWatts) / 1000;
  const totalArea = count * PANEL_WIDTH * PANEL_LENGTH;
  return {
    panelCount: count,
    capacityKw: Math.round(capacityKw * 10) / 10,
    coverageArea: Math.round(totalArea),
    annualProductionKwh: Math.round(capacityKw * 1217)
  };
}
