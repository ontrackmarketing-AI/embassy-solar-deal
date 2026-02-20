#!/usr/bin/env node
/**
 * generate-aerial-overlay.js
 * Composites 580W solar panel layout onto the aerial drone photo.
 *
 * Usage:
 *   node scripts/generate-aerial-overlay.js              # Full annotated + clean versions
 *   node scripts/generate-aerial-overlay.js --calibrate   # Building wireframe only (for tuning)
 *
 * Output:
 *   aerial-panel-overlay.png       - Full annotated version (title, stats, legend)
 *   aerial-panel-overlay-clean.png - Clean version (panels + zones only, for video)
 */

const sharp = require('sharp');
const path = require('path');
const fs = require('fs');
const { saudiEmbassyGeometry } = require('../data/saudiEmbassyGeometry');
const { fireCodeRules } = require('../data/fireCode');

// ─── 580W Panel Specs ────────────────────────────────────────────────────────
const PANEL_W_FT = 7.47;   // Landscape width (2,278mm)
const PANEL_H_FT = 3.72;   // Landscape height (1,134mm)
const PANEL_WATTS = 580;
const ROW_SPACING = 1.0;   // Between rows (ballasted low-tilt system, 10 deg)
const PANEL_GAP = 0.2;     // Between adjacent panels in a row
const SETBACK = fireCodeRules.perimeterSetback; // 6ft
const EQUIPMENT_BUFFER = 2; // 2ft around each equipment unit (NEC clearance)
const DOME_CLEARANCE = 2;  // 2ft clearance from dome drum edge (minimum fire access)
const DC_SPECIFIC_YIELD = 1217; // kWh/kW for DC area

// ─── Image & Calibration ────────────────────────────────────────────────────
let IMG_W = 5504;  // Updated from metadata at runtime
let IMG_H = 3072;
const AERIAL_PATH = path.resolve(__dirname, '..', 'embassy photos 3522', 'areial view enhanced.jpeg');
const OUTPUT_DIR = path.resolve(__dirname, '..');

// Calibration: maps building geometry (feet) → image pixels
// Uses PIECEWISE X-scaling to match both dome center AND building edges.
// The geometry proportions don't match the real building (west side is wider
// in reality than geometry suggests), so we use different scaleX on each side
// of the main dome.
//
// Anchor points (geometry → pixel):
//   West parapet (x=0)   → pixel 670   (building left edge)
//   Main dome   (x=66)   → pixel 2700  (dome center)
//   East platform(x=146) → pixel 4350  (building right edge)
//   NW corner top(z=106) → pixel 200   (building top edge)
//   SW corner bot(z=-19) → pixel 2830  (building bottom edge)
const CAL = {
  domeX: 66,         // geometry x of main dome center
  domePx: 2720,      // pixel x of main dome center
  scaleX_west: 30.8, // pixels/ft for x <= domeX  (dome to west edge)
  scaleX_east: 20.6, // pixels/ft for x > domeX   (dome to east edge)
  originY: 2420,     // pixel y of geometry z=0
  scaleY: 21.0,      // pixels/ft in Y (uniform)
};

// ─── Building Outer Perimeter ────────────────────────────────────────────────
// Manually traced clockwise from NW corner top-left.
// Includes all sections + infills merged into one polygon.
const BUILDING_PERIMETER = [
  [0, 106],    // NW corner top-left
  [30, 106],   // NW corner ext top-right (extended to x=30)
  [30, 87],    // NW corner ext bottom-right → north arm level
  [102, 87],   // North arms top-right
  [102, 102],  // NE corner top-left (step up)
  [114, 102],  // NE corner top-right
  [114, 61],   // NE area right edge down to east block level
  [123, 61],   // East block top-right
  [123, 53],   // East block → east platform junction
  [146, 53],   // East platform top-right
  [146, 33],   // East platform bottom-right
  [123, 33],   // East platform → east block junction
  [123, 26],   // East block bottom-right
  [118, 26],   // SE infill right edge at south arm level
  [118, -12],  // SE area right edge down to SE corner bottom
  [102, -12],  // SE corner bottom-left
  [102, 0],    // SE area left edge up to south arm level
  [30, 0],     // South arms bottom-left → SW corner ext
  [30, -19],   // SW corner ext bottom-right
  [0, -19],    // SW corner bottom-left
  // closes back to (0, 106) via west edge
];

