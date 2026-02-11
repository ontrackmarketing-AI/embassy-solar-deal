/**
 * Panel position calculator for visual roof layout diagrams.
 * Takes roof dimensions, panel specs, and fire code rules to produce
 * exact (x, y) positions for every panel on the roof.
 */
const { fireCodeRules } = require('../../data/fireCode');

/**
 * Calculate individual panel positions on the roof.
 * @param {object} params
 * @param {number} params.roofWidth - Roof width in feet
 * @param {number} params.roofLength - Roof length in feet
 * @param {object} params.panel - Panel object with dimensions (mm), wattage
 * @param {number} params.totalPanelsNeeded - Total panels to place
 * @param {number} params.panelsOnRoof - Max panels that fit on roof
 * @returns {object} Layout data with panel positions, zones, pathways, setback
 */
function calculatePanelPositions(params) {
  const {
    roofWidth = 200,
    roofLength = 100,
    panel,
    totalPanelsNeeded = 518,
    panelsOnRoof
  } = params;

  const setback = fireCodeRules.perimeterSetback;
  const pathwayW = fireCodeRules.pathwayWidth;
  const pathwayInterval = fireCodeRules.pathwayInterval;

  // Panel dimensions in feet (landscape orientation)
  const panelW = panel.dimensions.length / 304.8;  // longer side horizontal
  const panelH = panel.dimensions.width / 304.8;   // shorter side vertical
  const rowSpacingFactor = 1.5;
  const rowHeight = panelH * rowSpacingFactor;      // row pitch with spacing
  const colGap = 0.25;  // 3-inch gap between panels in a row

  // Usable rectangle after perimeter setback
  const usableX = setback;
  const usableY = setback;
  const usableW = roofWidth - 2 * setback;
  const usableH = roofLength - 2 * setback;

  if (usableW <= 0 || usableH <= 0) {
    return emptyResult(roofWidth, roofLength, setback, panel);
  }

  // Determine pathways needed in each dimension
  const pathwaysX = Math.max(0, Math.floor(usableW / pathwayInterval));
  const pathwaysY = Math.max(0, Math.floor(usableH / pathwayInterval));

  // Build zones by splitting usable area with pathways
  const zones = [];
  const pathways = [];

  // Vertical pathways (split along width)
  const verticalSplits = [];
  if (pathwaysX > 0) {
    const sectionWidth = usableW / (pathwaysX + 1);
    for (let i = 1; i <= pathwaysX; i++) {
      const px = usableX + sectionWidth * i - pathwayW / 2;
      verticalSplits.push(px);
      pathways.push({
        x: px,
        y: usableY,
        w: pathwayW,
        h: usableH,
        orientation: 'vertical'
      });
    }
  }

  // Horizontal pathways (split along length)
  const horizontalSplits = [];
  if (pathwaysY > 0) {
    const sectionHeight = usableH / (pathwaysY + 1);
    for (let i = 1; i <= pathwaysY; i++) {
      const py = usableY + sectionHeight * i - pathwayW / 2;
      horizontalSplits.push(py);
      pathways.push({
        x: usableX,
        y: py,
        w: usableW,
        h: pathwayW,
        orientation: 'horizontal'
      });
    }
  }

  // Create zone boundaries from pathway intersections
  const xEdges = [usableX];
  verticalSplits.forEach(px => {
    xEdges.push(px);
    xEdges.push(px + pathwayW);
  });
  xEdges.push(usableX + usableW);

  const yEdges = [usableY];
  horizontalSplits.forEach(py => {
    yEdges.push(py);
    yEdges.push(py + pathwayW);
  });
  yEdges.push(usableY + usableH);

  let zoneId = 0;
  for (let yi = 0; yi < yEdges.length - 1; yi += 2) {
    for (let xi = 0; xi < xEdges.length - 1; xi += 2) {
      const zx = xEdges[xi];
      const zy = yEdges[yi];
      const zw = xEdges[xi + 1] - xEdges[xi];
      const zh = yEdges[yi + 1] - yEdges[yi];
      if (zw > panelW && zh > rowHeight) {
        zones.push({
          id: zoneId++,
          x: zx,
          y: zy,
          w: zw,
          h: zh,
          type: 'roof'
        });
      }
    }
  }

  // Place panels in each zone
  const panels = [];
  let panelNum = 0;
  const maxPanels = panelsOnRoof || totalPanelsNeeded;

  for (const zone of zones) {
    if (panelNum >= maxPanels) break;

    const rows = Math.floor(zone.h / rowHeight);
    const cols = Math.floor(zone.w / (panelW + colGap));

    for (let r = 0; r < rows; r++) {
      if (panelNum >= maxPanels) break;
      for (let c = 0; c < cols; c++) {
        if (panelNum >= maxPanels) break;

        const x = zone.x + c * (panelW + colGap);
        const y = zone.y + r * rowHeight;

        // Verify panel fits within zone
        if (x + panelW <= zone.x + zone.w && y + panelH <= zone.y + zone.h) {
          panels.push({
            id: panelNum + 1,
            x: Math.round(x * 100) / 100,
            y: Math.round(y * 100) / 100,
            w: Math.round(panelW * 100) / 100,
            h: Math.round(panelH * 100) / 100,
            row: r,
            col: c,
            zone: zone.id,
            watts: panel.wattage
          });
          panelNum++;
        }
      }
    }
  }

  // Supplemental carport area (if needed)
  const supplementalPanels = Math.max(0, totalPanelsNeeded - panels.length);
  let carport = null;
  if (supplementalPanels > 0) {
    const carportCols = Math.min(supplementalPanels, 20);
    const carportRows = Math.ceil(supplementalPanels / carportCols);
    const carportW = carportCols * (panelW + colGap);
    const carportH = carportRows * rowHeight;
    carport = {
      x: setback,
      y: roofLength + 10,
      w: Math.round(carportW * 100) / 100,
      h: Math.round(carportH * 100) / 100,
      panelCount: supplementalPanels
    };
  }

  // Coverage stats
  const totalPanelArea = panels.length * panelW * panelH;
  const roofArea = roofWidth * roofLength;

  return {
    roof: {
      width: roofWidth,
      length: roofLength,
      area: roofArea
    },
    setback: {
      distance: setback,
      rect: {
        x: 0,
        y: 0,
        w: roofWidth,
        h: roofLength,
        insetX: setback,
        insetY: setback,
        innerW: usableW,
        innerH: usableH
      }
    },
    pathways,
    zones,
    panels,
    carport,
    stats: {
      totalPlaced: panels.length,
      totalNeeded: totalPanelsNeeded,
      supplemental: supplementalPanels,
      roofCoveragePercent: Math.round((totalPanelArea / roofArea) * 1000) / 10,
      usableAreaSqFt: Math.round(usableW * usableH),
      panelAreaSqFt: Math.round(totalPanelArea),
      panelWidthFt: Math.round(panelW * 100) / 100,
      panelHeightFt: Math.round(panelH * 100) / 100,
      rowSpacing: Math.round(rowHeight * 100) / 100
    },
    panelSpec: {
      manufacturer: panel.manufacturer,
      model: panel.model,
      wattage: panel.wattage
    }
  };
}

function emptyResult(roofWidth, roofLength, setback, panel) {
  return {
    roof: { width: roofWidth, length: roofLength, area: roofWidth * roofLength },
    setback: {
      distance: setback,
      rect: { x: 0, y: 0, w: roofWidth, h: roofLength, insetX: setback, insetY: setback, innerW: 0, innerH: 0 }
    },
    pathways: [],
    zones: [],
    panels: [],
    carport: null,
    stats: {
      totalPlaced: 0, totalNeeded: 0, supplemental: 0,
      roofCoveragePercent: 0, usableAreaSqFt: 0, panelAreaSqFt: 0,
      panelWidthFt: 0, panelHeightFt: 0, rowSpacing: 0
    },
    panelSpec: { manufacturer: panel.manufacturer, model: panel.model, wattage: panel.wattage }
  };
}

module.exports = { calculatePanelPositions };
