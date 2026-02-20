# L-Systems and Trees
> Category: 22 - Procedural Generation | Difficulty: Advanced | Three.js r170+

## Overview

Lindenmayer Systems (L-systems) are a formal grammar originally developed by biologist Aristid Lindenmayer to model plant growth. An L-system consists of an alphabet of symbols, production rules that expand symbols into longer strings, and an interpretation that maps the resulting string to geometric operations. When interpreted using turtle graphics in 3D, L-systems produce remarkably realistic plants, trees, and other organic structures.

The beauty of L-systems lies in their simplicity: a handful of rules applied recursively generate complex, self-similar branching structures that mirror the fractal nature of real vegetation. A three-rule grammar can produce a convincing tree with hundreds of branches, each exhibiting natural variation when stochastic (random) elements are introduced.

This guide covers deterministic and stochastic L-systems, 3D turtle graphics interpretation, tree geometry construction, leaf placement strategies, and wind animation techniques, all implemented in Three.js.

## Prerequisites

- Understanding of BufferGeometry and custom mesh creation
- Knowledge of 3D transformations (rotation, translation) and matrix math
- Familiarity with Euler angles and quaternions
- Basic understanding of formal grammars and recursion
- Three.js scene setup and animation loop

## Core Concepts

### L-System Grammar

An L-system is defined by:
- **Axiom**: The initial string (starting state)
- **Rules**: Production rules that replace symbols with new strings
- **Iterations**: How many times rules are applied

```javascript
class LSystem {
  constructor(axiom, rules, iterations) {
    this.axiom = axiom;
    this.rules = rules;
    this.iterations = iterations;
  }

  generate() {
    let current = this.axiom;

    for (let i = 0; i < this.iterations; i++) {
      let next = '';
      for (const char of current) {
        next += this.rules[char] || char; // Apply rule or keep symbol
      }
      current = next;
    }

    return current;
  }
}

// Classic fractal plant
const plant = new LSystem(
  'X',                                    // Axiom
  {
    'X': 'F+[[X]-X]-F[-FX]+X',          // Branch pattern
    'F': 'FF'                             // Stem growth
  },
  5                                        // Iterations
);

const result = plant.generate();
// Result: A long string of F, +, -, [, ], X symbols
```

### Stochastic L-Systems

Real plants are not perfectly symmetric. Stochastic L-systems add randomness by defining multiple production rules per symbol with associated probabilities.

```javascript
class StochasticLSystem {
  constructor(axiom, rules, iterations) {
    this.axiom = axiom;
    this.rules = rules;        // { symbol: [{ prob, replacement }] }
    this.iterations = iterations;
  }

  generate() {
    let current = this.axiom;

    for (let i = 0; i < this.iterations; i++) {
      let next = '';
      for (const char of current) {
        const ruleSet = this.rules[char];
        if (ruleSet) {
          const r = Math.random();
          let cumulative = 0;
          for (const rule of ruleSet) {
            cumulative += rule.prob;
            if (r < cumulative) {
              next += rule.replacement;
              break;
            }
          }
        } else {
          next += char;
        }
      }
      current = next;
    }

    return current;
  }
}

const stochasticTree = new StochasticLSystem(
  'A',
  {
    'A': [
      { prob: 0.4, replacement: 'F[+A][-A]FA' },
      { prob: 0.3, replacement: 'F[+A]FA' },
      { prob: 0.3, replacement: 'F[-A]FA' }
    ],
    'F': [
      { prob: 0.7, replacement: 'FF' },
      { prob: 0.3, replacement: 'FFF' }
    ]
  },
  5
);
```

### 3D Turtle Graphics Interpreter

The turtle interprets L-system symbols as movement and rotation commands in 3D space.

| Symbol | Action |
|--------|--------|
| `F` | Move forward, draw segment |
| `f` | Move forward, no drawing |
| `+` | Rotate right (yaw) |
| `-` | Rotate left (yaw) |
| `^` | Pitch up |
| `&` | Pitch down |
| `\\` | Roll clockwise |
| `/` | Roll counter-clockwise |
| `[` | Push state (save position, direction, width) |
| `]` | Pop state (restore position, direction, width) |
| `!` | Decrease segment width |
| `'` | Change color |

