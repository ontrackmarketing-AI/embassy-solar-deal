# Procedural Cities
> Category: 22 - Procedural Generation | Difficulty: Advanced | Three.js r170+

## Overview

Procedural city generation combines multiple generative techniques -- road network layout, building mass creation, facade detailing, and environmental dressing -- to produce convincing urban environments without manual modeling. In Three.js, this means algorithmically constructing geometry for streets, buildings, and infrastructure, then rendering them efficiently using instancing, merged geometry, and LOD strategies.

The approach is particularly valuable for games, simulations, and architectural visualization where hand-modeling hundreds of buildings is impractical. A procedural city generator can produce an entire metropolitan area from a few parameters: grid density, building height distribution, architectural style, and block layout.

This guide covers the core techniques: grid and organic road network generation, city block subdivision, building massing (the overall shape), facade generation with window and door patterns, modular building systems, and performance optimization for rendering large urban scenes.

## Prerequisites

- Strong understanding of BufferGeometry and mesh construction
- Knowledge of InstancedMesh for efficient rendering
- Familiarity with 2D computational geometry (polygons, subdivision)
- Understanding of ExtrudeGeometry and ShapeGeometry
- Basic knowledge of noise functions for organic variation

## Core Concepts

### Road Network Generation

#### Grid-Based Roads

The simplest approach: a regular grid with main roads (avenues) and secondary roads (streets).

```javascript
import * as THREE from 'three';

function generateGridRoads(citySize, blockSize, roadWidth) {
  const roads = [];
  const halfCity = citySize / 2;

  // Horizontal roads
  for (let z = -halfCity; z <= halfCity; z += blockSize) {
    roads.push({
      start: new THREE.Vector2(-halfCity, z),
      end: new THREE.Vector2(halfCity, z),
      width: z % (blockSize * 3) === 0 ? roadWidth * 1.5 : roadWidth, // Wider avenues
      type: z % (blockSize * 3) === 0 ? 'avenue' : 'street'
    });
  }

  // Vertical roads
  for (let x = -halfCity; x <= halfCity; x += blockSize) {
    roads.push({
      start: new THREE.Vector2(x, -halfCity),
      end: new THREE.Vector2(x, halfCity),
      width: x % (blockSize * 3) === 0 ? roadWidth * 1.5 : roadWidth,
      type: x % (blockSize * 3) === 0 ? 'avenue' : 'street'
    });
  }

  return roads;
}

function buildRoadGeometry(roads) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];
  let vertOffset = 0;

  for (const road of roads) {
    const dir = new THREE.Vector2().subVectors(road.end, road.start).normalize();
    const perp = new THREE.Vector2(-dir.y, dir.x);
    const halfW = road.width / 2;

    // Four corners of the road quad
    const p0 = new THREE.Vector2().copy(road.start).addScaledVector(perp, -halfW);
    const p1 = new THREE.Vector2().copy(road.start).addScaledVector(perp, halfW);
    const p2 = new THREE.Vector2().copy(road.end).addScaledVector(perp, halfW);
    const p3 = new THREE.Vector2().copy(road.end).addScaledVector(perp, -halfW);

    const roadLen = road.start.distanceTo(road.end);

    positions.push(
      p0.x, 0.01, p0.y,
      p1.x, 0.01, p1.y,
      p2.x, 0.01, p2.y,
      p3.x, 0.01, p3.y
    );

    for (let i = 0; i < 4; i++) normals.push(0, 1, 0);
    uvs.push(0, 0, 1, 0, 1, roadLen / road.width, 0, roadLen / road.width);

    indices.push(
      vertOffset, vertOffset + 1, vertOffset + 2,
      vertOffset, vertOffset + 2, vertOffset + 3
    );
    vertOffset += 4;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}
```

#### Organic Road Networks

For more realistic cities, use L-systems or agent-based growth to create irregular road patterns.