// ─── Coordinate Transform (piecewise X) ─────────────────────────────────────
function ftToPixelX(x) {
  if (x <= CAL.domeX) {
    return CAL.domePx - (CAL.domeX - x) * CAL.scaleX_west;
  } else {
    return CAL.domePx + (x - CAL.domeX) * CAL.scaleX_east;
  }
}
function ftToPixelY(z) { return CAL.originY - z * CAL.scaleY; }
function getLocalScaleX(x) {
  return x <= CAL.domeX ? CAL.scaleX_west : CAL.scaleX_east;
}
function ftToPixelW(w, atX) {
  // Use local scaleX at position atX (defaults to west side)
  return w * getLocalScaleX(atX || 0);
}
function ftToPixelH(h) { return h * CAL.scaleY; }

// ─── Panel Placement (adapted from panelLayout3D.js for 580W) ───────────────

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
    minZ: sz1 + southSetback, maxZ: sz2 - northSetback,
    westSetback, eastSetback, southSetback, northSetback
  };
}

// Compute dome exclusion radius for panel placement:
// Use drum radius + fire pathway clearance instead of visualization exclusionRadius
function getDomeExclusion(dome) {
  return (dome.drumRadius || dome.radius) + DOME_CLEARANCE;
}

function tryPlacePanels(bounds, panelW, panelH, landscape, sectionId, geometry) {
  const panels = [];
  const stepX = panelW + PANEL_GAP;
  const stepZ = panelH + ROW_SPACING;

  for (let z = bounds.minZ; z + panelH <= bounds.maxZ; z += stepZ) {
    for (let x = bounds.minX; x + panelW <= bounds.maxX; x += stepX) {
      const cx = x + panelW / 2;
      const cz = z + panelH / 2;
      let blocked = false;

      // Dome exclusion (using drum radius + clearance)
      for (const dome of geometry.domes) {
        const dx = cx - dome.x, dz = cz - dome.z;
        const exclR = getDomeExclusion(dome);
        if (Math.sqrt(dx * dx + dz * dz) < exclR) {
          blocked = true; break;
        }
      }
      if (blocked) continue;

      // Equipment exclusion
      for (const equip of geometry.rooftopEquipment) {
        if (x + panelW > equip.x - EQUIPMENT_BUFFER &&
            x < equip.x + equip.width + EQUIPMENT_BUFFER &&
            z + panelH > equip.z - EQUIPMENT_BUFFER &&
            z < equip.z + equip.depth + EQUIPMENT_BUFFER) {
          blocked = true; break;
        }
      }
      if (blocked) continue;

      panels.push({
        x, z, w: panelW, h: panelH,
        cx, cz,
        sectionId,
        landscape
      });
    }
  }
  return panels;
}

function placePanelsOnSection(section, geometry) {
  const bounds = getSectionBounds(section, geometry.sections);
  const usableWidth = bounds.maxX - bounds.minX;
  const usableDepth = bounds.maxZ - bounds.minZ;

  // Try both orientations and pick whichever yields more panels
  const landscapePanels = (usableWidth >= PANEL_W_FT && usableDepth >= PANEL_H_FT)
    ? tryPlacePanels(bounds, PANEL_W_FT, PANEL_H_FT, true, section.id, geometry)
    : [];
  const portraitPanels = (usableWidth >= PANEL_H_FT && usableDepth >= PANEL_W_FT)
    ? tryPlacePanels(bounds, PANEL_H_FT, PANEL_W_FT, false, section.id, geometry)
    : [];

  return landscapePanels.length >= portraitPanels.length ? landscapePanels : portraitPanels;
}

// Additional roof sections not defined in the geometry file:
// Re-entrant corners between the cross arms have flat roof visible in aerial photo.
// Also includes extended coverage of visible flat roof areas.
const INFILL_SECTIONS = [
  // NW re-entrant: between west wing top, north arm west, and NW corner
  { id: 'nw-infill', label: 'NW Re-entrant Roof', x: 0,   z: 61,  width: 30, depth: 26, height: 45, type: 'cross' },
  // SW re-entrant: between west wing bottom, south arm west, and SW corner
  { id: 'sw-infill', label: 'SW Re-entrant Roof', x: 0,   z: 0,   width: 30, depth: 26, height: 45, type: 'cross' },
  // NE gap: between north arm east, east block, and NE step
  { id: 'ne-infill', label: 'NE Infill',          x: 102, z: 61,  width: 12, depth: 14, height: 42, type: 'step' },
  // SE gap: between south arm east, east block, and SE step
  { id: 'se-infill', label: 'SE Infill',          x: 102, z: 12,  width: 16, depth: 14, height: 40, type: 'step' },
  // NW corner roof extension (visible flat roof on NW corner section)
  { id: 'nw-corner-ext', label: 'NW Corner Roof', x: 0,  z: 87,  width: 30, depth: 19, height: 35, type: 'corner' },
  // SW corner roof extension
  { id: 'sw-corner-ext', label: 'SW Corner Roof', x: 0,  z: -19, width: 30, depth: 19, height: 35, type: 'corner' },
];

