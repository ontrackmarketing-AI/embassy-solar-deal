/**
 * Saudi Embassy Building Geometry Data
 * Derived from Roofr satellite scan measurements
 * Address: 601 New Hampshire Ave NW, Washington, DC 20037
 *
 * Total roof: 20,436 sqft | Flat: 17,600 sqft (86%) | Pitched: 2,837 sqft
 * L-shaped main building (19,503 sqft, 125 facets) + Auxiliary (934 sqft)
 * Two Islamic domes (central architectural features)
 * Parapet walls: 1,178 linear ft
 */

// All dimensions in feet, origin at building's southwest corner
// Y-axis = up (height), X = east, Z = south

const saudiEmbassyGeometry = {
  name: 'Royal Embassy of Saudi Arabia',
  address: '601 New Hampshire Ave NW, Washington, DC 20037',
  latitude: 38.9076,
  longitude: -77.0502,

  // Building footprint: L-shape composed of two rectangular wings
  wings: [
    {
      id: 'south-wing',
      label: 'South Wing (Main)',
      // South wing runs east-west along New Hampshire Ave
      x: 0,
      z: 0,
      width: 180,    // east-west extent (ft)
      depth: 85,     // north-south extent (ft)
      height: 45,    // roof height (ft) ~3 stories
      roofArea: 11206, // sqft (largest usable flat section)
      color: 0xd4b896  // sandstone
    },
    {
      id: 'north-wing',
      label: 'North Wing',
      // North wing extends northward from the west side
      x: 0,
      z: 85,
      width: 110,    // east-west
      depth: 95,     // north-south
      height: 45,
      roofArea: 8297,
      color: 0xd4b896
    }
  ],

  // Two Islamic domes - central architectural features
  domes: [
    {
      id: 'dome-main',
      label: 'Main Dome',
      x: 90,          // centered on south wing
      z: 42,
      radius: 18,     // dome radius (ft)
      height: 22,     // dome rises above roof level
      drumHeight: 6,  // cylindrical drum base
      drumRadius: 19,
      finialHeight: 4,
      color: 0xe8dcc8, // lighter sandstone/marble
      exclusionRadius: 24 // radius + 6ft safety buffer
    },
    {
      id: 'dome-secondary',
      label: 'Secondary Dome',
      x: 55,
      z: 130,         // north wing
      radius: 12,
      height: 16,
      drumHeight: 4,
      drumRadius: 13,
      finialHeight: 3,
      color: 0xe8dcc8,
      exclusionRadius: 18
    }
  ],

  // Parapet walls along building perimeter (1,178 linear ft total)
  parapet: {
    height: 3.5,    // ft above roof
    thickness: 1.2, // ft
    color: 0xc4a882,
    // Segments defined as [startX, startZ, endX, endZ]
    segments: [
      // South wing perimeter
      [0, 0, 180, 0],       // south edge
      [180, 0, 180, 85],    // east edge (south wing)
      [110, 85, 180, 85],   // partial north edge (south wing east portion)
      [0, 0, 0, 180],       // west edge (full building)
      // North wing perimeter
      [0, 180, 110, 180],   // north edge
      [110, 85, 110, 180],  // east edge (north wing)
      // Inner L-junction parapet
      [110, 85, 110, 85]    // junction point (decorative)
    ]
  },

  // Auxiliary building (separate structure)
  auxiliary: {
    id: 'auxiliary',
    label: 'Guard House / Auxiliary',
    x: 195,         // east of main building
    z: 30,
    width: 34,
    depth: 28,
    height: 14,      // single story
    roofArea: 934,
    color: 0xd4b896
  },

  // Context elements from satellite imagery
  context: {
    trees: [
      { x: -15, z: 40, canopyRadius: 12, trunkHeight: 20, canopyHeight: 15 },
      { x: -15, z: 100, canopyRadius: 10, trunkHeight: 18, canopyHeight: 12 },
      { x: -15, z: 155, canopyRadius: 11, trunkHeight: 20, canopyHeight: 14 },
      { x: 200, z: -15, canopyRadius: 14, trunkHeight: 22, canopyHeight: 16 },
      { x: 230, z: -15, canopyRadius: 12, trunkHeight: 20, canopyHeight: 14 },
      { x: 140, z: 195, canopyRadius: 10, trunkHeight: 18, canopyHeight: 12 },
      { x: 170, z: 195, canopyRadius: 13, trunkHeight: 20, canopyHeight: 15 }
    ],
    parking: {
      x: 190,
      z: 70,
      width: 60,
      depth: 110,
      color: 0x4a4a4a // asphalt
    },
    driveway: {
      // Circular driveway approach from New Hampshire Ave
      x: 90,
      z: -20,
      width: 40,
      depth: 20,
      color: 0x5a5a5a
    },
    sidewalks: [
      { x: -8, z: -8, width: 8, depth: 200, color: 0xcccccc },
      { x: -8, z: -8, width: 250, depth: 8, color: 0xcccccc }
    ]
  },

  // Roof metadata
  roof: {
    totalArea: 20436,
    flatArea: 17600,
    pitchedArea: 2837,
    flatFraction: 0.86,
    facets: 126,
    material: 'TPO',
    color: 0xe8e8e0 // light gray TPO
  },

  // Ground plane
  ground: {
    size: 400,       // square ground plane in ft
    offsetX: -50,    // shift so building isn't at edge
    offsetZ: -50,
    color: 0x4a7c3f  // grass green
  }
};

module.exports = { saudiEmbassyGeometry };
