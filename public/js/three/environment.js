/**
 * Environment elements: ground plane, trees, parking, sidewalks,
 * perimeter fence, gates, bollards, street lamps, flagpole, road,
 * neighboring buildings, hedges, and enhanced landscaping.
 */

import * as THREE from 'three';

// ─── Main Entry ─────────────────────────────────────────────────────────────

export function createEnvironment(geometry, materials) {
  const group = new THREE.Group();
  group.name = 'environment';

  // Ground plane
  const ground = createGround(geometry.ground, materials);
  group.add(ground);

  // Parking area
  if (geometry.context.parking) {
    const parking = createFlatRect(geometry.context.parking, materials.asphalt, 0.05);
    group.add(parking);
  }

  // Driveway
  if (geometry.context.driveway) {
    const driveway = createFlatRect(geometry.context.driveway, materials.asphalt, 0.06);
    group.add(driveway);
  }

  // Sidewalks
  if (geometry.context.sidewalks) {
    geometry.context.sidewalks.forEach(sw => {
      const sidewalk = createFlatRect(sw, materials.concrete, 0.07);
      group.add(sidewalk);
    });
  }

  // Trees
  if (geometry.context.trees) {
    geometry.context.trees.forEach(tree => {
      const treeGroup = createTree(tree, materials);
      group.add(treeGroup);
    });
  }

  // ── New detailed elements ──────────────────────────────────────────────

  group.add(createPerimeterFence(materials));
  group.add(createMainGate(materials));
  group.add(createBollards(materials));
  group.add(createStreetLamps(materials));
  group.add(createFlagpole(materials));
  group.add(createRoad(materials));
  group.add(createNeighborBuildings(materials));
  group.add(createLandscaping(geometry, materials));
  group.add(createEnhancedDriveway(materials));

  // Sky dome
  const sky = createSky();
  group.add(sky);

  return group;
}

// ─── Existing helpers (unchanged) ───────────────────────────────────────────

function createGround(ground, materials) {
  const geo = new THREE.PlaneGeometry(ground.size, ground.size);
  const mesh = new THREE.Mesh(geo, materials.grass);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(
    ground.offsetX + ground.size / 2,
    -0.1,
    ground.offsetZ + ground.size / 2
  );
  mesh.receiveShadow = true;
  return mesh;
}

function createFlatRect(rect, material, y = 0.05) {
  const geo = new THREE.PlaneGeometry(rect.width, rect.depth);
  const mesh = new THREE.Mesh(geo, material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(
    rect.x + rect.width / 2,
    y,
    rect.z + rect.depth / 2
  );
  mesh.receiveShadow = true;
  return mesh;
}

function createTree(tree, materials) {
  const group = new THREE.Group();

  // Trunk (cylinder)
  const trunkGeo = new THREE.CylinderGeometry(1.2, 1.8, tree.trunkHeight, 8);
  const trunkMesh = new THREE.Mesh(trunkGeo, materials.bark);
  trunkMesh.position.set(tree.x, tree.trunkHeight / 2, tree.z);
  trunkMesh.castShadow = true;
  group.add(trunkMesh);

  // Canopy (sphere, slightly irregular)
  const canopyGeo = new THREE.SphereGeometry(tree.canopyRadius, 12, 10);
  const canopyMesh = new THREE.Mesh(canopyGeo, materials.foliage);
  canopyMesh.position.set(
    tree.x,
    tree.trunkHeight + tree.canopyHeight * 0.4,
    tree.z
  );
  canopyMesh.scale.y = tree.canopyHeight / (tree.canopyRadius * 2);
  canopyMesh.castShadow = true;
  group.add(canopyMesh);

  return group;
}

function createSky() {
  const skyGeo = new THREE.SphereGeometry(800, 32, 16);
  const skyMat = new THREE.MeshBasicMaterial({
    color: 0x87ceeb,
    side: THREE.BackSide
  });

  // Gradient sky using vertex colors
  const colors = [];
  const positions = skyGeo.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const y = positions.getY(i);
    const normalized = (y / 800 + 1) / 2; // 0 at bottom, 1 at top
    const r = 0.53 + (1 - normalized) * 0.35;
    const g = 0.81 + (1 - normalized) * 0.15;
    const b = 0.92 + (1 - normalized) * 0.05;
    colors.push(r, g, b);
  }
  skyGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  skyMat.vertexColors = true;

  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  skyMesh.name = 'sky';
  return skyMesh;
}