function calculateFullLayout() {
  const geometry = saudiEmbassyGeometry;
  const allPanels = [];
  const sectionStats = [];

  // Combine original sections with infill sections for adjacency detection
  const allSections = [...geometry.sections, ...INFILL_SECTIONS];
  const extendedGeometry = { ...geometry, sections: allSections };

  for (const section of allSections) {
    const panels = placePanelsOnSection(section, extendedGeometry);
    allPanels.push(...panels);
    if (panels.length > 0) {
      sectionStats.push({
        id: section.id,
        label: section.label,
        count: panels.length,
        orientation: panels[0].landscape ? 'landscape' : 'portrait'
      });
    }
  }

  const panelCount = allPanels.length;
  const capacityKw = (panelCount * PANEL_WATTS) / 1000;
  const annualKwh = Math.round(capacityKw * DC_SPECIFIC_YIELD);
  const coverageArea = allPanels.reduce((sum, p) => sum + p.w * p.h, 0);

  return {
    panels: allPanels,
    stats: {
      panelCount,
      capacityKw: Math.round(capacityKw * 10) / 10,
      annualKwh,
      coverageAreaSqft: Math.round(coverageArea),
      coveragePercent: Math.round((coverageArea / geometry.roof.flatArea) * 1000) / 10,
      sectionStats
    }
  };
}

// ─── SVG Generation ──────────────────────────────────────────────────────────

function svgRect(x, z, w, h, fill, stroke, strokeWidth, opts = {}) {
  // Compute left and right pixel positions independently (handles piecewise scaleX)
  const pxLeft = ftToPixelX(x);
  const pxRight = ftToPixelX(x + w);
  const pyTop = ftToPixelY(z + h); // z+h is the north edge = top in pixels
  const pw = pxRight - pxLeft;
  const ph = ftToPixelH(h);
  const dash = opts.dash ? ` stroke-dasharray="${opts.dash}"` : '';
  const opacity = opts.opacity ? ` opacity="${opts.opacity}"` : '';
  const rx = opts.rx ? ` rx="${opts.rx}"` : '';
  return `<rect x="${pxLeft.toFixed(1)}" y="${pyTop.toFixed(1)}" width="${pw.toFixed(1)}" height="${ph.toFixed(1)}" fill="${fill}" stroke="${stroke}" stroke-width="${strokeWidth}"${dash}${opacity}${rx}/>`;
}

function svgCircle(cx, cz, radiusFt, fill, stroke, strokeWidth, opts = {}) {
  const px = ftToPixelX(cx);
  const py = ftToPixelY(cz);
  // Use local scaleX at circle center for X radius
  const rx = radiusFt * getLocalScaleX(cx);
  const ry = radiusFt * CAL.scaleY;
  const dash = opts.dash ? ` stroke-dasharray="${opts.dash}"` : '';
  const opacity = opts.opacity ? ` opacity="${opts.opacity}"` : '';
  return `<ellipse cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}" fill="${fill}" stroke="${stroke}" stroke-width="${strokeWidth}"${dash}${opacity}/>`;
}

function perimeterToSvgPoints(perimeter) {
  return perimeter.map(([x, z]) =>
    `${ftToPixelX(x).toFixed(1)},${ftToPixelY(z).toFixed(1)}`
  ).join(' ');
}