```javascript
import * as THREE from 'three';

class Turtle3D {
  constructor(options = {}) {
    this.position = new THREE.Vector3(0, 0, 0);
    this.heading = new THREE.Vector3(0, 1, 0);  // Up
    this.left = new THREE.Vector3(-1, 0, 0);
    this.up = new THREE.Vector3(0, 0, 1);

    this.angle = options.angle || 25;           // Degrees
    this.stepLength = options.stepLength || 1;
    this.initialWidth = options.initialWidth || 0.1;
    this.widthReduction = options.widthReduction || 0.7;
    this.lengthReduction = options.lengthReduction || 0.9;
    this.currentWidth = this.initialWidth;
    this.currentLength = this.stepLength;
    this.depth = 0;

    this.stack = [];
    this.segments = []; // { start, end, width, depth }
    this.leafPositions = []; // { position, direction }
  }

  pushState() {
    this.stack.push({
      position: this.position.clone(),
      heading: this.heading.clone(),
      left: this.left.clone(),
      up: this.up.clone(),
      width: this.currentWidth,
      length: this.currentLength,
      depth: this.depth
    });
    this.depth++;
    this.currentWidth *= this.widthReduction;
    this.currentLength *= this.lengthReduction;
  }

  popState() {
    const state = this.stack.pop();
    if (state) {
      this.position = state.position;
      this.heading = state.heading;
      this.left = state.left;
      this.up = state.up;
      this.currentWidth = state.width;
      this.currentLength = state.length;
      this.depth = state.depth;
    }
  }

  forward(draw = true) {
    const start = this.position.clone();
    this.position.addScaledVector(this.heading, this.currentLength);

    if (draw) {
      this.segments.push({
        start,
        end: this.position.clone(),
        width: this.currentWidth,
        depth: this.depth
      });
    }
  }

  rotateAroundAxis(axis, angleDeg) {
    const rad = THREE.MathUtils.degToRad(angleDeg);
    const q = new THREE.Quaternion().setFromAxisAngle(axis, rad);
    this.heading.applyQuaternion(q).normalize();
    this.left.applyQuaternion(q).normalize();
    this.up.applyQuaternion(q).normalize();
  }

  yawRight() { this.rotateAroundAxis(this.up, -this.angle + (Math.random() - 0.5) * 10); }
  yawLeft() { this.rotateAroundAxis(this.up, this.angle + (Math.random() - 0.5) * 10); }
  pitchUp() { this.rotateAroundAxis(this.left, this.angle + (Math.random() - 0.5) * 5); }
  pitchDown() { this.rotateAroundAxis(this.left, -this.angle + (Math.random() - 0.5) * 5); }
  rollCW() { this.rotateAroundAxis(this.heading, this.angle); }
  rollCCW() { this.rotateAroundAxis(this.heading, -this.angle); }

  addLeaf() {
    this.leafPositions.push({
      position: this.position.clone(),
      direction: this.heading.clone(),
      up: this.up.clone()
    });
  }

  interpret(str) {
    for (const char of str) {
      switch (char) {
        case 'F': this.forward(true); break;
        case 'f': this.forward(false); break;
        case '+': this.yawRight(); break;
        case '-': this.yawLeft(); break;
        case '^': this.pitchUp(); break;
        case '&': this.pitchDown(); break;
        case '\\': this.rollCW(); break;
        case '/': this.rollCCW(); break;
        case '[': this.pushState(); break;
        case ']': this.popState(); break;
        case 'L': this.addLeaf(); break;
      }
    }
    return { segments: this.segments, leaves: this.leafPositions };
  }
}
```

### Building Branch Geometry

Convert turtle segments into 3D cylinder meshes or a single merged BufferGeometry.

```javascript
function buildBranchGeometry(segments, radialSegments = 6) {
  const positions = [];
  const normals = [];
  const indices = [];
  const uvs = [];

  let vertexOffset = 0;

  for (const seg of segments) {
    const direction = new THREE.Vector3().subVectors(seg.end, seg.start);
    const length = direction.length();
    if (length < 0.001) continue;
    direction.normalize();

    // Build a local coordinate frame
    const up = Math.abs(direction.y) < 0.99
      ? new THREE.Vector3(0, 1, 0)
      : new THREE.Vector3(1, 0, 0);
    const right = new THREE.Vector3().crossVectors(direction, up).normalize();
    const forward = new THREE.Vector3().crossVectors(right, direction).normalize();

    const radius = seg.width;
    const taperRadius = radius * 0.7; // Taper toward the end

    // Generate cylinder ring at start and end
    for (let ring = 0; ring < 2; ring++) {
      const center = ring === 0 ? seg.start : seg.end;
      const r = ring === 0 ? radius : taperRadius;

      for (let i = 0; i <= radialSegments; i++) {
        const angle = (i / radialSegments) * Math.PI * 2;
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);

        const x = center.x + (right.x * cos + forward.x * sin) * r;
        const y = center.y + (right.y * cos + forward.y * sin) * r;
        const z = center.z + (right.z * cos + forward.z * sin) * r;

        positions.push(x, y, z);

        const nx = right.x * cos + forward.x * sin;
        const ny = right.y * cos + forward.y * sin;
        const nz = right.z * cos + forward.z * sin;
        normals.push(nx, ny, nz);

        uvs.push(i / radialSegments, ring);
      }
    }

    // Generate indices for this segment
    const ringVerts = radialSegments + 1;
    for (let i = 0; i < radialSegments; i++) {
      const a = vertexOffset + i;
      const b = vertexOffset + i + 1;
      const c = vertexOffset + ringVerts + i;
      const d = vertexOffset + ringVerts + i + 1;
      indices.push(a, c, b, b, c, d);
    }

    vertexOffset += ringVerts * 2;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);

  return geometry;
}
```