```javascript
class RoadAgent {
  constructor(position, direction, type = 'main') {
    this.position = position.clone();
    this.direction = direction.clone();
    this.type = type;
    this.segmentLength = type === 'main' ? 3 : 2;
    this.branchProb = type === 'main' ? 0.15 : 0.05;
    this.turnAngle = type === 'main' ? 15 : 30;
    this.age = 0;
    this.maxAge = type === 'main' ? 50 : 20;
  }
}

function growRoadNetwork(seed, maxRoads, bounds) {
  const agents = [
    new RoadAgent(new THREE.Vector2(0, 0), new THREE.Vector2(1, 0), 'main'),
    new RoadAgent(new THREE.Vector2(0, 0), new THREE.Vector2(0, 1), 'main'),
    new RoadAgent(new THREE.Vector2(0, 0), new THREE.Vector2(-1, 0), 'main'),
    new RoadAgent(new THREE.Vector2(0, 0), new THREE.Vector2(0, -1), 'main')
  ];

  const segments = [];

  while (agents.length > 0 && segments.length < maxRoads) {
    const agent = agents.shift();
    if (agent.age >= agent.maxAge) continue;

    const start = agent.position.clone();
    agent.position.addScaledVector(agent.direction, agent.segmentLength);

    // Check bounds
    if (Math.abs(agent.position.x) > bounds || Math.abs(agent.position.y) > bounds) continue;

    segments.push({
      start,
      end: agent.position.clone(),
      type: agent.type,
      width: agent.type === 'main' ? 1.5 : 0.8
    });

    agent.age++;

    // Slight random turn
    const turnRad = THREE.MathUtils.degToRad((Math.random() - 0.5) * agent.turnAngle);
    agent.direction.rotateAround(new THREE.Vector2(0, 0), turnRad);

    // Continue agent
    agents.push(agent);

    // Possibly branch
    if (Math.random() < agent.branchProb) {
      const branchDir = agent.direction.clone();
      const branchAngle = (Math.random() < 0.5 ? 1 : -1) * Math.PI / 2;
      branchDir.rotateAround(new THREE.Vector2(0, 0), branchAngle + (Math.random() - 0.5) * 0.3);

      agents.push(new RoadAgent(
        agent.position.clone(),
        branchDir,
        agent.type === 'main' ? 'secondary' : 'alley'
      ));
    }
  }

  return segments;
}
```

### City Block Layout

Divide the space between roads into buildable lots.

```javascript
function generateCityBlocks(citySize, blockSize, roadWidth) {
  const blocks = [];
  const halfCity = citySize / 2;
  const lotInset = roadWidth / 2 + 0.5; // Sidewalk buffer

  for (let bz = -halfCity; bz < halfCity; bz += blockSize) {
    for (let bx = -halfCity; bx < halfCity; bx += blockSize) {
      const block = {
        x: bx + lotInset,
        z: bz + lotInset,
        width: blockSize - lotInset * 2,
        depth: blockSize - lotInset * 2,
        buildings: []
      };

      // Subdivide block into building lots
      const numLots = 2 + Math.floor(Math.random() * 3);
      let remainingWidth = block.width;
      let currentX = block.x;

      for (let i = 0; i < numLots && remainingWidth > 2; i++) {
        const lotWidth = i === numLots - 1
          ? remainingWidth
          : 2 + Math.random() * (remainingWidth / 2);

        block.buildings.push({
          x: currentX,
          z: block.z,
          width: Math.min(lotWidth, remainingWidth),
          depth: block.depth * (0.5 + Math.random() * 0.5),
          height: 2 + Math.random() * 20
        });

        currentX += lotWidth + 0.3; // Gap between buildings
        remainingWidth -= lotWidth + 0.3;
      }

      blocks.push(block);
    }
  }

  return blocks;
}
```

### Building Generation

#### Simple Box Buildings

The fastest approach: extruded boxes with height variation.