// ─── 1. Perimeter Iron Fence ────────────────────────────────────────────────

function createPerimeterFence(materials) {
  const group = new THREE.Group();
  group.name = 'perimeter-fence';

  const mat = materials.iron;
  const postRadius = 0.3;
  const postHeight = 8;
  const topRailY = 7.5;
  const bottomRailY = 1;
  const picketSpacing = 1.5;
  const picketWidth = 0.15;
  const picketHeight = 6;   // from bottomRail to topRail
  const postSpacing = 10;

  // Compound boundary (adjusted for Roofr-calibrated geometry)
  const westX = -20;
  const eastX = 200;
  const southZ = -45;
  const northZ = 120;

  // Gate gap in south fence: 30ft centered at X=70 -> gap from X=55 to X=85
  const gateGapStart = 55;
  const gateGapEnd = 85;

  // Helper: build a fence run between two points (axis-aligned)
  function buildFenceSegment(x1, z1, x2, z2) {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const length = Math.sqrt(dx * dx + dz * dz);
    const angle = Math.atan2(dx, dz);
    const numPosts = Math.floor(length / postSpacing) + 1;

    for (let i = 0; i < numPosts; i++) {
      const t = i / (numPosts - 1 || 1);
      const px = x1 + dx * t;
      const pz = z1 + dz * t;

      // Post
      const postGeo = new THREE.CylinderGeometry(postRadius, postRadius, postHeight, 6);
      const postMesh = new THREE.Mesh(postGeo, mat);
      postMesh.position.set(px, postHeight / 2, pz);
      postMesh.castShadow = true;
      group.add(postMesh);

      // Rails and pickets between this post and the next
      if (i < numPosts - 1) {
        const t2 = (i + 1) / (numPosts - 1 || 1);
        const nx = x1 + dx * t2;
        const nz = z1 + dz * t2;
        const spanDx = nx - px;
        const spanDz = nz - pz;
        const spanLen = Math.sqrt(spanDx * spanDx + spanDz * spanDz);
        const midX = (px + nx) / 2;
        const midZ = (pz + nz) / 2;

        // Top rail
        const topRailGeo = new THREE.BoxGeometry(0.3, 0.3, spanLen);
        const topRail = new THREE.Mesh(topRailGeo, mat);
        topRail.position.set(midX, topRailY, midZ);
        topRail.rotation.y = angle;
        topRail.castShadow = true;
        group.add(topRail);

        // Bottom rail
        const botRailGeo = new THREE.BoxGeometry(0.3, 0.3, spanLen);
        const botRail = new THREE.Mesh(botRailGeo, mat);
        botRail.position.set(midX, bottomRailY, midZ);
        botRail.rotation.y = angle;
        botRail.castShadow = true;
        group.add(botRail);

        // Pickets along this span
        const numPickets = Math.floor(spanLen / picketSpacing);
        for (let p = 1; p < numPickets; p++) {
          const pt = p / numPickets;
          const ppx = px + spanDx * pt;
          const ppz = pz + spanDz * pt;
          const picketGeo = new THREE.BoxGeometry(picketWidth, picketHeight, picketWidth);
          const picket = new THREE.Mesh(picketGeo, mat);
          picket.position.set(ppx, bottomRailY + picketHeight / 2, ppz);
          picket.castShadow = true;
          group.add(picket);
        }
      }
    }
  }

  // West edge: X = -20, Z from -25 to 135
  buildFenceSegment(westX, southZ, westX, northZ);

  // North edge: Z = 135, X from -20 to 220
  buildFenceSegment(westX, northZ, eastX, northZ);

  // East edge: X = 220, Z from 135 to -25
  buildFenceSegment(eastX, northZ, eastX, southZ);

  // South edge with gate gap: Z = -25, X from -20 to 220
  // Split into two segments around the gate opening
  buildFenceSegment(westX, southZ, gateGapStart, southZ);   // west side of gate
  buildFenceSegment(gateGapEnd, southZ, eastX, southZ);     // east side of gate

  return group;
}