function buildSvg(layout, { annotated = true, calibrate = false, setbackOnly = false } = {}) {
  const geo = saudiEmbassyGeometry;
  const lines = [];

  lines.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${IMG_W}" height="${IMG_H}" viewBox="0 0 ${IMG_W} ${IMG_H}">`);

  // ── Layer 1: Building perimeter polygon (always shown) ──
  const perimeterPoints = perimeterToSvgPoints(BUILDING_PERIMETER);
  const perimeterColor = (calibrate || setbackOnly) ? '#00ffff' : 'rgba(255,255,255,0.4)';
  const perimeterWidth = (calibrate || setbackOnly) ? 4 : 1.5;
  lines.push(`<polygon points="${perimeterPoints}" fill="none" stroke="${perimeterColor}" stroke-width="${perimeterWidth}" stroke-linejoin="miter"/>`);

  // ── Layer 1b: Section outlines ──
  const allSectionsForSvg = [...geo.sections, ...INFILL_SECTIONS];
  for (const sec of allSectionsForSvg) {
    if (calibrate) {
      const color = sectionColor(sec.type);
      lines.push(svgRect(sec.x, sec.z, sec.width, sec.depth,
        'none', color, 2.5));
      const px = ftToPixelX(sec.x + sec.width / 2);
      const py = ftToPixelY(sec.z + sec.depth / 2);
      lines.push(`<text x="${px.toFixed(0)}" y="${py.toFixed(0)}" text-anchor="middle" dominant-baseline="middle" font-family="Arial, sans-serif" font-size="16" fill="${color}" font-weight="bold">${sec.id}</text>`);
    } else if (setbackOnly) {
      // Light fill to show roof sections
      lines.push(svgRect(sec.x, sec.z, sec.width, sec.depth,
        'rgba(100,200,255,0.08)', 'rgba(100,200,255,0.3)', 1, { dash: '6,4' }));
    } else {
      lines.push(svgRect(sec.x, sec.z, sec.width, sec.depth,
        'none', 'rgba(255,255,255,0.2)', 1, { dash: '8,4' }));
    }
  }

  // ── Layer 2: Dome outlines ──
  for (const dome of geo.domes) {
    if (calibrate || setbackOnly) {
      // Show actual dome drum
      lines.push(svgCircle(dome.x, dome.z, dome.drumRadius || dome.radius,
        'rgba(255,100,0,0.1)', '#ff6600', 3));
      lines.push(`<text x="${ftToPixelX(dome.x).toFixed(0)}" y="${(ftToPixelY(dome.z) - ftToPixelH(dome.drumRadius || dome.radius) - 12).toFixed(0)}" text-anchor="middle" font-family="Arial, sans-serif" font-size="18" fill="#ff6600" font-weight="bold">${dome.label || dome.id}</text>`);
    }
    // Exclusion radius (drum radius + fire clearance)
    const exclColor = (calibrate || setbackOnly) ? 'rgba(255,140,0,0.15)' : 'none';
    lines.push(svgCircle(dome.x, dome.z, getDomeExclusion(dome),
      exclColor, 'rgba(255,165,0,0.8)', (calibrate || setbackOnly) ? 3 : 2, { dash: '12,6' }));
  }

  // ── Layer 3: Equipment zones ──
  for (const equip of geo.rooftopEquipment) {
    const buf = EQUIPMENT_BUFFER;
    if (calibrate || setbackOnly) {
      // Show actual equipment footprint
      lines.push(svgRect(equip.x, equip.z, equip.width, equip.depth,
        'rgba(255,100,100,0.3)', '#ff4444', 2));
    }
    // Buffered exclusion zone
    const bufFill = (calibrate || setbackOnly) ? 'rgba(255,200,0,0.15)' : 'rgba(255,200,0,0.1)';
    lines.push(svgRect(equip.x - buf, equip.z - buf,
      equip.width + 2 * buf, equip.depth + 2 * buf,
      bufFill, 'rgba(255,200,0,0.6)', 1.5, { dash: '4,3' }));
  }

  // ── Layer 4: Fire setback zones (inset from exterior edges) ──
  if (!calibrate) {
    const allSecForSetback = [...geo.sections, ...INFILL_SECTIONS];
    const setbackColor = setbackOnly ? 'rgba(255,50,50,0.8)' : 'rgba(220,50,50,0.5)';
    const setbackWidth = setbackOnly ? 3 : 1.5;
    for (const sec of allSecForSetback) {
      const bounds = getSectionBounds(sec, allSecForSetback);
      const sx1 = sec.x, sz1 = sec.z;
      const sx2 = sec.x + sec.width, sz2 = sec.z + sec.depth;

      if (bounds.westSetback > 0) {
        const x1 = ftToPixelX(sx1 + SETBACK);
        const y1 = ftToPixelY(sz2), y2 = ftToPixelY(sz1);
        lines.push(`<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x1.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${setbackColor}" stroke-width="${setbackWidth}" stroke-dasharray="10,5"/>`);
      }
      if (bounds.eastSetback > 0) {
        const x1 = ftToPixelX(sx2 - SETBACK);
        const y1 = ftToPixelY(sz2), y2 = ftToPixelY(sz1);
        lines.push(`<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x1.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${setbackColor}" stroke-width="${setbackWidth}" stroke-dasharray="10,5"/>`);
      }
      if (bounds.southSetback > 0) {
        const x1 = ftToPixelX(sx1), x2p = ftToPixelX(sx2);
        const y1 = ftToPixelY(sz1 + SETBACK);
        lines.push(`<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2p.toFixed(1)}" y2="${y1.toFixed(1)}" stroke="${setbackColor}" stroke-width="${setbackWidth}" stroke-dasharray="10,5"/>`);
      }
      if (bounds.northSetback > 0) {
        const x1 = ftToPixelX(sx1), x2p = ftToPixelX(sx2);
        const y1 = ftToPixelY(sz2 - SETBACK);
        lines.push(`<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2p.toFixed(1)}" y2="${y1.toFixed(1)}" stroke="${setbackColor}" stroke-width="${setbackWidth}" stroke-dasharray="10,5"/>`);
      }
    }
  }

  if (calibrate) {
    // Draw crosshairs at coordinate origin
    const ox = ftToPixelX(0), oy = ftToPixelY(0);
    lines.push(`<line x1="${ox - 40}" y1="${oy}" x2="${ox + 40}" y2="${oy}" stroke="#00ff00" stroke-width="2"/>`);
    lines.push(`<line x1="${ox}" y1="${oy - 40}" x2="${ox}" y2="${oy + 40}" stroke="#00ff00" stroke-width="2"/>`);
    lines.push(`<text x="${ox + 5}" y="${oy - 10}" font-family="Arial, sans-serif" font-size="14" fill="#00ff00">Origin (0,0)</text>`);

    // Draw dome center markers
    for (const dome of geo.domes) {
      const dx = ftToPixelX(dome.x), dy = ftToPixelY(dome.z);
      lines.push(`<line x1="${dx - 20}" y1="${dy}" x2="${dx + 20}" y2="${dy}" stroke="#ff6600" stroke-width="2"/>`);
      lines.push(`<line x1="${dx}" y1="${dy - 20}" x2="${dx}" y2="${dy + 20}" stroke="#ff6600" stroke-width="2"/>`);
    }

    // Calibration info text
    lines.push(`<rect x="20" y="20" width="620" height="220" fill="rgba(0,0,0,0.85)" rx="8"/>`);
    lines.push(`<text x="40" y="55" font-family="Arial, sans-serif" font-size="22" fill="#00ffff" font-weight="bold">CALIBRATION MODE (Piecewise X)</text>`);
    lines.push(`<text x="40" y="85" font-family="Arial, sans-serif" font-size="16" fill="#ffffff">Dome anchor: x=${CAL.domeX} → px ${CAL.domePx}</text>`);
    lines.push(`<text x="40" y="110" font-family="Arial, sans-serif" font-size="16" fill="#ffffff">scaleX: west=${CAL.scaleX_west}  east=${CAL.scaleX_east}  scaleY=${CAL.scaleY}</text>`);
    lines.push(`<text x="40" y="135" font-family="Arial, sans-serif" font-size="16" fill="#ffffff">originY=${CAL.originY}</text>`);
    lines.push(`<text x="40" y="162" font-family="Arial, sans-serif" font-size="14" fill="#00ffff">Cyan = building perimeter polygon</text>`);
    lines.push(`<text x="40" y="182" font-family="Arial, sans-serif" font-size="14" fill="#00ff00">Green crosshair = origin (0,0)</text>`);
    lines.push(`<text x="40" y="202" font-family="Arial, sans-serif" font-size="14" fill="#ff6600">Orange = dome centers &amp; exclusion zones</text>`);
    lines.push(`<text x="40" y="222" font-family="Arial, sans-serif" font-size="14" fill="#ff4444">Red = equipment  Yellow = equipment buffer</text>`);
  }

  if (setbackOnly) {
    // Setback-only mode legend
    lines.push(`<rect x="20" y="20" width="600" height="240" fill="rgba(0,0,0,0.85)" rx="8"/>`);
    lines.push(`<text x="40" y="55" font-family="Arial, sans-serif" font-size="24" fill="#ffffff" font-weight="bold">BUILDING OUTLINE &amp; FIRE SETBACK ZONES</text>`);
    lines.push(`<text x="40" y="85" font-family="Arial, sans-serif" font-size="16" fill="#ffffff">3522 International Court NW - Embassy Roof</text>`);

    // Legend items
    lines.push(`<line x1="40" y1="115" x2="80" y2="115" stroke="#00ffff" stroke-width="4"/>`);
    lines.push(`<text x="90" y="120" font-family="Arial, sans-serif" font-size="15" fill="#00ffff">Building Perimeter (parapet edge)</text>`);

    lines.push(`<line x1="40" y1="142" x2="80" y2="142" stroke="rgba(255,50,50,0.8)" stroke-width="3" stroke-dasharray="10,5"/>`);
    lines.push(`<text x="90" y="147" font-family="Arial, sans-serif" font-size="15" fill="#ff5050">${SETBACK}ft Fire Code Setback (no panels here)</text>`);

    lines.push(`<ellipse cx="60" cy="170" rx="20" ry="15" fill="none" stroke="rgba(255,165,0,0.8)" stroke-width="3" stroke-dasharray="8,4"/>`);
    lines.push(`<text x="90" y="175" font-family="Arial, sans-serif" font-size="15" fill="#ffa500">Dome Exclusion Zone (drum radius + ${DOME_CLEARANCE}ft)</text>`);

    lines.push(`<rect x="40" y="190" width="40" height="16" fill="rgba(255,100,100,0.3)" stroke="#ff4444" stroke-width="2"/>`);
    lines.push(`<text x="90" y="203" font-family="Arial, sans-serif" font-size="15" fill="#ff4444">Rooftop Equipment</text>`);

    lines.push(`<rect x="40" y="218" width="40" height="16" fill="rgba(255,200,0,0.15)" stroke="rgba(255,200,0,0.6)" stroke-width="1.5" stroke-dasharray="4,3"/>`);
    lines.push(`<text x="90" y="231" font-family="Arial, sans-serif" font-size="15" fill="#ffcc00">Equipment Buffer (${EQUIPMENT_BUFFER}ft clearance)</text>`);

    // Label sections
    for (const sec of allSectionsForSvg) {
      const px = ftToPixelX(sec.x + sec.width / 2);
      const py = ftToPixelY(sec.z + sec.depth / 2);
      lines.push(`<text x="${px.toFixed(0)}" y="${py.toFixed(0)}" text-anchor="middle" dominant-baseline="middle" font-family="Arial, sans-serif" font-size="13" fill="rgba(200,200,200,0.6)">${sec.label || sec.id}</text>`);
    }
  }

  if (!calibrate && !setbackOnly) {
    // ── Layer 5: Solar panels ──
    for (const panel of layout.panels) {
      const px = ftToPixelX(panel.x);
      const py = ftToPixelY(panel.z + panel.h);
      const pw = ftToPixelW(panel.w);
      const ph = ftToPixelH(panel.h);
      lines.push(`<rect x="${px.toFixed(1)}" y="${py.toFixed(1)}" width="${pw.toFixed(1)}" height="${ph.toFixed(1)}" fill="rgba(25,80,180,0.55)" stroke="rgba(15,50,120,0.8)" stroke-width="0.8" rx="1"/>`);
    }
  }

  // ── Layer 6: Annotations (annotated version only) ──
  if (annotated && !calibrate) {
    const stats = layout.stats;

    // Title bar
    lines.push(`<rect x="0" y="0" width="${IMG_W}" height="90" fill="rgba(0,0,0,0.75)"/>`);
    lines.push(`<text x="40" y="38" font-family="Segoe UI, Arial, sans-serif" font-size="28" fill="#ffffff" font-weight="bold">Solar Panel Layout - 3522 International Court NW</text>`);
    lines.push(`<text x="40" y="68" font-family="Segoe UI, Arial, sans-serif" font-size="20" fill="#cccccc">Embassy of Saudi Arabia | ${PANEL_WATTS}W Canadian Solar CS7N-${PANEL_WATTS}MS | TPO Flat Roof</text>`);

    // Stats bar (bottom)
    const barY = IMG_H - 100;
    lines.push(`<rect x="0" y="${barY}" width="${IMG_W}" height="100" fill="rgba(0,0,0,0.75)"/>`);

    const statItems = [
      `${stats.panelCount} Panels`,
      `${stats.capacityKw} kW DC`,
      `${stats.annualKwh.toLocaleString()} kWh/yr`,
      `${stats.coveragePercent}% Coverage`,
      `${SETBACK}ft Fire Setback`,
      `15\u00B0 Tilt / ${ROW_SPACING}ft Row Spacing`
    ];
    const statX = 40;
    lines.push(`<text x="${statX}" y="${barY + 35}" font-family="Segoe UI, Arial, sans-serif" font-size="22" fill="#ffffff" font-weight="bold">${statItems.slice(0, 3).join('  |  ')}</text>`);
    lines.push(`<text x="${statX}" y="${barY + 68}" font-family="Segoe UI, Arial, sans-serif" font-size="18" fill="#aaaaaa">${statItems.slice(3).join('  |  ')}</text>`);

    // Legend (bottom-right)
    const lgX = IMG_W - 520;
    const lgY = barY + 15;
    // Panel swatch
    lines.push(`<rect x="${lgX}" y="${lgY}" width="20" height="14" fill="rgba(25,80,180,0.7)" stroke="rgba(15,50,120,0.9)" stroke-width="1" rx="1"/>`);
    lines.push(`<text x="${lgX + 28}" y="${lgY + 12}" font-family="Arial, sans-serif" font-size="14" fill="#ffffff">Solar Panels</text>`);
    // Setback swatch
    lines.push(`<rect x="${lgX + 150}" y="${lgY}" width="20" height="14" fill="none" stroke="rgba(220,50,50,0.7)" stroke-width="2" stroke-dasharray="4,2"/>`);
    lines.push(`<text x="${lgX + 178}" y="${lgY + 12}" font-family="Arial, sans-serif" font-size="14" fill="#ffffff">Fire Setback</text>`);
    // Dome swatch
    lines.push(`<rect x="${lgX}" y="${lgY + 24}" width="20" height="14" fill="none" stroke="rgba(255,165,0,0.7)" stroke-width="2" stroke-dasharray="4,2" rx="7"/>`);
    lines.push(`<text x="${lgX + 28}" y="${lgY + 36}" font-family="Arial, sans-serif" font-size="14" fill="#ffffff">Dome Exclusion</text>`);
    // Equipment swatch
    lines.push(`<rect x="${lgX + 170}" y="${lgY + 24}" width="20" height="14" fill="rgba(255,200,0,0.3)" stroke="rgba(255,200,0,0.6)" stroke-width="1" stroke-dasharray="3,2"/>`);
    lines.push(`<text x="${lgX + 198}" y="${lgY + 36}" font-family="Arial, sans-serif" font-size="14" fill="#ffffff">Equip. Buffer</text>`);

    // Compass (top-right)
    const compX = IMG_W - 100;
    const compY = 140;
    lines.push(`<circle cx="${compX}" cy="${compY}" r="30" fill="rgba(0,0,0,0.5)" stroke="rgba(255,255,255,0.5)" stroke-width="1.5"/>`);
    lines.push(`<line x1="${compX}" y1="${compY + 22}" x2="${compX}" y2="${compY - 22}" stroke="#ffffff" stroke-width="2"/>`);
    lines.push(`<polygon points="${compX},${compY - 25} ${compX - 6},${compY - 12} ${compX + 6},${compY - 12}" fill="#ffffff"/>`);
    lines.push(`<text x="${compX}" y="${compY - 32}" text-anchor="middle" font-family="Arial, sans-serif" font-size="16" fill="#ffffff" font-weight="bold">N</text>`);

    // Scale bar (bottom-left above stats bar) - use average of west/east scaleX
    const scaleBarFt = 50;
    const avgScaleX = (CAL.scaleX_west + CAL.scaleX_east) / 2;
    const scaleBarPx = scaleBarFt * avgScaleX;
    const sbX = 40;
    const sbY = barY - 30;
    lines.push(`<line x1="${sbX}" y1="${sbY}" x2="${sbX + scaleBarPx}" y2="${sbY}" stroke="#ffffff" stroke-width="2.5"/>`);
    lines.push(`<line x1="${sbX}" y1="${sbY - 6}" x2="${sbX}" y2="${sbY + 6}" stroke="#ffffff" stroke-width="2"/>`);
    lines.push(`<line x1="${sbX + scaleBarPx}" y1="${sbY - 6}" x2="${sbX + scaleBarPx}" y2="${sbY + 6}" stroke="#ffffff" stroke-width="2"/>`);
    lines.push(`<text x="${sbX + scaleBarPx / 2}" y="${sbY - 10}" text-anchor="middle" font-family="Arial, sans-serif" font-size="14" fill="#ffffff">${scaleBarFt} ft</text>`);
  }

  lines.push('</svg>');
  return lines.join('\n');
}