```javascript
function createSimpleBuildings(blocks) {
  const geometries = [];

  for (const block of blocks) {
    for (const building of block.buildings) {
      const geo = new THREE.BoxGeometry(building.width, building.height, building.depth);
      geo.translate(
        building.x + building.width / 2,
        building.height / 2,
        building.z + building.depth / 2
      );
      geometries.push(geo);
    }
  }

  // Merge all buildings into a single geometry
  const { mergeGeometries } = await import('three/addons/utils/BufferGeometryUtils.js');
  const mergedGeo = mergeGeometries(geometries);

  // Clean up individual geometries
  geometries.forEach(g => g.dispose());

  return new THREE.Mesh(mergedGeo, new THREE.MeshStandardMaterial({
    color: 0x888899,
    roughness: 0.8
  }));
}
```

#### Buildings with Facade Detail

More realistic buildings with window patterns and architectural features.

```javascript
function createDetailedBuilding(params) {
  const { width, height, depth, floors, windowsPerFloor } = params;
  const floorHeight = height / floors;

  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(width, 0);
  shape.lineTo(width, height);
  shape.lineTo(0, height);
  shape.closePath();

  // Cut out window holes
  const windowWidth = (width * 0.7) / windowsPerFloor;
  const windowHeight = floorHeight * 0.5;
  const windowMarginX = (width - windowsPerFloor * windowWidth) / (windowsPerFloor + 1);
  const windowMarginY = floorHeight * 0.25;

  for (let floor = 0; floor < floors; floor++) {
    for (let w = 0; w < windowsPerFloor; w++) {
      const wx = windowMarginX + w * (windowWidth + windowMarginX);
      const wy = floor * floorHeight + windowMarginY;

      const hole = new THREE.Path();
      hole.moveTo(wx, wy);
      hole.lineTo(wx + windowWidth, wy);
      hole.lineTo(wx + windowWidth, wy + windowHeight);
      hole.lineTo(wx, wy + windowHeight);
      hole.closePath();
      shape.holes.push(hole);
    }
  }

  // Entrance on ground floor
  const doorWidth = width * 0.2;
  const doorHeight = floorHeight * 0.8;
  const doorX = (width - doorWidth) / 2;
  const doorHole = new THREE.Path();
  doorHole.moveTo(doorX, 0);
  doorHole.lineTo(doorX + doorWidth, 0);
  doorHole.lineTo(doorX + doorWidth, doorHeight);
  doorHole.lineTo(doorX, doorHeight);
  doorHole.closePath();
  shape.holes.push(doorHole);

  // Extrude for depth
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.15,
    bevelEnabled: false
  });

  return geo;
}
```

### Facade Pattern Generation

Create repeatable facade modules that can be applied to building surfaces.

```javascript
function createFacadeTexture(windowsX, windowsY, resolution = 512) {
  const canvas = document.createElement('canvas');
  canvas.width = resolution;
  canvas.height = resolution;
  const ctx = canvas.getContext('2d');

  // Wall color
  const wallColors = ['#8B8682', '#A0937D', '#B8B0A2', '#797979', '#6B6359'];
  ctx.fillStyle = wallColors[Math.floor(Math.random() * wallColors.length)];
  ctx.fillRect(0, 0, resolution, resolution);

  // Window grid
  const cellW = resolution / windowsX;
  const cellH = resolution / windowsY;
  const winW = cellW * 0.5;
  const winH = cellH * 0.6;

  for (let y = 0; y < windowsY; y++) {
    for (let x = 0; x < windowsX; x++) {
      const wx = x * cellW + (cellW - winW) / 2;
      const wy = y * cellH + (cellH - winH) / 2;

      // Window frame
      ctx.fillStyle = '#333333';
      ctx.fillRect(wx - 2, wy - 2, winW + 4, winH + 4);

      // Window glass (slight color variation)
      const brightness = 0.15 + Math.random() * 0.15;
      const lit = Math.random() > 0.6;
      if (lit) {
        ctx.fillStyle = `rgb(${200 + Math.random() * 55}, ${180 + Math.random() * 50}, ${100 + Math.random() * 80})`;
      } else {
        const b = Math.floor(brightness * 255);
        ctx.fillStyle = `rgb(${b + 30}, ${b + 40}, ${b + 60})`;
      }
      ctx.fillRect(wx, wy, winW, winH);

      // Window divider (cross)
      ctx.fillStyle = '#444444';
      ctx.fillRect(wx + winW / 2 - 1, wy, 2, winH);
      ctx.fillRect(wx, wy + winH / 2 - 1, winW, 2);
    }
  }

  // Ground floor door (center)
  const doorW = cellW * 0.6;
  const doorH = cellH * 0.9;
  const doorX = (resolution - doorW) / 2;
  const doorY = resolution - cellH + (cellH - doorH) / 2;
  ctx.fillStyle = '#2C1810';
  ctx.fillRect(doorX, doorY, doorW, doorH);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}
```

