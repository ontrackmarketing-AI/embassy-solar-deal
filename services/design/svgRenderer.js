/**
 * Server-side SVG renderer for panel layout diagrams.
 * Generates SVG markup strings from panel position data for EJS templates.
 */

/**
 * Generate an SVG string from panel position data.
 * @param {object} layoutData - Output from calculatePanelPositions()
 * @param {object} options
 * @param {number} options.svgWidth - Desired SVG width in px (default 680)
 * @returns {string} SVG markup string
 */
function generateSvg(layoutData, options = {}) {
  const svgWidth = options.svgWidth || 680;
  const { roof, setback, pathways, zones, panels, carport, stats, panelSpec } = layoutData;

  // Calculate scale: fit roof into SVG width with padding
  const padding = 30;
  const totalHeight = carport ? roof.length + 10 + (carport.h || 30) : roof.length;
  const scaleX = (svgWidth - 2 * padding) / roof.width;
  const scaleY = scaleX; // maintain aspect ratio
  const svgHeight = Math.ceil(totalHeight * scaleY + 2 * padding + 60); // extra for legend

  const s = scaleX; // uniform scale factor

  function tx(x) { return Math.round((x * s + padding) * 100) / 100; }
  function ty(y) { return Math.round((y * s + padding) * 100) / 100; }
  function tw(w) { return Math.round(w * s * 100) / 100; }

  const lines = [];
  lines.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${svgWidth}" height="${svgHeight}" viewBox="0 0 ${svgWidth} ${svgHeight}" style="font-family: Arial, Helvetica, sans-serif;">`);

  // Background
  lines.push(`  <rect width="${svgWidth}" height="${svgHeight}" fill="#ffffff"/>`);

  // Roof outline
  lines.push(`  <rect x="${tx(0)}" y="${ty(0)}" width="${tw(roof.width)}" height="${tw(roof.length)}" fill="#e8ecf1" stroke="#94a3b8" stroke-width="2" rx="2"/>`);

  // Setback zone (dashed red border)
  const inset = setback.rect;
  lines.push(`  <rect x="${tx(inset.insetX)}" y="${ty(inset.insetY)}" width="${tw(inset.innerW)}" height="${tw(inset.innerH)}" fill="none" stroke="#e53e3e" stroke-width="1.5" stroke-dasharray="6,3" rx="1"/>`);

  // Setback label
  lines.push(`  <text x="${tx(roof.width / 2)}" y="${ty(0) - 6}" text-anchor="middle" font-size="8" fill="#e53e3e">${setback.distance}ft setback</text>`);

  // Pathways (yellow)
  pathways.forEach(pw => {
    lines.push(`  <rect x="${tx(pw.x)}" y="${ty(pw.y)}" width="${tw(pw.w)}" height="${tw(pw.h)}" fill="#fefcbf" stroke="#d69e2e" stroke-width="0.5" opacity="0.8"/>`);
  });

  // Panels (blue rectangles)
  panels.forEach(p => {
    lines.push(`  <rect x="${tx(p.x)}" y="${ty(p.y)}" width="${tw(p.w)}" height="${tw(p.h)}" fill="#3182ce" stroke="#2b6cb0" stroke-width="0.3" opacity="0.85" rx="0.5"/>`);
  });

  // Carport area (if supplemental)
  if (carport) {
    const cy = ty(carport.y);
    lines.push(`  <rect x="${tx(carport.x)}" y="${cy}" width="${tw(carport.w)}" height="${tw(carport.h)}" fill="#f0fff4" stroke="#38a169" stroke-width="1.5" stroke-dasharray="4,2" rx="2"/>`);
    lines.push(`  <text x="${tx(carport.x + carport.w / 2)}" y="${cy + tw(carport.h) / 2 + 4}" text-anchor="middle" font-size="9" fill="#276749">Carport/Pergola: ${carport.panelCount} panels</text>`);
  }

  // Dimension annotations
  const dimY = ty(roof.length) + 16;
  lines.push(`  <line x1="${tx(0)}" y1="${dimY}" x2="${tx(roof.width)}" y2="${dimY}" stroke="#4a5568" stroke-width="0.8"/>`);
  lines.push(`  <line x1="${tx(0)}" y1="${dimY - 3}" x2="${tx(0)}" y2="${dimY + 3}" stroke="#4a5568" stroke-width="0.8"/>`);
  lines.push(`  <line x1="${tx(roof.width)}" y1="${dimY - 3}" x2="${tx(roof.width)}" y2="${dimY + 3}" stroke="#4a5568" stroke-width="0.8"/>`);
  lines.push(`  <text x="${tx(roof.width / 2)}" y="${dimY + 12}" text-anchor="middle" font-size="9" fill="#4a5568">${roof.width} ft</text>`);

  const dimX = tx(roof.width) + 16;
  lines.push(`  <line x1="${dimX}" y1="${ty(0)}" x2="${dimX}" y2="${ty(roof.length)}" stroke="#4a5568" stroke-width="0.8"/>`);
  lines.push(`  <line x1="${dimX - 3}" y1="${ty(0)}" x2="${dimX + 3}" y2="${ty(0)}" stroke="#4a5568" stroke-width="0.8"/>`);
  lines.push(`  <line x1="${dimX - 3}" y1="${ty(roof.length)}" x2="${dimX + 3}" y2="${ty(roof.length)}" stroke="#4a5568" stroke-width="0.8"/>`);
  lines.push(`  <text x="${dimX + 4}" y="${ty(roof.length / 2)}" font-size="9" fill="#4a5568" transform="rotate(-90, ${dimX + 4}, ${ty(roof.length / 2)})">${roof.length} ft</text>`);

  // Legend
  const legendY = svgHeight - 50;
  lines.push(`  <g transform="translate(${padding}, ${legendY})">`);
  lines.push(`    <rect x="0" y="0" width="12" height="12" fill="#3182ce" rx="1"/>`);
  lines.push(`    <text x="16" y="10" font-size="9" fill="#2d3748">Panels (${stats.totalPlaced})</text>`);
  lines.push(`    <rect x="120" y="0" width="12" height="12" fill="none" stroke="#e53e3e" stroke-width="1.5" stroke-dasharray="3,2"/>`);
  lines.push(`    <text x="136" y="10" font-size="9" fill="#2d3748">${setback.distance}ft Setback</text>`);
  if (pathways.length > 0) {
    lines.push(`    <rect x="240" y="0" width="12" height="12" fill="#fefcbf" stroke="#d69e2e" stroke-width="0.5"/>`);
    lines.push(`    <text x="256" y="10" font-size="9" fill="#2d3748">Fire Pathways</text>`);
  }
  if (carport) {
    const cpX = pathways.length > 0 ? 360 : 240;
    lines.push(`    <rect x="${cpX}" y="0" width="12" height="12" fill="#f0fff4" stroke="#38a169" stroke-width="1.5" stroke-dasharray="3,2"/>`);
    lines.push(`    <text x="${cpX + 16}" y="10" font-size="9" fill="#2d3748">Supplemental (${stats.supplemental})</text>`);
  }
  lines.push(`  </g>`);

  // Stats line
  lines.push(`  <text x="${padding}" y="${legendY + 28}" font-size="8" fill="#718096">${panelSpec.manufacturer} ${panelSpec.model} ${panelSpec.wattage}W | ${stats.totalPlaced} panels on roof | ${stats.roofCoveragePercent}% coverage | ${stats.panelWidthFt}ft x ${stats.panelHeightFt}ft per panel</text>`);

  lines.push('</svg>');

  return lines.join('\n');
}

module.exports = { generateSvg };