### Leaf Placement

Place leaf geometry at the positions recorded by the turtle.

```javascript
function createLeaves(leafPositions, scene) {
  // Leaf geometry: a simple quad
  const leafGeo = new THREE.PlaneGeometry(0.3, 0.4);
  const leafMat = new THREE.MeshStandardMaterial({
    color: 0x228B22,
    side: THREE.DoubleSide,
    transparent: true,
    alphaTest: 0.5
  });

  // Use InstancedMesh for performance
  const leafMesh = new THREE.InstancedMesh(leafGeo, leafMat, leafPositions.length);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  for (let i = 0; i < leafPositions.length; i++) {
    const leaf = leafPositions[i];
    dummy.position.copy(leaf.position);

    // Orient leaf to face outward with some randomness
    dummy.lookAt(
      leaf.position.x + leaf.direction.x + (Math.random() - 0.5) * 0.5,
      leaf.position.y + leaf.direction.y + (Math.random() - 0.5) * 0.5,
      leaf.position.z + leaf.direction.z + (Math.random() - 0.5) * 0.5
    );

    // Random scale
    const scale = 0.5 + Math.random() * 1.0;
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    leafMesh.setMatrixAt(i, dummy.matrix);

    // Vary green color
    color.setHSL(0.28 + Math.random() * 0.08, 0.6 + Math.random() * 0.2, 0.35 + Math.random() * 0.15);
    leafMesh.setColorAt(i, color);
  }

  leafMesh.instanceMatrix.needsUpdate = true;
  leafMesh.instanceColor.needsUpdate = true;
  scene.add(leafMesh);

  return leafMesh;
}
```

### Wind Animation

Animate branches and leaves by modifying vertex positions or using shaders.

```javascript
// Shader-based wind for leaves (vertex displacement)
const windLeafMaterial = new THREE.MeshStandardMaterial({
  color: 0x228B22,
  side: THREE.DoubleSide
});

windLeafMaterial.onBeforeCompile = (shader) => {
  shader.uniforms.uTime = { value: 0 };
  shader.uniforms.uWindStrength = { value: 0.3 };
  shader.uniforms.uWindFrequency = { value: 2.0 };

  shader.vertexShader = shader.vertexShader.replace(
    '#include <common>',
    `
    #include <common>
    uniform float uTime;
    uniform float uWindStrength;
    uniform float uWindFrequency;
    `
  );

  shader.vertexShader = shader.vertexShader.replace(
    '#include <begin_vertex>',
    `
    #include <begin_vertex>

    // Wind displacement based on world position
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    float windPhase = worldPos.x * 0.5 + worldPos.z * 0.3 + uTime * uWindFrequency;
    float windEffect = sin(windPhase) * uWindStrength;

    // Scale wind by height (more at top, none at base)
    float heightFactor = clamp(worldPos.y * 0.2, 0.0, 1.0);
    transformed.x += windEffect * heightFactor;
    transformed.z += windEffect * 0.5 * heightFactor;
    `
  );

  windLeafMaterial.userData.shader = shader;
};

// Update wind in animation loop
function animate(time) {
  if (windLeafMaterial.userData.shader) {
    windLeafMaterial.userData.shader.uniforms.uTime.value = time * 0.001;
  }
  requestAnimationFrame(animate);
  renderer.render(scene, camera);
}
```

## Complete Code Examples

### Example 1: Complete L-System Tree