// ─── 2. Main Gate & Entry ───────────────────────────────────────────────────

function createMainGate(materials) {
  const group = new THREE.Group();
  group.name = 'main-gate';

  const gateZ = -45;
  const pillarW = 3;
  const pillarH = 10;
  const pillarD = 3;
  const capW = 4;
  const capH = 1.5;
  const capD = 4;

  // Left pillar (X=55)
  const leftPillarGeo = new THREE.BoxGeometry(pillarW, pillarH, pillarD);
  const leftPillar = new THREE.Mesh(leftPillarGeo, materials.column);
  leftPillar.position.set(55, pillarH / 2, gateZ);
  leftPillar.castShadow = true;
  leftPillar.receiveShadow = true;
  group.add(leftPillar);

  // Left pillar cap
  const leftCapGeo = new THREE.BoxGeometry(capW, capH, capD);
  const leftCap = new THREE.Mesh(leftCapGeo, materials.column);
  leftCap.position.set(55, pillarH + capH / 2, gateZ);
  leftCap.castShadow = true;
  group.add(leftCap);

  // Right pillar (X=85)
  const rightPillarGeo = new THREE.BoxGeometry(pillarW, pillarH, pillarD);
  const rightPillar = new THREE.Mesh(rightPillarGeo, materials.column);
  rightPillar.position.set(85, pillarH / 2, gateZ);
  rightPillar.castShadow = true;
  rightPillar.receiveShadow = true;
  group.add(rightPillar);

  // Right pillar cap
  const rightCapGeo = new THREE.BoxGeometry(capW, capH, capD);
  const rightCap = new THREE.Mesh(rightCapGeo, materials.column);
  rightCap.position.set(85, pillarH + capH / 2, gateZ);
  rightCap.castShadow = true;
  group.add(rightCap);

  // Vehicle gate: two panels filling the 30ft gap (55 to 85), each 13ft wide
  // Left gate panel: centered at X=63
  const gateH = 8;
  const gateThick = 0.3;

  const leftGateGeo = new THREE.BoxGeometry(13, gateH, gateThick);
  const leftGate = new THREE.Mesh(leftGateGeo, materials.iron);
  leftGate.position.set(63, gateH / 2, gateZ);
  leftGate.castShadow = true;
  group.add(leftGate);

  // Right gate panel: centered at X=77
  const rightGateGeo = new THREE.BoxGeometry(13, gateH, gateThick);
  const rightGate = new THREE.Mesh(rightGateGeo, materials.iron);
  rightGate.position.set(77, gateH / 2, gateZ);
  rightGate.castShadow = true;
  group.add(rightGate);

  // Horizontal bars on gate panels for visual detail
  for (const centerX of [63, 77]) {
    for (const barY of [2, 4, 6]) {
      const barGeo = new THREE.BoxGeometry(12.5, 0.2, 0.15);
      const bar = new THREE.Mesh(barGeo, materials.iron);
      bar.position.set(centerX, barY, gateZ);
      group.add(bar);
    }
    // Vertical pickets on each gate panel
    for (let vx = -5.5; vx <= 5.5; vx += 1.5) {
      const vPicketGeo = new THREE.BoxGeometry(0.15, gateH - 0.6, 0.15);
      const vPicket = new THREE.Mesh(vPicketGeo, materials.iron);
      vPicket.position.set(centerX + vx, gateH / 2, gateZ);
      group.add(vPicket);
    }
  }

  // Pedestrian gate: 4ft wide, next to left pillar outside
  // Centered at X=53
  const pedGateGeo = new THREE.BoxGeometry(4, 7, gateThick);
  const pedGate = new THREE.Mesh(pedGateGeo, materials.iron);
  pedGate.position.set(53, 3.5, gateZ);
  pedGate.castShadow = true;
  group.add(pedGate);

  // Pedestrian gate pickets
  for (let vx = -1.5; vx <= 1.5; vx += 1) {
    const pPicketGeo = new THREE.BoxGeometry(0.12, 6, 0.12);
    const pPicket = new THREE.Mesh(pPicketGeo, materials.iron);
    pPicket.position.set(53 + vx, 3.5, gateZ);
    group.add(pPicket);
  }

  return group;
}