### Modular Building System

Compose buildings from reusable floor modules.

```javascript
function createModularBuilding(footprint, floors, scene) {
  const floorHeight = 3.5;
  const group = new THREE.Group();

  // Ground floor (wider entrance, awning)
  const groundGeo = new THREE.BoxGeometry(footprint.width, floorHeight, footprint.depth);
  groundGeo.translate(0, floorHeight / 2, 0);
  const groundMat = new THREE.MeshStandardMaterial({ color: 0x554433 });
  group.add(new THREE.Mesh(groundGeo, groundMat));

  // Middle floors
  const midGeo = new THREE.BoxGeometry(
    footprint.width - 0.2,
    floorHeight,
    footprint.depth - 0.2
  );
  const midMat = new THREE.MeshStandardMaterial({
    map: createFacadeTexture(4, 1)
  });

  for (let f = 1; f < floors - 1; f++) {
    const floorMesh = new THREE.Mesh(midGeo, midMat);
    floorMesh.position.y = f * floorHeight + floorHeight / 2;
    group.add(floorMesh);
  }

  // Top floor / penthouse (setback)
  if (floors > 2) {
    const topGeo = new THREE.BoxGeometry(
      footprint.width * 0.7,
      floorHeight,
      footprint.depth * 0.7
    );
    topGeo.translate(0, (floors - 1) * floorHeight + floorHeight / 2, 0);
    const topMat = new THREE.MeshStandardMaterial({ color: 0x667788 });
    group.add(new THREE.Mesh(topGeo, topMat));
  }

  // Roof details
  const roofGeo = new THREE.BoxGeometry(footprint.width * 0.3, 1, footprint.depth * 0.3);
  roofGeo.translate(0, floors * floorHeight + 0.5, 0);
  group.add(new THREE.Mesh(roofGeo, new THREE.MeshStandardMaterial({ color: 0x555555 })));

  group.position.set(footprint.x, 0, footprint.z);
  scene.add(group);
  return group;
}
```

## Complete Code Examples

### Example 1: Complete Procedural City

