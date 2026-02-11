/**
 * Environment elements: ground plane, trees, parking, sidewalks
 */

import * as THREE from 'three';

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

  // Sky dome
  const sky = createSky();
  group.add(sky);

  return group;
}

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
  // Slightly squash vertically for a more natural shape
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
    // Horizon: lighter, zenith: deeper blue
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