function sectionColor(type) {
  switch (type) {
    case 'cross': return '#00ccff';
    case 'step': return '#ffcc00';
    case 'corner': return '#ff66ff';
    default: return '#ffffff';
  }
}

// ─── Main ────────────────────────────────────────────────────────────────────

async function main() {
  const calibrate = process.argv.includes('--calibrate');
  const setbackOnly = process.argv.includes('--setback-only');
  const mode = calibrate ? 'CALIBRATION' : setbackOnly ? 'SETBACK-ONLY' : 'FULL OVERLAY';

  console.log('=== Solar Panel Aerial Overlay Generator ===');
  console.log(`Panel spec: ${PANEL_WATTS}W  (${PANEL_W_FT}ft x ${PANEL_H_FT}ft)`);
  console.log(`Aerial image: ${AERIAL_PATH}`);
  console.log(`Mode: ${mode}`);
  console.log(`Calibration: dome@${CAL.domeX}→px${CAL.domePx}, scaleX=[${CAL.scaleX_west},${CAL.scaleX_east}], scaleY=${CAL.scaleY}`);
  console.log('');

  // Verify aerial image exists
  if (!fs.existsSync(AERIAL_PATH)) {
    console.error(`ERROR: Aerial image not found at ${AERIAL_PATH}`);
    process.exit(1);
  }

  // Get actual image dimensions and update globals
  const meta = await sharp(AERIAL_PATH).metadata();
  IMG_W = meta.width;
  IMG_H = meta.height;
  console.log(`Image dimensions: ${IMG_W}x${IMG_H}`);

  // Calculate panel layout
  const layout = calculateFullLayout();
  const stats = layout.stats;

  console.log('');
  console.log('=== Panel Placement Results ===');
  console.log(`Total panels: ${stats.panelCount}`);
  console.log(`System capacity: ${stats.capacityKw} kW DC`);
  console.log(`Annual production: ${stats.annualKwh.toLocaleString()} kWh`);
  console.log(`Coverage: ${stats.coverageAreaSqft.toLocaleString()} sq ft (${stats.coveragePercent}%)`);
  console.log('');
  console.log('Per-section breakdown:');
  for (const s of stats.sectionStats) {
    console.log(`  ${s.label.padEnd(25)} ${String(s.count).padStart(3)} panels  (${s.orientation})`);
  }
  console.log('');

  // Show perimeter check
  console.log('Building perimeter extent:');
  const xs = BUILDING_PERIMETER.map(p => p[0]);
  const zs = BUILDING_PERIMETER.map(p => p[1]);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minZ = Math.min(...zs), maxZ = Math.max(...zs);
  console.log(`  Geometry: x=[${minX}, ${maxX}] z=[${minZ}, ${maxZ}]`);
  console.log(`  Pixels:   x=[${ftToPixelX(minX).toFixed(0)}, ${ftToPixelX(maxX).toFixed(0)}] y=[${ftToPixelY(maxZ).toFixed(0)}, ${ftToPixelY(minZ).toFixed(0)}]`);
  console.log('');

  async function compositeAndSave(svg, outputPath) {
    await sharp(AERIAL_PATH)
      .composite([{ input: Buffer.from(svg), top: 0, left: 0 }])
      .png({ compressionLevel: 6 })
      .toFile(outputPath);
    const fileStat = fs.statSync(outputPath);
    console.log(`  ${path.basename(outputPath)} (${(fileStat.size / 1024 / 1024).toFixed(1)} MB)`);
  }

  if (calibrate) {
    console.log('Generating calibration overlay...');
    const svg = buildSvg(layout, { annotated: false, calibrate: true });
    await compositeAndSave(svg, path.join(OUTPUT_DIR, 'aerial-calibration.png'));
    console.log('');
    console.log('Adjust CAL constants in the script to align wireframes with the building.');
  } else if (setbackOnly) {
    console.log('Generating setback-only overlay...');
    const svg = buildSvg(layout, { annotated: false, calibrate: false, setbackOnly: true });
    await compositeAndSave(svg, path.join(OUTPUT_DIR, 'aerial-setback-only.png'));
    console.log('');
    console.log('Verify: cyan outline = parapet edges, red dashed = 6ft setback.');
    console.log('Panels can ONLY be placed inside the red dashed lines.');
  } else {
    console.log('Generating overlays...');
    const svgAnnotated = buildSvg(layout, { annotated: true, calibrate: false });
    await compositeAndSave(svgAnnotated, path.join(OUTPUT_DIR, 'aerial-panel-overlay.png'));

    const svgClean = buildSvg(layout, { annotated: false, calibrate: false });
    await compositeAndSave(svgClean, path.join(OUTPUT_DIR, 'aerial-panel-overlay-clean.png'));
  }

  console.log('');
  console.log('Done.');
}

main().catch(err => {
  console.error('Error:', err);
  process.exit(1);
});
