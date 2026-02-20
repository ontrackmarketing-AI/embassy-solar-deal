/**
 * 3D-aware panel placement engine for UAE Embassy
 * Server-side calculation for API endpoint
 * Section-based placement with equipment exclusion zones
 */
const { saudiEmbassyGeometry } = require('../../data/saudiEmbassyGeometry');
const PANEL_WIDTH = 3.6, PANEL_LENGTH = 6.9, PANEL_WATTS = 550;
const ROW_SPACING = 2.0, SETBACK = 6, PANEL_GAP = 0.3, EQUIPMENT_BUFFER = 3;
const DC_SPECIFIC_YIELD = 1217;

// Detect which edges of a section are exterior (not shared with adjacent sections)
function getSectionBounds(section, allSections) {
  var sx1 = section.x, sz1 = section.z;
  var sx2 = section.x + section.width, sz2 = section.z + section.depth;
  // Start with full setback on all 4 sides
  var westSetback = SETBACK, eastSetback = SETBACK;
  var southSetback = SETBACK, northSetback = SETBACK;
  // Check if each edge is shared with another section (interior edge = no setback)
  for (var i = 0; i < allSections.length; i++) {
    var other = allSections[i];
    if (other.id === section.id) continue;
    var ox1 = other.x, oz1 = other.z;
    var ox2 = other.x + other.width, oz2 = other.z + other.depth;
    // West edge shared: another section's east edge touches our west edge
    if (Math.abs(ox2 - sx1) < 1 && oz1 < sz2 && oz2 > sz1) westSetback = 0;
    // East edge shared
    if (Math.abs(ox1 - sx2) < 1 && oz1 < sz2 && oz2 > sz1) eastSetback = 0;
    // South edge shared
    if (Math.abs(oz2 - sz1) < 1 && ox1 < sx2 && ox2 > sx1) southSetback = 0;
    // North edge shared
    if (Math.abs(oz1 - sz2) < 1 && ox1 < sx2 && ox2 > sx1) northSetback = 0;
  }
  return {
    minX: sx1 + westSetback, maxX: sx2 - eastSetback,
    minZ: sz1 + southSetback, maxZ: sz2 - northSetback
  };
}

function placePanelsOnSection(section, geometry) {
  const positions = [];
  var bounds = getSectionBounds(section, geometry.sections);
  var usableWidth = bounds.maxX - bounds.minX;
  var usableDepth = bounds.maxZ - bounds.minZ;
  if (usableWidth < PANEL_WIDTH || usableDepth < PANEL_LENGTH) return positions;
  const minX = bounds.minX, maxX = bounds.maxX;
  const minZ = bounds.minZ, maxZ = bounds.maxZ;
  const stepX = PANEL_WIDTH + PANEL_GAP, stepZ = PANEL_LENGTH + ROW_SPACING;
  let row = 0;
  for (let z = minZ; z + PANEL_LENGTH <= maxZ; z += stepZ) {
    let col = 0;
    for (let x = minX; x + PANEL_WIDTH <= maxX; x += stepX) {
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
      positions.push({ x: cx, z: cz, sectionId: section.id, roofHeight: section.height, row, col, rotation: 0 });
      col++;
    }
    row++;
  }
  return positions;
}

function calculateSaudiPanelLayout() {
  const geometry = saudiEmbassyGeometry;
  const positions = [];
  geometry.sections.forEach(section => {
    positions.push(...placePanelsOnSection(section, geometry));
  });
  const panelCount = positions.length;
  const capacityKw = (panelCount * PANEL_WATTS) / 1000;
  const totalCoverageArea = panelCount * PANEL_WIDTH * PANEL_LENGTH;
  const totalRoofArea = geometry.roof.flatArea;
  return {
    positions,
    stats: {
      panelCount, panelWatts: PANEL_WATTS,
      capacityKw: Math.round(capacityKw * 10) / 10,
      coverageAreaSqft: Math.round(totalCoverageArea),
      totalRoofAreaSqft: totalRoofArea,
      coveragePercent: Math.round((totalCoverageArea / totalRoofArea) * 1000) / 10,
      annualProductionKwh: Math.round(capacityKw * DC_SPECIFIC_YIELD),
      tiltAngle: 15, rowSpacing: ROW_SPACING, setback: SETBACK,
      domeExclusions: geometry.domes.map(d => ({ id: d.id, x: d.x, z: d.z, exclusionRadius: d.exclusionRadius })),
      equipmentExclusions: (geometry.rooftopEquipment || []).map(e => ({ id: e.id, x: e.x, z: e.z, width: e.width, depth: e.depth, buffer: EQUIPMENT_BUFFER }))
    }
  };
}
module.exports = { calculateSaudiPanelLayout };