// ─── 3. Security Bollards ───────────────────────────────────────────────────

function createBollards(materials) {
  const group = new THREE.Group();
  group.name = 'bollards';

  const bollardRadius = 0.5;
  const bollardHeight = 3;
  const count = 5;
  const spacing = 6;
  const centerX = 70;
  const z = -48;

  for (let i = 0; i < count; i++) {
    const x = centerX + (i - (count - 1) / 2) * spacing;

    // Bollard cylinder
    const bollardGeo = new THREE.CylinderGeometry(bollardRadius, bollardRadius, bollardHeight, 12);
    const bollard = new THREE.Mesh(bollardGeo, materials.bollardMaterial);
    bollard.position.set(x, bollardHeight / 2, z);
    bollard.castShadow = true;
    bollard.receiveShadow = true;
    group.add(bollard);

    // Reflective band at top (small torus)
    const bandGeo = new THREE.TorusGeometry(bollardRadius + 0.05, 0.08, 8, 16);
    const bandMat = new THREE.MeshStandardMaterial({
      color: 0xdddddd,
      roughness: 0.1,
      metalness: 0.9
    });
    const band = new THREE.Mesh(bandGeo, bandMat);
    band.rotation.x = Math.PI / 2;
    band.position.set(x, bollardHeight - 0.3, z);
    group.add(band);
  }

  return group;
}

// ─── 4. Street Lamps ────────────────────────────────────────────────────────

function createStreetLamps(materials) {
  const group = new THREE.Group();
  group.name = 'street-lamps';

  const lampPositions = [
    { x: 50,  z: -50 },   // outside gate left
    { x: 90,  z: -50 },   // outside gate right
    { x: 35,  z: -30 },   // flanking driveway left
    { x: 105, z: -30 },   // flanking driveway right
    { x: -15, z: 30 },    // along west sidewalk
    { x: -15, z: 70 }     // along west sidewalk
  ];

  const poleRadius = 0.4;
  const poleHeight = 18;
  const armLen = 4;

  lampPositions.forEach(pos => {
    const lampGroup = new THREE.Group();

    // Pole
    const poleGeo = new THREE.CylinderGeometry(poleRadius * 0.6, poleRadius, poleHeight, 8);
    const pole = new THREE.Mesh(poleGeo, materials.streetLampMetal);
    pole.position.set(0, poleHeight / 2, 0);
    pole.castShadow = true;
    lampGroup.add(pole);

    // Arm (angled 30 degrees from vertical)
    const armGeo = new THREE.BoxGeometry(0.3, 0.3, armLen);
    const arm = new THREE.Mesh(armGeo, materials.streetLampMetal);
    arm.position.set(0, poleHeight - 0.5, armLen / 2 - 0.5);
    arm.rotation.x = -Math.PI / 6; // 30 degrees from vertical
    arm.castShadow = true;
    lampGroup.add(arm);

    // Lamp head (housing)
    const headGeo = new THREE.BoxGeometry(2, 1.5, 1);
    const headMat = new THREE.MeshStandardMaterial({
      color: 0xfff5e0,
      roughness: 0.4,
      metalness: 0.3,
      emissive: 0xfff5e0,
      emissiveIntensity: 0.3
    });
    const head = new THREE.Mesh(headGeo, headMat);
    // Position at end of arm
    const armEndY = poleHeight - 0.5 + Math.cos(Math.PI / 6) * (armLen - 0.5);
    const armEndZ = Math.sin(Math.PI / 6) * (armLen - 0.5);
    head.position.set(0, armEndY, armEndZ);
    lampGroup.add(head);

    // Emissive underside (light glow)
    const glowGeo = new THREE.PlaneGeometry(1.8, 0.8);
    const glowMat = new THREE.MeshStandardMaterial({
      color: 0xfff5e0,
      emissive: 0xfff5e0,
      emissiveIntensity: 0.6,
      side: THREE.DoubleSide
    });
    const glow = new THREE.Mesh(glowGeo, glowMat);
    glow.rotation.x = -Math.PI / 2;
    glow.position.set(0, armEndY - 0.76, armEndZ);
    lampGroup.add(glow);

    lampGroup.position.set(pos.x, 0, pos.z);
    group.add(lampGroup);
  });

  return group;
}

