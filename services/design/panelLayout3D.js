/**
 * 3D-aware panel placement engine for Saudi Embassy
 * Server-side calculation for API endpoint
 * Places panels in grid on flat roof sections with fire code setbacks
 */

const { saudiEmbassyGeometry } = require('../../data/saudiEmbassyGeometry');

const PANEL_WIDTH = 3.6;   // ft (~1.1m for commercial panel)
const PANEL_LENGTH = 6.9;  // ft (~2.1m)
const PANEL_WATTS = 550;   // modern 2026 commercial panel (REC/LONGi/Trina)
const TILT_ANGLE = 15;     // degrees
const ROW_SPACING = 2.0;   // ft between rows (adequate at 15-deg tilt, lat 39)
const SETBACK = 6;         // ft fire code perimeter setback
const PANEL_GAP = 0.3;     // ft gap between panels in a row
const DC_SPECIFIC_YIELD = 1217; // kWh/kWp for DC area

/**
 * Calculate panel layout for the Saudi Embassy building
 * @returns {object} Panel positions and statistics
 */
function calculateSaudiPanelLayout() {
  const geometry = saudiEmbassyGeometry;
  const positions = [];

  // Place panels on each wing's flat roof
  geometry.wings.forEach(wing => {
    const wingPositions = placePanelsOnWing(wing, geometry.domes);
    positions.push(...wingPositions);
  });

  // Calculate statistics
  const panelCount = positions.length;
  const capacityKw = (panelCount * PANEL_WATTS) / 1000;
  const areaPerPanel = PANEL_WIDTH * PANEL_LENGTH;
  const totalCoverageArea = panelCount * areaPerPanel;
  const annualProduction = Math.round(capacityKw * DC_SPECIFIC_YIELD);

  // Total usable roof area
  const totalRoofArea = geometry.wings.reduce((sum, w) => sum + w.roofArea, 0);

  return {
    positions,
    stats: {
      panelCount,
      panelWatts: PANEL_WATTS,
      capacityKw: Math.round(capacityKw * 10) / 10,
      coverageAreaSqft: Math.round(totalCoverageArea),
      totalRoofAreaSqft: totalRoofArea,
      coveragePercent: Math.round((totalCoverageArea / totalRoofArea) * 1000) / 10,
      annualProductionKwh: annualProduction,
      tiltAngle: TILT_ANGLE,
      rowSpacing: ROW_SPACING,
      setback: SETBACK,
      domeExclusions: geometry.domes.map(d => ({
        id: d.id,
        x: d.x,
        z: d.z,
        exclusionRadius: d.exclusionRadius
      }))
    }
  };
}

function placePanelsOnWing(wing, domes) {
  const positions = [];

  const minX = wing.x + SETBACK;
  const maxX = wing.x + wing.width - SETBACK;
  const minZ = wing.z + SETBACK;
  const maxZ = wing.z + wing.depth - SETBACK;

  const stepX = PANEL_WIDTH + PANEL_GAP;
  const stepZ = PANEL_LENGTH + ROW_SPACING;

  let row = 0;
  for (let z = minZ; z + PANEL_LENGTH <= maxZ; z += stepZ) {
    let col = 0;
    for (let x = minX; x + PANEL_WIDTH <= maxX; x += stepX) {
      const cx = x + PANEL_WIDTH / 2;
      const cz = z + PANEL_LENGTH / 2;

      // Check dome exclusion zones
      let blocked = false;
      for (const dome of domes) {
        const dx = cx - dome.x;
        const dz = cz - dome.z;
        const dist = Math.sqrt(dx * dx + dz * dz);
        if (dist < dome.exclusionRadius) {
          blocked = true;
          break;
        }
      }

      if (!blocked) {
        positions.push({
          x: cx,
          z: cz,
          wingId: wing.id,
          row,
          col,
          rotation: 0 // all panels face south
        });
        col++;
      }
    }
    row++;
  }

  return positions;
}

module.exports = { calculateSaudiPanelLayout };
