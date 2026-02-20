/**
 * Saudi Embassy Building Geometry Data (Roofr-calibrated)
 * Address: 3522 International Court NW, Washington, DC 20008
 * 15 sections derived from Roofr measurement report + Gemini aerial reference
 * Cross-shaped main building with central dome, corner sections, stepped NE/SE
 */
const saudiEmbassyGeometry = {
  name: 'Embassy of the United Arab Emirates',
  address: '3522 International Court NW, Washington, DC 20008',
  latitude: 38.9450,
  longitude: -77.0694,

  sections: [
    // ── Main Building Wings (h = 45 ft) ─────────────────────────────────
    { id: 'west-wing',     label: 'West Wing',           x: 0,   z: 26,  width: 30,  depth: 35,  height: 45, type: 'cross' },
    { id: 'north-arm-w',   label: 'North Arm West',      x: 30,  z: 61,  width: 36,  depth: 26,  height: 45, type: 'cross' },
    { id: 'north-arm-e',   label: 'North Arm East',      x: 66,  z: 61,  width: 36,  depth: 26,  height: 45, type: 'cross' },
    { id: 'central-core',  label: 'Central Core (Dome)', x: 30,  z: 26,  width: 72,  depth: 35,  height: 45, type: 'cross' },
    { id: 'south-arm-w',   label: 'South Arm West',      x: 30,  z: 0,   width: 36,  depth: 26,  height: 45, type: 'cross' },
    { id: 'south-arm-e',   label: 'South Arm East',      x: 66,  z: 0,   width: 36,  depth: 26,  height: 45, type: 'cross' },
    { id: 'east-block',    label: 'East Connector',      x: 102, z: 26,  width: 21,  depth: 35,  height: 45, type: 'cross' },
    { id: 'east-platform', label: 'East Dome Platform',  x: 123, z: 33,  width: 23,  depth: 20,  height: 45, type: 'cross' },

    // ── Stepped Sections (intermediate height) ──────────────────────────
    { id: 'ne-step', label: 'NE Step', x: 102, z: 75, width: 12, depth: 12, height: 40, type: 'step' },
    { id: 'se-step', label: 'SE Step', x: 102, z: 0,  width: 16, depth: 12, height: 38, type: 'step' },

    // ── Corner Sections (lower roof, h = 35 ft) ────────────────────────
    { id: 'nw-corner', label: 'NW Corner', x: 0,   z: 87,  width: 14, depth: 19, height: 35, type: 'corner' },
    { id: 'sw-corner', label: 'SW Corner', x: 0,   z: -19, width: 14, depth: 19, height: 35, type: 'corner' },
    { id: 'ne-corner', label: 'NE Corner', x: 102, z: 87,  width: 12, depth: 15, height: 35, type: 'corner' },
    { id: 'se-corner', label: 'SE Corner', x: 102, z: -12, width: 16, depth: 12, height: 35, type: 'corner' }
  ],

  partitions: [
    // NW Corner (35) ↔ West Wing (45)
    [0, 87, 14, 87, 35, 45],
    [14, 87, 14, 106, 35, 45],
    // SW Corner (35) ↔ West Wing (45)
    [0, 0, 14, 0, 35, 45],
    [14, -19, 14, 0, 35, 45],
    // NE Corner (35) ↔ NE Step (40)
    [102, 87, 114, 87, 35, 40],
    // NE Step (40) ↔ North Arm East (45)
    [102, 75, 102, 87, 40, 45],
    // SE Corner (35) ↔ SE Step (38)
    [102, 0, 118, 0, 35, 38],
    // SE Step (38) ↔ South Arm East (45)
    [102, 0, 102, 12, 38, 45]
  ],

  domes: [
    {
      id: 'dome-main', label: 'Main Dome',
      x: 66, z: 43,
      radius: 24, height: 28, drumHeight: 6, drumRadius: 25,
      finialHeight: 5, color: 0xe8dcc8, exclusionRadius: 30
    },
    {
      id: 'dome-secondary', label: 'Secondary Dome',
      x: 135, z: 43,
      radius: 10, height: 13, drumHeight: 4, drumRadius: 11,
      finialHeight: 3, color: 0xe8dcc8, exclusionRadius: 15
    }
  ],

  parapet: { height: 3.5, thickness: 1.2, color: 0xc4a882 },

  rooftopEquipment: [
    // North arm equipment
    { id: 'hvac-n1',  x: 52,  z: 76,  width: 16, depth: 8,  height: 5, type: 'hvac' },
    { id: 'hvac-n2',  x: 80,  z: 74,  width: 10, depth: 8,  height: 4, type: 'hvac' },
    // NW corner
    { id: 'pent-nw',  x: 2,   z: 90,  width: 10, depth: 8,  height: 8, type: 'penthouse' },
    { id: 'box-nw',   x: 2,   z: 100, width: 10, depth: 4,  height: 4, type: 'equipment' },
    // NE area
    { id: 'box-ne',   x: 104, z: 90,  width: 8,  depth: 8,  height: 4, type: 'equipment' },
    // East block
    { id: 'box-e',    x: 106, z: 40,  width: 6,  depth: 6,  height: 4, type: 'equipment' },
    // South arm equipment
    { id: 'hvac-s',   x: 52,  z: 4,   width: 14, depth: 8,  height: 5, type: 'hvac' },
    { id: 'hvac-se',  x: 80,  z: 4,   width: 10, depth: 8,  height: 4, type: 'hvac' },
    // SE corner
    { id: 'box-se',   x: 104, z: -8,  width: 10, depth: 4,  height: 4, type: 'equipment' },
    // SW corner
    { id: 'pent-sw',  x: 2,   z: -14, width: 10, depth: 8,  height: 7, type: 'penthouse' },
    { id: 'box-sw',   x: 2,   z: -4,  width: 10, depth: 4,  height: 4, type: 'equipment' },
    // West wing mid-section
    { id: 'box-w',    x: 4,   z: 40,  width: 8,  depth: 8,  height: 4, type: 'equipment' }
  ],

  auxiliary: {
    id: 'auxiliary', label: 'Guard House / Auxiliary',
    x: 140, z: -30, width: 40, depth: 24, height: 14,
    roofArea: 934, color: 0xd4b896
  },

  context: {
    trees: [
      { x: -15, z: 20,  canopyRadius: 12, trunkHeight: 20, canopyHeight: 15 },
      { x: -15, z: 55,  canopyRadius: 10, trunkHeight: 18, canopyHeight: 12 },
      { x: -15, z: 90,  canopyRadius: 11, trunkHeight: 20, canopyHeight: 14 },
      { x: 170, z: -20, canopyRadius: 14, trunkHeight: 22, canopyHeight: 16 },
      { x: 200, z: -20, canopyRadius: 12, trunkHeight: 20, canopyHeight: 14 },
      { x: 50,  z: 120, canopyRadius: 10, trunkHeight: 18, canopyHeight: 12 },
      { x: 80,  z: 120, canopyRadius: 13, trunkHeight: 20, canopyHeight: 15 }
    ],
    parking: { x: 170, z: 30, width: 50, depth: 60, color: 0x4a4a4a },
    driveway: { x: 50, z: -25, width: 40, depth: 25, color: 0x5a5a5a },
    sidewalks: [
      { x: -8, z: -20, width: 8, depth: 130, color: 0xcccccc },
      { x: -8, z: -20, width: 200, depth: 8, color: 0xcccccc }
    ]
  },

  roof: {
    totalArea: 17640,
    flatArea: 16040,
    pitchedArea: 1600,
    flatFraction: 0.92,
    facets: 126,
    material: 'TPO',
    color: 0xe8e8e0
  },

  ground: { size: 400, offsetX: -60, offsetZ: -80, color: 0x4a7c3f }
};

module.exports = { saudiEmbassyGeometry };