// ─── 5. Flagpole ────────────────────────────────────────────────────────────

function createFlagpole(materials) {
  const group = new THREE.Group();
  group.name = 'flagpole';

  const x = 70;
  const z = -30;
  const poleHeight = 35;

  // Pole
  const poleGeo = new THREE.CylinderGeometry(0.2, 0.35, poleHeight, 10);
  const pole = new THREE.Mesh(poleGeo, materials.flagpoleMetal);
  pole.position.set(x, poleHeight / 2, z);
  pole.castShadow = true;
  group.add(pole);

  // Ball finial at top
  const ballGeo = new THREE.SphereGeometry(0.8, 12, 10);
  const ball = new THREE.Mesh(ballGeo, materials.flagpoleMetal);
  ball.position.set(x, poleHeight + 0.6, z);
  ball.castShadow = true;
  group.add(ball);

  // Flag with slight wave displacement
  const flagW = 8;
  const flagH = 5;
  const flagGeo = new THREE.PlaneGeometry(flagW, flagH, 20, 10);
  const positions = flagGeo.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const fx = positions.getX(i);
    positions.setZ(i, Math.sin(fx * 0.5) * 0.5);
  }
  flagGeo.computeVertexNormals();

  const flag = new THREE.Mesh(flagGeo, materials.flagFabric);
  // Hang flag from top-left corner: pole side is at negative X edge of the plane
  flag.position.set(x + flagW / 2, poleHeight - flagH / 2 - 1, z);
  flag.castShadow = true;
  group.add(flag);

  // Base plate
  const baseGeo = new THREE.CylinderGeometry(1.5, 2, 1, 12);
  const base = new THREE.Mesh(baseGeo, materials.concrete);
  base.position.set(x, 0.5, z);
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  return group;
}

// ─── 6. Road - International Court NW ───────────────────────────────────────

function createRoad(materials) {
  const group = new THREE.Group();
  group.name = 'road';

  const roadStartX = -60;
  const roadEndX = 260;
  const roadWidth = roadEndX - roadStartX;   // 320
  const roadDepth = 30;
  const roadCenterZ = -55;
  const roadY = 0.04;

  // Main road surface
  const roadGeo = new THREE.PlaneGeometry(roadWidth, roadDepth);
  const road = new THREE.Mesh(roadGeo, materials.roadAsphalt);
  road.rotation.x = -Math.PI / 2;
  road.position.set(roadStartX + roadWidth / 2, roadY, roadCenterZ);
  road.receiveShadow = true;
  group.add(road);

  // North curb (closer to building, at Z = -35 + 15 = -20)
  const curbW = 0.8;
  const curbH = 0.6;
  const northCurbGeo = new THREE.BoxGeometry(roadWidth, curbH, curbW);
  const northCurb = new THREE.Mesh(northCurbGeo, materials.curb);
  northCurb.position.set(roadStartX + roadWidth / 2, curbH / 2, roadCenterZ + roadDepth / 2);
  northCurb.castShadow = true;
  northCurb.receiveShadow = true;
  group.add(northCurb);

  // South curb
  const southCurbGeo = new THREE.BoxGeometry(roadWidth, curbH, curbW);
  const southCurb = new THREE.Mesh(southCurbGeo, materials.curb);
  southCurb.position.set(roadStartX + roadWidth / 2, curbH / 2, roadCenterZ - roadDepth / 2);
  southCurb.castShadow = true;
  southCurb.receiveShadow = true;
  group.add(southCurb);

  // Center line (solid yellow/white stripe down the middle)
  const centerLineGeo = new THREE.PlaneGeometry(roadWidth, 0.3);
  const centerLine = new THREE.Mesh(centerLineGeo, materials.roadMarkings);
  centerLine.rotation.x = -Math.PI / 2;
  centerLine.position.set(roadStartX + roadWidth / 2, roadY + 0.01, roadCenterZ);
  group.add(centerLine);

  // Dashed side lines along both edges
  const dashLen = 10;
  const dashGap = 5;
  const dashWidth = 0.2;
  const totalDashUnit = dashLen + dashGap;
  const numDashes = Math.floor(roadWidth / totalDashUnit);

  for (let side = -1; side <= 1; side += 2) {
    const lineZ = roadCenterZ + side * (roadDepth / 2 - 2); // 2ft inset from curb
    for (let d = 0; d < numDashes; d++) {
      const dashX = roadStartX + d * totalDashUnit + dashLen / 2;
      const dashGeo = new THREE.PlaneGeometry(dashLen, dashWidth);
      const dash = new THREE.Mesh(dashGeo, materials.roadMarkings);
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(dashX, roadY + 0.01, lineZ);
      group.add(dash);
    }
  }

  return group;
}