```javascript
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb);

const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 100);
camera.position.set(0, 5, 12);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 4, 0);
controls.update();

// L-System definition for a 3D tree
const treeLSystem = new StochasticLSystem(
  'FFFA',
  {
    'A': [
      { prob: 0.35, replacement: 'F[^+FA][-FA][&FA]' },
      { prob: 0.35, replacement: 'F[+FA][&-FA]^FA' },
      { prob: 0.3,  replacement: 'F[^FA][-FA]L' }
    ],
    'F': [
      { prob: 1.0, replacement: 'FF' }
    ]
  },
  4
);

const treeString = treeLSystem.generate();

// Interpret with turtle
const turtle = new Turtle3D({
  angle: 25,
  stepLength: 0.15,
  initialWidth: 0.12,
  widthReduction: 0.65,
  lengthReduction: 0.85
});

const { segments, leaves } = turtle.interpret(treeString);

// Build and add branch geometry
const branchGeo = buildBranchGeometry(segments, 6);
const branchMat = new THREE.MeshStandardMaterial({
  color: 0x5C3A1E,
  roughness: 0.9,
  metalness: 0.0
});
const branchMesh = new THREE.Mesh(branchGeo, branchMat);
branchMesh.castShadow = true;
scene.add(branchMesh);

// Add leaves
const leafMesh = createLeaves(leaves, scene);
leafMesh.castShadow = true;

// Ground
const ground = new THREE.Mesh(
  new THREE.CircleGeometry(8, 32),
  new THREE.MeshStandardMaterial({ color: 0x4a7c3f })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// Lighting
scene.add(new THREE.AmbientLight(0x667788, 1.5));
const sun = new THREE.DirectionalLight(0xffeedd, 3);
sun.position.set(5, 10, 5);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -8;
sun.shadow.camera.right = 8;
sun.shadow.camera.top = 12;
sun.shadow.camera.bottom = -2;
scene.add(sun);

function animate() {
  requestAnimationFrame(animate);
  controls.update();
  renderer.render(scene, camera);
}
animate();
```

### Example 2: Classic 2D L-System Patterns in 3D

```javascript
import * as THREE from 'three';

// Famous L-system patterns rendered as 3D lines

function interpretAsLines(str, angle, stepLength) {
  const points = [];
  const stack = [];
  let x = 0, y = 0, dir = Math.PI / 2; // Start facing up

  for (const char of str) {
    switch (char) {
      case 'F':
      case 'G':
        const nx = x + Math.cos(dir) * stepLength;
        const ny = y + Math.sin(dir) * stepLength;
        points.push(
          new THREE.Vector3(x, ny, 0),
          new THREE.Vector3(nx, ny, 0)
        );
        x = nx;
        y = ny;
        break;
      case '+': dir += THREE.MathUtils.degToRad(angle); break;
      case '-': dir -= THREE.MathUtils.degToRad(angle); break;
      case '[': stack.push({ x, y, dir }); break;
      case ']':
        const state = stack.pop();
        x = state.x; y = state.y; dir = state.dir;
        break;
    }
  }
  return points;
}

// Koch Snowflake
const koch = new LSystem('F--F--F', { 'F': 'F+F--F+F' }, 4);
const kochPoints = interpretAsLines(koch.generate(), 60, 0.02);
const kochGeo = new THREE.BufferGeometry().setFromPoints(kochPoints);
const kochLine = new THREE.LineSegments(kochGeo, new THREE.LineBasicMaterial({ color: 0x00aaff }));
kochLine.position.x = -5;
scene.add(kochLine);

// Sierpinski Triangle
const sierpinski = new LSystem('F-G-G', {
  'F': 'F-G+F+G-F',
  'G': 'GG'
}, 6);
const sierpinskiPoints = interpretAsLines(sierpinski.generate(), 120, 0.01);
const sierpinskiGeo = new THREE.BufferGeometry().setFromPoints(sierpinskiPoints);
const sierpinskiLine = new THREE.LineSegments(sierpinskiGeo, new THREE.LineBasicMaterial({ color: 0xff6600 }));
scene.add(sierpinskiLine);

// Dragon Curve
const dragon = new LSystem('FX', {
  'X': 'X+YF+',
  'Y': '-FX-Y'
}, 12);
const dragonPoints = interpretAsLines(dragon.generate(), 90, 0.03);
const dragonGeo = new THREE.BufferGeometry().setFromPoints(dragonPoints);
const dragonLine = new THREE.LineSegments(dragonGeo, new THREE.LineBasicMaterial({ color: 0xff0066 }));
dragonLine.position.x = 5;
scene.add(dragonLine);
```