```javascript
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1a1a2e);
scene.fog = new THREE.Fog(0x1a1a2e, 30, 100);

const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 200);
camera.position.set(0, 30, 40);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 0, 0);

// --- Generate City ---
const citySize = 60;
const blockSize = 8;
const roadWidth = 1.2;

// Roads
const roads = generateGridRoads(citySize, blockSize, roadWidth);
const roadGeo = buildRoadGeometry(roads);
const roadMesh = new THREE.Mesh(roadGeo, new THREE.MeshStandardMaterial({
  color: 0x333333,
  roughness: 0.9
}));
scene.add(roadMesh);

// Ground plane
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(citySize + 20, citySize + 20),
  new THREE.MeshStandardMaterial({ color: 0x2a2a2a })
);
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.01;
scene.add(ground);

// Buildings
const blocks = generateCityBlocks(citySize, blockSize, roadWidth);
const buildingGeos = [];
const color = new THREE.Color();

for (const block of blocks) {
  for (const b of block.buildings) {
    // Height influenced by distance from center (taller downtown)
    const dist = Math.sqrt(b.x * b.x + b.z * b.z);
    const centerFactor = 1 - Math.min(dist / (citySize * 0.5), 1);
    b.height = 2 + centerFactor * 25 + Math.random() * 8;

    const geo = new THREE.BoxGeometry(b.width * 0.95, b.height, b.depth * 0.95);
    geo.translate(
      b.x + b.width / 2,
      b.height / 2,
      b.z + b.depth / 2
    );
    buildingGeos.push(geo);
  }
}

const mergedBuildings = mergeGeometries(buildingGeos);
buildingGeos.forEach(g => g.dispose());

const buildingMat = new THREE.MeshStandardMaterial({
  color: 0x667788,
  roughness: 0.7,
  metalness: 0.1
});
const buildings = new THREE.Mesh(mergedBuildings, buildingMat);
buildings.castShadow = true;
buildings.receiveShadow = true;
scene.add(buildings);

// Sidewalks
const sidewalkGeo = new THREE.PlaneGeometry(citySize, citySize);
sidewalkGeo.rotateX(-Math.PI / 2);
sidewalkGeo.translate(0, 0.005, 0);
const sidewalk = new THREE.Mesh(sidewalkGeo, new THREE.MeshStandardMaterial({
  color: 0x555555,
  roughness: 0.95
}));
scene.add(sidewalk);

// Lighting
scene.add(new THREE.AmbientLight(0x334455, 1));
const sun = new THREE.DirectionalLight(0xffeedd, 2);
sun.position.set(20, 40, 20);
sun.castShadow = true;
sun.shadow.camera.left = -40;
sun.shadow.camera.right = 40;
sun.shadow.camera.top = 40;
sun.shadow.camera.bottom = -40;
sun.shadow.mapSize.set(4096, 4096);
scene.add(sun);

// Street lights using PointLight + InstancedMesh for the posts
const postGeo = new THREE.CylinderGeometry(0.05, 0.05, 4, 8);
const postMat = new THREE.MeshStandardMaterial({ color: 0x444444 });
const lightRadius = blockSize;

let lightCount = 0;
const lightPositions = [];
for (let z = -citySize / 2; z <= citySize / 2; z += blockSize) {
  for (let x = -citySize / 2; x <= citySize / 2; x += blockSize) {
    lightPositions.push(new THREE.Vector3(x + 0.8, 2, z + 0.8));
    lightCount++;
  }
}

// Add a few representative point lights (not all - that would be too expensive)
const maxPointLights = 16;
for (let i = 0; i < Math.min(lightCount, maxPointLights); i++) {
  const idx = Math.floor(i * lightPositions.length / maxPointLights);
  const pl = new THREE.PointLight(0xffaa55, 5, 15);
  pl.position.copy(lightPositions[idx]);
  pl.position.y = 4;
  scene.add(pl);
}

function animate() {
  requestAnimationFrame(animate);
  controls.update();
  renderer.render(scene, camera);
}
animate();
```

### Example 2: Building with Procedural Facade Texture

```javascript
import * as THREE from 'three';

function buildTexturedBuilding(width, height, depth, floors) {
  const geo = new THREE.BoxGeometry(width, height, depth);
  geo.translate(0, height / 2, 0);

  const windowsX = Math.max(2, Math.round(width * 1.5));
  const windowsY = floors;

  // Generate unique facade textures for each side
  const frontTex = createFacadeTexture(windowsX, windowsY);
  const sideTex = createFacadeTexture(Math.max(2, Math.round(depth * 1.5)), windowsY);
  const roofTex = null;

  const materials = [
    new THREE.MeshStandardMaterial({ map: sideTex }),    // +X
    new THREE.MeshStandardMaterial({ map: sideTex }),    // -X
    new THREE.MeshStandardMaterial({ color: 0x555555 }), // +Y (roof)
    new THREE.MeshStandardMaterial({ color: 0x333333 }), // -Y (bottom)
    new THREE.MeshStandardMaterial({ map: frontTex }),   // +Z (front)
    new THREE.MeshStandardMaterial({ map: frontTex })    // -Z (back)
  ];

  return new THREE.Mesh(geo, materials);
}

// Create a row of varied buildings
for (let i = 0; i < 8; i++) {
  const width = 3 + Math.random() * 4;
  const height = 8 + Math.random() * 30;
  const depth = 3 + Math.random() * 4;
  const floors = Math.round(height / 3.5);

  const building = buildTexturedBuilding(width, height, depth, floors);
  building.position.x = i * 6 - 20;
  building.castShadow = true;
  scene.add(building);
}
```