// ─── 7. Neighboring Buildings ───────────────────────────────────────────────

function createNeighborBuildings(materials) {
  const group = new THREE.Group();
  group.name = 'neighbor-buildings';

  const neighbors = [
    { x: -80, z: 10, w: 60, d: 80, h: 35 },   // Building West
    { x: -50, z: 140, w: 50, d: 60, h: 30 },   // Building NW
    { x: 240, z: 10, w: 55, d: 70, h: 40 }     // Building East
  ];

  neighbors.forEach(n => {
    const geo = new THREE.BoxGeometry(n.w, n.h, n.d);
    const mesh = new THREE.Mesh(geo, materials.neighborBuilding);
    mesh.position.set(n.x + n.w / 2, n.h / 2, n.z + n.d / 2);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);

    // Simple flat roof cap (slightly different shade)
    const roofGeo = new THREE.BoxGeometry(n.w + 1, 0.5, n.d + 1);
    const roofMat = new THREE.MeshStandardMaterial({
      color: 0x999999,
      roughness: 0.8,
      metalness: 0.05
    });
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.position.set(n.x + n.w / 2, n.h + 0.25, n.z + n.d / 2);
    roof.receiveShadow = true;
    group.add(roof);
  });

  return group;
}

// ─── 8. Enhanced Landscaping ────────────────────────────────────────────────

