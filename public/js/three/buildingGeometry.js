/**
 * Building geometry construction for Saudi Embassy 3D visualization
 * Creates wings, domes, parapets from geometry data
 */

import * as THREE from 'three';

export function createBuilding(geometry, materials) {
  const group = new THREE.Group();
  group.name = 'building';

  // Create building wings (L-shape)
  geometry.wings.forEach(wing => {
    const wingGroup = createWing(wing, materials, geometry.roof.color);
    group.add(wingGroup);
  });

  // Create domes
  geometry.domes.forEach(dome => {
    const domeGroup = createDome(dome, materials);
    group.add(domeGroup);
  });

  // Create parapet walls
  const parapetGroup = createParapets(geometry, materials);
  group.add(parapetGroup);

  // Create auxiliary building
  if (geometry.auxiliary) {
    const aux = createAuxiliary(geometry.auxiliary, materials);
    group.add(aux);
  }

  return group;
}

function createWing(wing, materials, roofColor) {
  const group = new THREE.Group();
  group.name = wing.id;

  // Building body - extruded box
  const bodyGeo = new THREE.BoxGeometry(wing.width, wing.height, wing.depth);
  const bodyMesh = new THREE.Mesh(bodyGeo, materials.sandstone);
  bodyMesh.position.set(
    wing.x + wing.width / 2,
    wing.height / 2,
    wing.z + wing.depth / 2
  );
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  group.add(bodyMesh);

  // Roof surface (slightly above building top)
  const roofGeo = new THREE.PlaneGeometry(wing.width, wing.depth);
  const roofMesh = new THREE.Mesh(roofGeo, materials.tpoRoof);
  roofMesh.rotation.x = -Math.PI / 2;
  roofMesh.position.set(
    wing.x + wing.width / 2,
    wing.height + 0.1,
    wing.z + wing.depth / 2
  );
  roofMesh.receiveShadow = true;
  group.add(roofMesh);

  // Window bands (decorative strips on each face)
  addWindowBands(group, wing, materials);

  return group;
}

function addWindowBands(group, wing, materials) {
  const windowHeight = 4;
  const floors = Math.floor(wing.height / 15);

  for (let floor = 0; floor < floors; floor++) {
    const y = 8 + floor * 14;
    if (y + windowHeight > wing.height) continue;

    // South face
    const southGeo = new THREE.PlaneGeometry(wing.width - 10, windowHeight);
    const southMesh = new THREE.Mesh(southGeo, materials.glass);
    southMesh.position.set(wing.x + wing.width / 2, y, wing.z + 0.1);
    group.add(southMesh);

    // North face
    const northMesh = southMesh.clone();
    northMesh.position.z = wing.z + wing.depth - 0.1;
    northMesh.rotation.y = Math.PI;
    group.add(northMesh);

    // East face
    const eastGeo = new THREE.PlaneGeometry(wing.depth - 10, windowHeight);
    const eastMesh = new THREE.Mesh(eastGeo, materials.glass);
    eastMesh.position.set(wing.x + wing.width - 0.1, y, wing.z + wing.depth / 2);
    eastMesh.rotation.y = Math.PI / 2;
    group.add(eastMesh);

    // West face
    const westMesh = eastMesh.clone();
    westMesh.position.x = wing.x + 0.1;
    westMesh.rotation.y = -Math.PI / 2;
    group.add(westMesh);
  }
}

function createDome(dome, materials) {
  const group = new THREE.Group();
  group.name = dome.id;

  // Cylindrical drum base
  const drumGeo = new THREE.CylinderGeometry(
    dome.drumRadius, dome.drumRadius, dome.drumHeight, 32
  );
  const drumMesh = new THREE.Mesh(drumGeo, materials.domeMarble);
  drumMesh.position.set(dome.x, 45 + dome.drumHeight / 2, dome.z);
  drumMesh.castShadow = true;
  group.add(drumMesh);

  // Hemisphere dome
  const domeGeo = new THREE.SphereGeometry(
    dome.radius, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2
  );
  const domeMesh = new THREE.Mesh(domeGeo, materials.domeMarble);
  domeMesh.position.set(dome.x, 45 + dome.drumHeight, dome.z);
  domeMesh.castShadow = true;
  group.add(domeMesh);

  // Gold finial on top
  const finialGeo = new THREE.ConeGeometry(1.5, dome.finialHeight, 8);
  const finialMesh = new THREE.Mesh(finialGeo, materials.goldFinial);
  finialMesh.position.set(
    dome.x,
    45 + dome.drumHeight + dome.radius + dome.finialHeight / 2,
    dome.z
  );
  finialMesh.castShadow = true;
  group.add(finialMesh);

  // Crescent moon on finial
  const crescentGroup = createCrescent(materials.goldFinial);
  crescentGroup.position.set(
    dome.x,
    45 + dome.drumHeight + dome.radius + dome.finialHeight + 1.5,
    dome.z
  );
  crescentGroup.scale.setScalar(1.5);
  group.add(crescentGroup);

  return group;
}

function createCrescent(material) {
  const group = new THREE.Group();

  // Outer sphere (main moon)
  const outerGeo = new THREE.SphereGeometry(1, 16, 16);
  const outerMesh = new THREE.Mesh(outerGeo, material);
  group.add(outerMesh);

  // Inner sphere (cutout) - slightly offset to create crescent
  const innerGeo = new THREE.SphereGeometry(0.85, 16, 16);
  const innerMat = material.clone();
  // Use a darker shade to simulate the cutout
  innerMat.color.setHex(0x1a365d);
  innerMat.metalness = 0;
  innerMat.roughness = 1;
  const innerMesh = new THREE.Mesh(innerGeo, innerMat);
  innerMesh.position.x = 0.4;
  group.add(innerMesh);

  return group;
}

function createParapets(geometry, materials) {
  const group = new THREE.Group();
  group.name = 'parapets';

  const h = geometry.parapet.height;
  const t = geometry.parapet.thickness;
  const roofY = 45; // building height

  geometry.parapet.segments.forEach((seg, i) => {
    const [x1, z1, x2, z2] = seg;
    const dx = x2 - x1;
    const dz = z2 - z1;
    const length = Math.sqrt(dx * dx + dz * dz);

    if (length < 1) return; // skip degenerate segments

    const geo = new THREE.BoxGeometry(length, h, t);
    const mesh = new THREE.Mesh(geo, materials.parapet);

    // Position at midpoint of segment
    mesh.position.set(
      (x1 + x2) / 2,
      roofY + h / 2,
      (z1 + z2) / 2
    );

    // Rotate to align with segment direction
    const angle = Math.atan2(dz, dx);
    mesh.rotation.y = -angle;

    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  });

  return group;
}

function createAuxiliary(aux, materials) {
  const group = new THREE.Group();
  group.name = 'auxiliary';

  const bodyGeo = new THREE.BoxGeometry(aux.width, aux.height, aux.depth);
  const bodyMesh = new THREE.Mesh(bodyGeo, materials.auxiliaryWall);
  bodyMesh.position.set(
    aux.x + aux.width / 2,
    aux.height / 2,
    aux.z + aux.depth / 2
  );
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  group.add(bodyMesh);

  // Roof
  const roofGeo = new THREE.PlaneGeometry(aux.width, aux.depth);
  const roofMesh = new THREE.Mesh(roofGeo, materials.tpoRoof);
  roofMesh.rotation.x = -Math.PI / 2;
  roofMesh.position.set(
    aux.x + aux.width / 2,
    aux.height + 0.1,
    aux.z + aux.depth / 2
  );
  roofMesh.receiveShadow = true;
  group.add(roofMesh);

  return group;
}