### Example 3: Animated Growing Tree

```javascript
import * as THREE from 'three';

// Animate tree growth by revealing segments over time
function createGrowingTree(segments, scene) {
  const branchGeo = buildBranchGeometry(segments, 6);
  const branchMat = new THREE.MeshStandardMaterial({
    color: 0x5C3A1E,
    roughness: 0.9
  });
  const branchMesh = new THREE.Mesh(branchGeo, branchMat);
  scene.add(branchMesh);

  // Use drawRange to control how much is visible
  branchGeo.setDrawRange(0, 0);

  const totalIndices = branchGeo.index ? branchGeo.index.count : branchGeo.attributes.position.count;
  const growDuration = 5.0; // seconds

  return {
    mesh: branchMesh,
    update(elapsedTime) {
      const progress = Math.min(elapsedTime / growDuration, 1.0);
      const eased = 1 - Math.pow(1 - progress, 3); // Ease out cubic
      const visibleCount = Math.floor(eased * totalIndices);
      branchGeo.setDrawRange(0, visibleCount);
    }
  };
}

// Usage in animation loop
const tree = createGrowingTree(segments, scene);
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  tree.update(clock.getElapsedTime());
  renderer.render(scene, camera);
}
animate();
```

## Best Practices

1. **Limit L-system iterations.** Each iteration can exponentially increase the string length. For visual trees, 4-6 iterations is usually sufficient. More iterations produce diminishing visual returns while dramatically increasing computation.
2. **Use stochastic rules** for natural variation. Even small random perturbations in angle and length make trees look significantly more organic.
3. **Reduce branch width with depth.** Real trees taper. Use the `widthReduction` factor to model this, typically 0.6-0.8 per branch level.
4. **Use InstancedMesh for leaves.** Trees can have thousands of leaves. InstancedMesh renders them in a single draw call.
5. **Merge branch geometry** into a single BufferGeometry rather than creating individual cylinder meshes per segment.
6. **Add slight random roll** at each branch point. Pure yaw/pitch without roll produces unnaturally flat branching patterns.

## Common Pitfalls

1. **Stack overflow from deep recursion.** Very long L-system strings (millions of characters) can exhaust memory. Cap the string length or iteration count.
2. **Normals pointing inward on branches.** Ensure consistent winding order when generating cylinder geometry for each segment.
3. **Branches disconnecting at joints.** When the width changes between parent and child segments, the cylinder rings must share vertices at the joint to avoid gaps.
4. **Identical trees.** Without randomness in the L-system rules or turtle angles, every tree looks identical. Seed the random generator differently for each tree, or use stochastic rules.
5. **Performance with many trees.** Each tree should be a single merged geometry, not hundreds of separate meshes. For forests, combine InstancedMesh with a few pre-generated tree variations.
6. **Wind animation breaking vertex normals.** When displacing vertices for wind in a vertex shader, you must also update normals or use a normal-aware displacement technique.

## Performance Considerations

- Pre-generate several tree variations at load time, then use InstancedMesh to place them in the scene. This is far cheaper than generating unique geometry per tree.
- For distant trees, use billboard sprites (a textured quad facing the camera) instead of full 3D geometry.
- Limit leaf count by only placing leaves on terminal branches (those with no children).
- Consider LOD levels: full 3D tree up close, simplified geometry at medium distance, billboard at far distance.
- Branch geometry can be optimized by merging consecutive segments with similar directions into single, longer cylinders.
- For wind animation, a vertex shader approach is much cheaper than updating BufferGeometry on the CPU each frame.

## References

- [L-System Wikipedia](https://en.wikipedia.org/wiki/L-system)
- [Algorithmic Beauty of Plants (PDF)](http://algorithmicbotany.org/papers/#abop)
- [L3D: 3D L-System Generator](https://github.com/abiusx/L3D)
- [Generating Trees with L-Systems](https://gpfault.net/posts/generating-trees.txt.html)
- [Procedural Generation Using L-Systems](https://gameidea.org/2024/02/21/procedural-generation-using-l-systems/)
- [L-System Trees with Three.js](https://github.com/FrancescoGradi/L-System-Trees)

## Related Topics

- [Terrain Generation](./terrain-generation.md)
- [Noise Algorithms Reference](./noise-algorithms-reference.md)
- [Procedural Cities](./procedural-cities.md)
- [Instanced Mesh](../03-geometry-and-meshes/instanced-mesh.md)