## Best Practices

1. **Merge static building geometry** into as few meshes as possible. A city with 1000 individual meshes creates 1000 draw calls. Merged into one, it is a single draw call.
2. **Use procedural textures** for facades rather than modeling individual windows. Canvas-generated textures are fast to create and eliminate complex geometry.
3. **Apply height gradients** based on distance from the city center. Real cities have taller buildings downtown and shorter ones at the edges.
4. **Vary building colors slightly** even within the same material to avoid a uniform, artificial look.
5. **Use fog** to hide the city boundary and create depth. Without fog, the hard edge where buildings stop is jarring.
6. **Generate road geometry on a slightly elevated plane** (y=0.01) above the ground to prevent z-fighting.

## Common Pitfalls

1. **Too many individual meshes.** Each mesh is a draw call. Merge buildings into batches (by city block or by material type).
2. **Z-fighting between ground and roads.** Roads must be slightly above the ground plane. Use an offset of 0.005-0.01 units.
3. **Buildings overlapping roads.** Ensure the building footprint is inset from the road edge by at least the sidewalk width.
4. **Uniform building heights.** Without variation, the city looks like a grid of identical boxes. Add randomness, downtown gradients, and occasional landmark towers.
5. **Too many point lights for street lamps.** Each light adds rendering cost. Use a maximum of 16-32 point lights and rely on baked ambient occlusion or emissive textures for the rest.
6. **Non-manifold geometry from merged buildings.** When merging, overlapping faces between adjacent buildings waste fill rate. Leave small gaps (0.1-0.5 units) between buildings.

## Performance Considerations

- For cities with thousands of buildings, merge geometry into chunks (e.g., one mesh per city block) for efficient frustum culling while keeping draw calls low.
- Use InstancedMesh for repeated building types (e.g., row houses, standard office blocks) instead of merging. This saves memory when many buildings share the same geometry.
- Generate facade textures at runtime using canvas. This avoids loading dozens of texture files while providing infinite variety.
- For large cities, implement LOD: full-detail buildings nearby, simplified boxes at medium distance, and flat sprites or removal at far distance.
- Avoid real-time shadows for every building in large cities. Use ambient occlusion baked into vertex colors or a screen-space AO post-processing pass instead.
- Consider using GPU instancing with a data texture that encodes building parameters (height, width, facade type) and generates facade detail in a fragment shader.

## References

- [Procedural Skyscraper City (Medium)](https://medium.com/@Rototu/making-a-procedural-skyscraper-city-generator-with-three-js-and-webgl2-8f8b721bd044)
- [City Tour - Procedural City in Three.js](https://github.com/jstrait/city-tour)
- [Procedural City in 100 Lines](https://dzone.com/articles/prodecedural-city-100-lines)
- [threex.proceduralcity](https://github.com/jeromeetienne/threex.proceduralcity)
- [Jake Lem: Procedural City](https://jakelem.com/code/procedural-city/)
- [Infinitown WebGL Demo](https://demos.littleworkshop.fr/infinitown)

## Related Topics

- [Terrain Generation](./terrain-generation.md)
- [Noise Algorithms Reference](./noise-algorithms-reference.md)
- [Instanced Mesh](../03-geometry-and-meshes/instanced-mesh.md)
- [Built-in Geometries](../03-geometry-and-meshes/built-in-geometries.md)