function createLandscaping(geometry, materials) {
  const group = new THREE.Group();
  group.name = 'landscaping';

  // ── Hedges along driveway ──────────────────────────────────────────────
  const hedgeMat = materials.hedgeGreen;

  // Left hedge row: X=45, from Z=-35 to Z=-15 (20ft long)
  const leftHedgeGeo = new THREE.BoxGeometry(2, 4, 20);
  const leftHedge = new THREE.Mesh(leftHedgeGeo, hedgeMat);
  leftHedge.position.set(45, 2, -25);
  leftHedge.castShadow = true;
  leftHedge.receiveShadow = true;
  group.add(leftHedge);

  // Right hedge row: X=95, from Z=-35 to Z=-15 (20ft long)
  const rightHedgeGeo = new THREE.BoxGeometry(2, 4, 20);
  const rightHedge = new THREE.Mesh(rightHedgeGeo, hedgeMat);
  rightHedge.position.set(95, 2, -25);
  rightHedge.castShadow = true;
  rightHedge.receiveShadow = true;
  group.add(rightHedge);

  // ── Hedges along west side of building (3 segments with gaps) ─────────
  // West side: X=-5, Z=-10 to Z=90
  const westHedgeSegments = [
    { z1: -10, z2: 20 },    // 30ft
    { z1: 25, z2: 55 },     // 30ft
    { z1: 60, z2: 85 }      // 25ft
  ];
  westHedgeSegments.forEach(seg => {
    const len = seg.z2 - seg.z1;
    const geo = new THREE.BoxGeometry(2, 4, len);
    const mesh = new THREE.Mesh(geo, hedgeMat);
    mesh.position.set(-5, 2, seg.z1 + len / 2);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  });

  // ── Hedges along north side of building (segments) ────────────────────
  // North side: Z=110, X=10 to X=130
  const northHedgeSegments = [
    { x1: 10, x2: 40 },    // 30ft
    { x1: 45, x2: 80 },    // 35ft
    { x1: 85, x2: 115 },   // 30ft
    { x1: 120, x2: 130 }   // 10ft
  ];
  northHedgeSegments.forEach(seg => {
    const len = seg.x2 - seg.x1;
    const geo = new THREE.BoxGeometry(len, 4, 2);
    const mesh = new THREE.Mesh(geo, hedgeMat);
    mesh.position.set(seg.x1 + len / 2, 2, 110);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  });

  // ── Flower beds flanking the entrance ─────────────────────────────────
  const soilMat = new THREE.MeshStandardMaterial({
    color: 0x8b4513,
    roughness: 0.95,
    metalness: 0.0
  });
  const flowerMat = new THREE.MeshStandardMaterial({
    color: 0xc44040,
    roughness: 0.9,
    metalness: 0.0
  });

  // Left flower bed: flanking driveway, 10x8x1
  const leftBedGeo = new THREE.BoxGeometry(10, 1, 8);
  const leftBed = new THREE.Mesh(leftBedGeo, soilMat);
  leftBed.position.set(50, 0.5, -20);
  leftBed.receiveShadow = true;
  group.add(leftBed);

  // Flowers on top of left bed (small colorful spheres/boxes)
  for (let fx = -3; fx <= 3; fx += 2) {
    for (let fz = -2.5; fz <= 2.5; fz += 2) {
      const flGeo = new THREE.SphereGeometry(0.6, 6, 5);
      const fl = new THREE.Mesh(flGeo, flowerMat);
      fl.position.set(50 + fx, 1.3, -20 + fz);
      group.add(fl);
    }
  }

  // Right flower bed: flanking driveway, 10x8x1
  const rightBedGeo = new THREE.BoxGeometry(10, 1, 8);
  const rightBed = new THREE.Mesh(rightBedGeo, soilMat);
  rightBed.position.set(90, 0.5, -20);
  rightBed.receiveShadow = true;
  group.add(rightBed);

  // Flowers on top of right bed
  for (let fx = -3; fx <= 3; fx += 2) {
    for (let fz = -2.5; fz <= 2.5; fz += 2) {
      const flGeo = new THREE.SphereGeometry(0.6, 6, 5);
      const fl2 = new THREE.Mesh(flGeo, flowerMat);
      fl2.position.set(90 + fx, 1.3, -20 + fz);
      group.add(fl2);
    }
  }

  // ── Additional trees ──────────────────────────────────────────────────
  const extraTrees = [
    { x: 25,  z: -25, canopyRadius: 10, trunkHeight: 18, canopyHeight: 12 },
    { x: 115, z: -25, canopyRadius: 10, trunkHeight: 18, canopyHeight: 12 },
    { x: -10, z: -25, canopyRadius: 11, trunkHeight: 20, canopyHeight: 14 },
    { x: 170, z: -25, canopyRadius: 12, trunkHeight: 20, canopyHeight: 14 }
  ];

  extraTrees.forEach(tree => {
    const treeGroup = createTree(tree, materials);
    group.add(treeGroup);
  });

  return group;
}

// ─── 9. Enhanced Driveway ───────────────────────────────────────────────────

function createEnhancedDriveway(materials) {
  const group = new THREE.Group();
  group.name = 'enhanced-driveway';

  // Extended driveway from road (Z=-55) up to building entrance (Z=-19)
  // Width: 30ft (X=55 to X=85)
  const driveW = 30;
  const driveD = 36;  // from Z=-55 to Z=-19
  const driveGeo = new THREE.PlaneGeometry(driveW, driveD);
  const driveMat = materials.concrete; // lighter surface than road
  const drive = new THREE.Mesh(driveGeo, driveMat);
  drive.rotation.x = -Math.PI / 2;
  drive.position.set(70, 0.08, -37); // centered at X=70, midpoint of Z range
  drive.receiveShadow = true;
  group.add(drive);

  // Driveway edge lines (subtle curb borders on each side)
  for (const edgeX of [55, 85]) {
    const edgeGeo = new THREE.BoxGeometry(0.4, 0.3, driveD);
    const edge = new THREE.Mesh(edgeGeo, materials.curb);
    edge.position.set(edgeX, 0.15, -37);
    edge.receiveShadow = true;
    group.add(edge);
  }

  return group;
}
