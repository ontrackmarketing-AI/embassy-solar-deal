/**
 * Building geometry construction for UAE Embassy 3D visualization
 * Multi-section approach: cross arms at full height, corner sections lower
 * Partition walls between sections, parapets on outer edges
 */

import * as THREE from 'three';

export function createBuilding(geometry, materials) {
  const group = new THREE.Group();
  group.name = 'building';

  // Create each building section (box per section)
  geometry.sections.forEach((section, index) => {
    const sectionGroup = createSection(section, materials, index);
    group.add(sectionGroup);
  });

  // Create partition walls between sections of different heights
  if (geometry.partitions) {
    const partGroup = createPartitions(geometry, materials);
    group.add(partGroup);
  }

  // Create outer parapets (around perimeter of each section)
  const parapetGroup = createSectionParapets(geometry, materials);
  group.add(parapetGroup);

  // Create domes
  geometry.domes.forEach(dome => {
    const domeGroup = createDome(dome, materials);
    group.add(domeGroup);
  });

  // Create rooftop equipment
  if (geometry.rooftopEquipment) {
    const equipGroup = createRooftopEquipment(geometry, materials);
    group.add(equipGroup);
  }

  // Create auxiliary building
  if (geometry.auxiliary) {
    const aux = createAuxiliary(geometry.auxiliary, materials);
    group.add(aux);
  }

  return group;
}

function createSection(section, materials, index) {
  const group = new THREE.Group();
  group.name = section.id;

  // Building body
  const bodyGeo = new THREE.BoxGeometry(section.width, section.height, section.depth);
  const bodyMesh = new THREE.Mesh(bodyGeo, materials.sandstone);
  bodyMesh.position.set(
    section.x + section.width / 2,
    section.height / 2,
    section.z + section.depth / 2
  );
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  group.add(bodyMesh);

  // Roof surface — offset Y slightly per section to prevent z-fighting
  const roofGeo = new THREE.PlaneGeometry(section.width, section.depth);
  const roofMesh = new THREE.Mesh(roofGeo, materials.tpoRoof);
  roofMesh.rotation.x = -Math.PI / 2;
  roofMesh.position.set(
    section.x + section.width / 2,
    section.height + 0.1 + index * 0.02,
    section.z + section.depth / 2
  );
  roofMesh.receiveShadow = true;
  group.add(roofMesh);

  // Window bands on large sections
  if (section.width >= 20 && section.depth >= 20) {
    addWindowBands(group, section, materials);
  }

  return group;
}

function addWindowBands(group, section, materials) {
  const windowHeight = 4;
  const floors = Math.floor(section.height / 15);

  for (let floor = 0; floor < floors; floor++) {
    const y = 8 + floor * 14;
    if (y + windowHeight > section.height) continue;

    // South face
    if (section.depth >= 20) {
      const southGeo = new THREE.PlaneGeometry(section.width - 8, windowHeight);
      const southMesh = new THREE.Mesh(southGeo, materials.glass);
      southMesh.position.set(section.x + section.width / 2, y, section.z + 0.1);
      group.add(southMesh);

      // North face
      const northMesh = southMesh.clone();
      northMesh.position.z = section.z + section.depth - 0.1;
      northMesh.rotation.y = Math.PI;
      group.add(northMesh);
    }

    // East face
    if (section.width >= 20) {
      const eastGeo = new THREE.PlaneGeometry(section.depth - 8, windowHeight);
      const eastMesh = new THREE.Mesh(eastGeo, materials.glass);
      eastMesh.position.set(section.x + section.width - 0.1, y, section.z + section.depth / 2);
      eastMesh.rotation.y = Math.PI / 2;
      group.add(eastMesh);

      // West face
      const westMesh = eastMesh.clone();
      westMesh.position.x = section.x + 0.1;
      westMesh.rotation.y = -Math.PI / 2;
      group.add(westMesh);
    }
  }
}

function createPartitions(geometry, materials) {
  const group = new THREE.Group();
  group.name = 'partitions';

  const t = geometry.parapet.thickness;

  geometry.partitions.forEach((part) => {
    const [x1, z1, x2, z2, bottomY, topY] = part;
    const dx = x2 - x1;
    const dz = z2 - z1;
    const length = Math.sqrt(dx * dx + dz * dz);
    const wallHeight = topY - bottomY + geometry.parapet.height;

    if (length < 1) return;

    const geo = new THREE.BoxGeometry(length, wallHeight, t);
    const mesh = new THREE.Mesh(geo, materials.parapet);

    mesh.position.set(
      (x1 + x2) / 2,
      bottomY + wallHeight / 2,
      (z1 + z2) / 2
    );

    const angle = Math.atan2(dz, dx);
    mesh.rotation.y = -angle;

    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  });

  return group;
}

function createSectionParapets(geometry, materials) {
  const group = new THREE.Group();
  group.name = 'parapets';

  const h = geometry.parapet.height;
  const t = geometry.parapet.thickness;

  // Build a set of all section edges, then only create parapets
  // for edges that are on the outer perimeter (not shared between sections)
  const edgeCounts = new Map();

  geometry.sections.forEach(section => {
    const edges = getSectionEdges(section);
    edges.forEach(edge => {
      const key = edgeKey(edge);
      edgeCounts.set(key, (edgeCounts.get(key) || 0) + 1);
    });
  });

  geometry.sections.forEach(section => {
    const roofY = section.height;
    const edges = getSectionEdges(section);

    edges.forEach(edge => {
      const key = edgeKey(edge);
      const count = edgeCounts.get(key) || 0;

      // Only create parapet if this edge is on the outer perimeter
      if (count > 1) return;

      // Check if this edge is covered by a partition wall
      const isPartition = geometry.partitions && geometry.partitions.some(p => {
        const [px1, pz1, px2, pz2] = p;
        return Math.abs(px1 - edge[0]) < 1 && Math.abs(pz1 - edge[1]) < 1 &&
               Math.abs(px2 - edge[2]) < 1 && Math.abs(pz2 - edge[3]) < 1;
      });
      if (isPartition) return;

      const [x1, z1, x2, z2] = edge;
      const dx = x2 - x1;
      const dz = z2 - z1;
      const length = Math.sqrt(dx * dx + dz * dz);

      if (length < 1) return;

      const geo = new THREE.BoxGeometry(length, h, t);
      const mesh = new THREE.Mesh(geo, materials.parapet);

      mesh.position.set(
        (x1 + x2) / 2,
        roofY + h / 2,
        (z1 + z2) / 2
      );

      const angle = Math.atan2(dz, dx);
      mesh.rotation.y = -angle;

      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
    });
  });

  return group;
}

function getSectionEdges(section) {
  const { x, z, width, depth } = section;
  return [
    [x, z, x + width, z],             // south
    [x + width, z, x + width, z + depth], // east
    [x + width, z + depth, x, z + depth], // north
    [x, z + depth, x, z]              // west
  ];
}

function edgeKey(edge) {
  const [x1, z1, x2, z2] = edge;
  if (x1 < x2 || (x1 === x2 && z1 < z2)) {
    return `${x1},${z1}-${x2},${z2}`;
  }
  return `${x2},${z2}-${x1},${z1}`;
}

function createDome(dome, materials) {
  const group = new THREE.Group();
  group.name = dome.id;

  const baseY = 45;

  // Cylindrical drum base
  const drumGeo = new THREE.CylinderGeometry(
    dome.drumRadius, dome.drumRadius, dome.drumHeight, 32
  );
  const drumMesh = new THREE.Mesh(drumGeo, materials.domeMarble);
  drumMesh.position.set(dome.x, baseY + dome.drumHeight / 2, dome.z);
  drumMesh.castShadow = true;
  group.add(drumMesh);

  // Hemisphere dome
  const domeGeo = new THREE.SphereGeometry(
    dome.radius, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2
  );
  const domeMesh = new THREE.Mesh(domeGeo, materials.domeMarble);
  domeMesh.position.set(dome.x, baseY + dome.drumHeight, dome.z);
  domeMesh.castShadow = true;
  group.add(domeMesh);

  // Gold finial
  const finialGeo = new THREE.ConeGeometry(1.5, dome.finialHeight, 8);
  const finialMesh = new THREE.Mesh(finialGeo, materials.goldFinial);
  finialMesh.position.set(
    dome.x,
    baseY + dome.drumHeight + dome.radius + dome.finialHeight / 2,
    dome.z
  );
  finialMesh.castShadow = true;
  group.add(finialMesh);

  // Crescent moon
  const crescentGroup = createCrescent(materials.goldFinial);
  crescentGroup.position.set(
    dome.x,
    baseY + dome.drumHeight + dome.radius + dome.finialHeight + 1.5,
    dome.z
  );
  crescentGroup.scale.setScalar(1.5);
  group.add(crescentGroup);

  return group;
}

function createCrescent(material) {
  const group = new THREE.Group();

  const outerGeo = new THREE.SphereGeometry(1, 16, 16);
  const outerMesh = new THREE.Mesh(outerGeo, material);
  group.add(outerMesh);

  const innerGeo = new THREE.SphereGeometry(0.85, 16, 16);
  const innerMat = material.clone();
  innerMat.color.setHex(0x1a365d);
  innerMat.metalness = 0;
  innerMat.roughness = 1;
  const innerMesh = new THREE.Mesh(innerGeo, innerMat);
  innerMesh.position.x = 0.4;
  group.add(innerMesh);

  return group;
}

function createRooftopEquipment(geometry, materials) {
  const group = new THREE.Group();
  group.name = 'rooftop-equipment';

  geometry.rooftopEquipment.forEach(equip => {
    const section = findSectionAt(equip.x + equip.width / 2, equip.z + equip.depth / 2, geometry.sections);
    const roofY = section ? section.height : 45;

    let material;
    if (equip.type === 'hvac') {
      material = materials.hvacUnit || materials.concrete;
    } else if (equip.type === 'penthouse') {
      material = materials.mechanicalBox || materials.sandstone;
    } else {
      material = materials.mechanicalBox || materials.concrete;
    }

    const geo = new THREE.BoxGeometry(equip.width, equip.height, equip.depth);
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.set(
      equip.x + equip.width / 2,
      roofY + equip.height / 2,
      equip.z + equip.depth / 2
    );
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.name = equip.id;
    group.add(mesh);
  });

  return group;
}

function findSectionAt(x, z, sections) {
  for (const s of sections) {
    if (x >= s.x && x <= s.x + s.width && z >= s.z && z <= s.z + s.depth) {
      return s;
    }
  }
  return null;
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
