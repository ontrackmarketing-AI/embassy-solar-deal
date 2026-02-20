# Trails and Ribbons
> Category: 16 - Particle Systems and VFX | Difficulty: Intermediate | Three.js r170+

## Overview

Trails and ribbons are visual effects that create elongated geometry following the path of a moving object. Unlike particles that are individual points, trails form continuous strips of geometry that persist for a duration before fading away. They are essential for effects like sword slashes, light streaks, motion trails, magic spells, and comet tails.

Three.js does not include a built-in trail renderer, but several approaches exist: the TrailRendererJS library creates triangle-strip geometry that follows an object's movement, the MeshLine library renders thick lines with customizable width and texture, and custom implementations can build ribbon geometry from recorded position history. Each approach has different strengths depending on the desired visual style and performance requirements.

Understanding trail rendering involves concepts from geometry construction (triangle strips), UV mapping for texture scrolling, alpha fading over trail length, and camera-facing billboard alignment for flat ribbons.

## Prerequisites

- Understanding of Three.js geometry construction and BufferGeometry
- Familiarity with triangle strip topology
- Knowledge of UV mapping and texture coordinates
- Understanding of alpha blending and transparency
- Basic shader knowledge for advanced trail effects

## Core Concepts

### Trail Geometry Construction

A trail is built from a series of "nodes" that record the position and orientation of a moving object over time. Each node generates a cross-section (typically a line segment) that is connected to adjacent nodes via triangles to form a continuous strip.

```javascript
// Conceptual trail node structure
class TrailNode {
  constructor(position, up, width) {
    this.position = position.clone();
    this.up = up.clone();
    this.age = 0;
    this.width = width;
  }

  getLeftPoint() {
    return this.position.clone().add(
      this.up.clone().multiplyScalar(this.width * 0.5)
    );
  }

  getRightPoint() {
    return this.position.clone().add(
      this.up.clone().multiplyScalar(-this.width * 0.5)
    );
  }
}
```

### TrailRendererJS Library

TrailRendererJS is a dedicated Three.js trail renderer that automatically generates triangle-strip geometry following an object's world transform.

```bash
npm install three-trail-renderer
```

Basic setup:

```javascript
import * as THREE from 'three';
import TrailRenderer from 'three-trail-renderer';

// Define trail cross-section shape
const trailHeadGeometry = [];
trailHeadGeometry.push(
  new THREE.Vector3(-1.0, 0.0, 0.0),
  new THREE.Vector3(0.0, 0.0, 0.0),
  new THREE.Vector3(1.0, 0.0, 0.0)
);

// Create trail renderer
const trail = new TrailRenderer(scene, false);
trail.setAdvanceFrequency(30); // nodes per second

// Create material
const trailMaterial = TrailRenderer.createBaseMaterial();
trailMaterial.uniforms.headColor.value.set(1.0, 0.5, 0.0, 1.0);
trailMaterial.uniforms.tailColor.value.set(0.0, 0.0, 1.0, 0.0);

// Initialize with material, trail length, and target object
const trailLength = 100;
trail.initialize(trailMaterial, trailLength, false, 0, trailHeadGeometry, targetMesh);
trail.activate();

// In animation loop
function animate() {
  trail.update();
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}
```

### MeshLine Library

MeshLine creates thick, customizable lines by building a strip of camera-facing triangles around a path. Unlike native WebGL lines (which are limited to 1px width on many platforms), MeshLine supports variable width, textures, and dashing.

```bash
npm install meshline
```

```javascript
import * as THREE from 'three';
import { MeshLineGeometry, MeshLineMaterial } from 'meshline';

// Create line geometry from points
const lineGeometry = new MeshLineGeometry();
const points = [];
for (let i = 0; i < 100; i++) {
  const t = i / 99;
  points.push(
    new THREE.Vector3(
      Math.sin(t * Math.PI * 4) * 2,
      t * 5,
      Math.cos(t * Math.PI * 4) * 2
    )
  );
}
lineGeometry.setPoints(points);

// Create material with width variation
const lineMaterial = new MeshLineMaterial({
  color: new THREE.Color(0x00aaff),
  lineWidth: 0.3,
  transparent: true,
  opacity: 0.8,
  depthWrite: false,
  // Width taper function: 1 at start, 0 at end
  dashArray: 0,     // no dashing
  dashOffset: 0,
  dashRatio: 0.5,
});

const meshLine = new THREE.Mesh(lineGeometry, lineMaterial);
scene.add(meshLine);
```

### Fading Trails

Trails that fade over their length require either per-vertex alpha or a shader that maps opacity to the trail's parametric position:

```javascript
// Using vertex colors for alpha fade
function buildFadingTrailGeometry(positions, width, maxNodes) {
  const vertexCount = positions.length * 2;
  const indexCount = (positions.length - 1) * 6;

  const posArray = new Float32Array(vertexCount * 3);
  const uvArray = new Float32Array(vertexCount * 2);
  const alphaArray = new Float32Array(vertexCount);
  const indices = new Uint16Array(indexCount);

  const forward = new THREE.Vector3();
  const right = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);

  for (let i = 0; i < positions.length; i++) {
    const t = i / (positions.length - 1);

    // Compute right vector (perpendicular to path direction)
    if (i < positions.length - 1) {
      forward.subVectors(positions[i + 1], positions[i]).normalize();
    }
    right.crossVectors(forward, up).normalize();

    const halfWidth = width * (1.0 - t * 0.7); // taper width

    // Left vertex
    posArray[(i * 2) * 3 + 0] = positions[i].x - right.x * halfWidth;
    posArray[(i * 2) * 3 + 1] = positions[i].y - right.y * halfWidth;
    posArray[(i * 2) * 3 + 2] = positions[i].z - right.z * halfWidth;

    // Right vertex
    posArray[(i * 2 + 1) * 3 + 0] = positions[i].x + right.x * halfWidth;
    posArray[(i * 2 + 1) * 3 + 1] = positions[i].y + right.y * halfWidth;
    posArray[(i * 2 + 1) * 3 + 2] = positions[i].z + right.z * halfWidth;

    // UVs
    uvArray[(i * 2) * 2 + 0] = 0;
    uvArray[(i * 2) * 2 + 1] = t;
    uvArray[(i * 2 + 1) * 2 + 0] = 1;
    uvArray[(i * 2 + 1) * 2 + 1] = t;

    // Alpha: fully opaque at head (t=0), transparent at tail (t=1)
    alphaArray[i * 2] = 1.0 - t;
    alphaArray[i * 2 + 1] = 1.0 - t;

    // Indices for two triangles per segment
    if (i < positions.length - 1) {
      const base = i * 2;
      const idx = i * 6;
      indices[idx + 0] = base;
      indices[idx + 1] = base + 1;
      indices[idx + 2] = base + 2;
      indices[idx + 3] = base + 1;
      indices[idx + 4] = base + 3;
      indices[idx + 5] = base + 2;
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(posArray, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvArray, 2));
  geometry.setAttribute('alpha', new THREE.BufferAttribute(alphaArray, 1));
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));

  return geometry;
}
```

### Trail Width Variation

Width can vary along the trail for stylized effects:

```javascript
// Width taper functions
const widthFunctions = {
  // Linear taper: thick at head, thin at tail
  linear: (t) => 1.0 - t,

  // Sword slash: thin at start, thick in middle, thin at end
  swordSlash: (t) => Math.sin(t * Math.PI),

  // Ribbon: mostly constant with slight taper at ends
  ribbon: (t) => {
    const fade = 0.1;
    if (t < fade) return t / fade;
    if (t > 1.0 - fade) return (1.0 - t) / fade;
    return 1.0;
  },

  // Whip: thick at start, rapidly thins
  whip: (t) => Math.pow(1.0 - t, 3),
};
```

### Trail Texture Mapping

Textures can be scrolled along the trail UV for animated effects:

```javascript
const trailVertexShader = `
  attribute float alpha;
  varying vec2 vUv;
  varying float vAlpha;

  void main() {
    vUv = uv;
    vAlpha = alpha;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const trailFragmentShader = `
  uniform sampler2D uTrailTexture;
  uniform float uTime;
  uniform vec3 uColor;

  varying vec2 vUv;
  varying float vAlpha;

  void main() {
    // Scroll texture along trail
    vec2 scrolledUV = vec2(vUv.x, vUv.y + uTime * 0.5);
    vec4 texColor = texture2D(uTrailTexture, scrolledUV);

    vec3 finalColor = uColor * texColor.rgb;
    float finalAlpha = texColor.a * vAlpha;

    gl_FragColor = vec4(finalColor, finalAlpha);
  }
`;

const trailMaterial = new THREE.ShaderMaterial({
  vertexShader: trailVertexShader,
  fragmentShader: trailFragmentShader,
  uniforms: {
    uTrailTexture: { value: new THREE.TextureLoader().load('/textures/trail.png') },
    uTime: { value: 0 },
    uColor: { value: new THREE.Color(0x00aaff) },
  },
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  blending: THREE.AdditiveBlending,
});
```

## Complete Code Examples

### Example 1: Custom Trail Renderer

```javascript
import * as THREE from 'three';

class SimpleTrailRenderer {
  constructor(scene, options = {}) {
    this.maxNodes = options.maxNodes || 100;
    this.width = options.width || 0.5;
    this.color = options.color || new THREE.Color(0x00aaff);
    this.fadeTime = options.fadeTime || 1.0;

    this.nodes = [];
    this.scene = scene;

    // Pre-allocate geometry buffers
    const vertexCount = this.maxNodes * 2;
    this.positions = new Float32Array(vertexCount * 3);
    this.uvs = new Float32Array(vertexCount * 2);
    this.alphas = new Float32Array(vertexCount);

    const maxIndices = (this.maxNodes - 1) * 6;
    this.indices = new Uint16Array(maxIndices);

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position',
      new THREE.BufferAttribute(this.positions, 3));
    this.geometry.setAttribute('uv',
      new THREE.BufferAttribute(this.uvs, 2));
    this.geometry.setAttribute('alpha',
      new THREE.BufferAttribute(this.alphas, 1));
    this.geometry.setIndex(
      new THREE.BufferAttribute(this.indices, 1));
    this.geometry.setDrawRange(0, 0);

    const vertexShader = `
      attribute float alpha;
      varying float vAlpha;
      varying vec2 vUv;

      void main() {
        vAlpha = alpha;
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `;

    const fragmentShader = `
      uniform vec3 uColor;
      uniform float uGlow;
      varying float vAlpha;
      varying vec2 vUv;

      void main() {
        // Soft edge along width
        float edgeFade = 1.0 - abs(vUv.x * 2.0 - 1.0);
        edgeFade = pow(edgeFade, 0.5);

        float finalAlpha = vAlpha * edgeFade;
        vec3 color = uColor * (1.0 + uGlow * finalAlpha);

        gl_FragColor = vec4(color, finalAlpha);
      }
    `;

    this.material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        uColor: { value: this.color },
        uGlow: { value: 1.5 },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });

    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);

    this._tempForward = new THREE.Vector3();
    this._tempRight = new THREE.Vector3();
    this._cameraUp = new THREE.Vector3(0, 1, 0);
  }

  addNode(position) {
    this.nodes.unshift({
      position: position.clone(),
      age: 0,
    });

    if (this.nodes.length > this.maxNodes) {
      this.nodes.pop();
    }
  }

  update(dt, camera) {
    // Age all nodes
    for (let i = this.nodes.length - 1; i >= 0; i--) {
      this.nodes[i].age += dt;
      if (this.nodes[i].age > this.fadeTime) {
        this.nodes.splice(i);
      }
    }

    if (this.nodes.length < 2) {
      this.geometry.setDrawRange(0, 0);
      return;
    }

    const cameraDir = camera.getWorldDirection(new THREE.Vector3());

    for (let i = 0; i < this.nodes.length; i++) {
      const node = this.nodes[i];
      const t = i / (this.nodes.length - 1);
      const lifeRatio = node.age / this.fadeTime;

      // Direction along trail
      if (i < this.nodes.length - 1) {
        this._tempForward.subVectors(
          this.nodes[i + 1].position, node.position
        ).normalize();
      }

      // Right vector - billboard toward camera
      this._tempRight.crossVectors(this._tempForward, cameraDir).normalize();

      const w = this.width * (1.0 - t * 0.8);

      // Left vertex
      const li = i * 2;
      this.positions[li * 3 + 0] = node.position.x - this._tempRight.x * w;
      this.positions[li * 3 + 1] = node.position.y - this._tempRight.y * w;
      this.positions[li * 3 + 2] = node.position.z - this._tempRight.z * w;

      // Right vertex
      const ri = i * 2 + 1;
      this.positions[ri * 3 + 0] = node.position.x + this._tempRight.x * w;
      this.positions[ri * 3 + 1] = node.position.y + this._tempRight.y * w;
      this.positions[ri * 3 + 2] = node.position.z + this._tempRight.z * w;

      // UVs
      this.uvs[li * 2 + 0] = 0;
      this.uvs[li * 2 + 1] = t;
      this.uvs[ri * 2 + 0] = 1;
      this.uvs[ri * 2 + 1] = t;

      // Alpha fades with age and distance from head
      this.alphas[li] = (1.0 - lifeRatio) * (1.0 - t);
      this.alphas[ri] = (1.0 - lifeRatio) * (1.0 - t);

      // Indices
      if (i < this.nodes.length - 1) {
        const base = i * 2;
        const idx = i * 6;
        this.indices[idx + 0] = base;
        this.indices[idx + 1] = base + 1;
        this.indices[idx + 2] = base + 2;
        this.indices[idx + 3] = base + 1;
        this.indices[idx + 4] = base + 3;
        this.indices[idx + 5] = base + 2;
      }
    }

    const indexCount = (this.nodes.length - 1) * 6;
    this.geometry.setDrawRange(0, indexCount);
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.uv.needsUpdate = true;
    this.geometry.attributes.alpha.needsUpdate = true;
    this.geometry.index.needsUpdate = true;
  }

  dispose() {
    this.scene.remove(this.mesh);
    this.geometry.dispose();
    this.material.dispose();
  }
}

// Usage: sword trail
const trail = new SimpleTrailRenderer(scene, {
  maxNodes: 60,
  width: 0.8,
  color: new THREE.Color(0.2, 0.6, 1.0),
  fadeTime: 0.4,
});

function animate() {
  const dt = clock.getDelta();
  // Get sword tip position from animated model
  const swordTip = new THREE.Vector3();
  swordBone.getWorldPosition(swordTip);
  trail.addNode(swordTip);
  trail.update(dt, camera);
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}
```

### Example 2: MeshLine Motion Trail

```javascript
import * as THREE from 'three';
import { MeshLineGeometry, MeshLineMaterial } from 'meshline';

class MotionTrail {
  constructor(scene, options = {}) {
    this.maxPoints = options.maxPoints || 80;
    this.lineWidth = options.lineWidth || 0.2;
    this.color = options.color || new THREE.Color(0xff4400);

    this.points = [];

    this.lineGeometry = new MeshLineGeometry();
    this.lineMaterial = new MeshLineMaterial({
      color: this.color,
      lineWidth: this.lineWidth,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      // Taper function: p is 0-1 along the line
      widthCallback: (p) => {
        // Thick at head (p=1), thin at tail (p=0)
        return Math.pow(p, 0.5);
      },
    });

    this.mesh = new THREE.Mesh(this.lineGeometry, this.lineMaterial);
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }

  addPoint(position) {
    this.points.push(position.clone());
    if (this.points.length > this.maxPoints) {
      this.points.shift();
    }
    this._rebuildGeometry();
  }

  _rebuildGeometry() {
    if (this.points.length < 2) return;
    this.lineGeometry.setPoints(this.points);
  }

  dispose() {
    this.mesh.parent.remove(this.mesh);
    this.lineGeometry.dispose();
    this.lineMaterial.dispose();
  }
}

// Usage: orbiting object trail
const trailEffect = new MotionTrail(scene, {
  maxPoints: 120,
  lineWidth: 0.15,
  color: new THREE.Color(0x00ffaa),
});

const orbitObject = new THREE.Mesh(
  new THREE.SphereGeometry(0.2),
  new THREE.MeshBasicMaterial({ color: 0x00ffaa })
);
scene.add(orbitObject);

function animate() {
  const elapsed = clock.getElapsedTime();
  const x = Math.cos(elapsed * 2) * 3;
  const y = Math.sin(elapsed * 3) * 1.5;
  const z = Math.sin(elapsed * 2) * 3;

  orbitObject.position.set(x, y, z);
  trailEffect.addPoint(orbitObject.position);

  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}
```

### Example 3: Sword Slash Arc Effect

```javascript
import * as THREE from 'three';

class SlashArcEffect {
  constructor(scene) {
    this.scene = scene;
    this.segments = 20;
    this.active = false;
    this.progress = 0;
    this.duration = 0.3; // seconds

    // Build arc geometry
    const vertexCount = (this.segments + 1) * 2;
    const positions = new Float32Array(vertexCount * 3);
    const uvs = new Float32Array(vertexCount * 2);
    const indexCount = this.segments * 6;
    const indices = new Uint16Array(indexCount);

    for (let i = 0; i <= this.segments; i++) {
      const t = i / this.segments;

      // UV layout
      uvs[i * 2 * 2 + 0] = 0;
      uvs[i * 2 * 2 + 1] = t;
      uvs[(i * 2 + 1) * 2 + 0] = 1;
      uvs[(i * 2 + 1) * 2 + 1] = t;

      if (i < this.segments) {
        const base = i * 2;
        const idx = i * 6;
        indices[idx + 0] = base;
        indices[idx + 1] = base + 1;
        indices[idx + 2] = base + 2;
        indices[idx + 3] = base + 1;
        indices[idx + 4] = base + 3;
        indices[idx + 5] = base + 2;
      }
    }

    this.geometry = new THREE.BufferGeometry();
    this.posAttr = new THREE.BufferAttribute(positions, 3);
    this.geometry.setAttribute('position', this.posAttr);
    this.geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    this.geometry.setIndex(new THREE.BufferAttribute(indices, 1));

    const vertexShader = `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `;

    const fragmentShader = `
      uniform float uProgress;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      uniform float uOpacity;
      varying vec2 vUv;

      void main() {
        // Reveal effect: only show up to current progress
        float reveal = step(vUv.y, uProgress);

        // Fade based on distance from current edge
        float edgeDist = abs(vUv.y - uProgress);
        float glow = exp(-edgeDist * 8.0);

        // Width fade (soft edges)
        float widthFade = 1.0 - pow(abs(vUv.x * 2.0 - 1.0), 2.0);

        // Color gradient along arc
        vec3 color = mix(uColorA, uColorB, vUv.y);
        color += vec3(1.0) * glow * 0.5; // bright leading edge

        float alpha = reveal * widthFade * uOpacity * (1.0 - vUv.y * 0.5);
        alpha += glow * widthFade * 0.3;

        gl_FragColor = vec4(color, alpha);
      }
    `;

    this.material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        uProgress: { value: 0 },
        uColorA: { value: new THREE.Color(0.8, 0.9, 1.0) },
        uColorB: { value: new THREE.Color(0.2, 0.5, 1.0) },
        uOpacity: { value: 1.0 },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });

    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  trigger(origin, startAngle, endAngle, innerRadius, outerRadius) {
    this.active = true;
    this.progress = 0;
    this.mesh.visible = true;

    // Build arc positions
    for (let i = 0; i <= this.segments; i++) {
      const t = i / this.segments;
      const angle = startAngle + (endAngle - startAngle) * t;

      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);

      // Inner edge
      this.posAttr.array[i * 2 * 3 + 0] = origin.x + cosA * innerRadius;
      this.posAttr.array[i * 2 * 3 + 1] = origin.y;
      this.posAttr.array[i * 2 * 3 + 2] = origin.z + sinA * innerRadius;

      // Outer edge
      this.posAttr.array[(i * 2 + 1) * 3 + 0] = origin.x + cosA * outerRadius;
      this.posAttr.array[(i * 2 + 1) * 3 + 1] = origin.y;
      this.posAttr.array[(i * 2 + 1) * 3 + 2] = origin.z + sinA * outerRadius;
    }
    this.posAttr.needsUpdate = true;
  }

  update(dt) {
    if (!this.active) return;

    this.progress += dt / this.duration;
    this.material.uniforms.uProgress.value = Math.min(this.progress, 1.0);

    // Fade out after completion
    if (this.progress > 1.0) {
      const fadeProgress = (this.progress - 1.0) / 0.3;
      this.material.uniforms.uOpacity.value = Math.max(0, 1.0 - fadeProgress);

      if (fadeProgress >= 1.0) {
        this.active = false;
        this.mesh.visible = false;
        this.material.uniforms.uOpacity.value = 1.0;
      }
    }
  }
}

// Usage
const slashEffect = new SlashArcEffect(scene);

// Trigger on attack
function onAttack() {
  slashEffect.trigger(
    new THREE.Vector3(0, 1, 0), // origin
    -Math.PI / 4,                // start angle
    Math.PI / 2,                 // end angle
    0.5,                         // inner radius
    2.0                          // outer radius
  );
}

function animate() {
  slashEffect.update(clock.getDelta());
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}
```

## Best Practices

1. **Pre-allocate geometry buffers** at initialization. Avoid creating new arrays or geometries each frame.
2. **Use `frustumCulled = false`** for trails since their bounding box calculation may not account for the full trail extent.
3. **Set `depthWrite: false`** on trail materials to prevent z-fighting with the scene geometry.
4. **Use `side: THREE.DoubleSide`** for ribbon geometry so the trail is visible from both directions.
5. **Billboard toward the camera** for flat ribbon trails by computing the right vector from the cross product of the trail direction and camera direction.
6. **Limit trail node count** and remove nodes that have fully faded to keep geometry size bounded.
7. **Use additive blending** for glowing energy trails and normal blending for opaque ribbon effects.

## Common Pitfalls

1. **Trail geometry artifacts at sharp corners** - when the object changes direction quickly, adjacent nodes can create self-intersecting geometry. Smooth the input positions or insert extra nodes at corners.
2. **Degenerate triangles** when consecutive trail nodes are at the same position (object stopped moving). Skip node creation when displacement is below a threshold.
3. **Z-fighting between trail and the object it follows** - offset the trail slightly or disable depth testing.
4. **Performance degradation from rebuilding MeshLine geometry each frame** - for frequently updated trails, a custom BufferGeometry approach with `needsUpdate` is more efficient than rebuilding from scratch.
5. **Incorrect UV mapping** causing textures to stretch unevenly along the trail. Compute UVs based on cumulative arc length rather than node index.
6. **Trail appearing inside-out** when viewed from certain angles if using single-sided rendering. Use `DoubleSide` or ensure consistent winding order.

## Performance Considerations

- Trail rendering cost scales linearly with node count. Keep trails under 200 nodes for interactive applications.
- Each trail is typically a single draw call with a single mesh, so the per-trail GPU overhead is minimal.
- The main bottleneck is CPU-side geometry updates (computing positions, normals, UVs). Use typed arrays and avoid object allocation.
- For many simultaneous trails (50+), consider merging them into a single geometry with discontinuous triangle strips.
- MeshLine rebuilds its internal geometry on each `setPoints()` call, which involves allocation. For high-frequency updates, prefer a custom implementation.
- Texture-mapped trails with additive blending have minimal fragment shader cost since they are typically thin strips covering few pixels.

## References

- [TrailRendererJS GitHub Repository](https://github.com/mkkellogg/TrailRendererJS)
- [MeshLine npm Package](https://www.npmjs.com/package/meshline)
- [Drei Trail Component (R3F)](https://drei.docs.pmnd.rs/abstractions/trail)
- [Codrops - Typography Motion Trail Effect](https://tympanus.net/codrops/2021/07/21/creating-a-typography-motion-trail-effect-with-three-js/)
- [Codrops - High-speed Light Trails](https://tympanus.net/codrops/2019/11/13/high-speed-light-trails-in-three-js/)
- [80.lv - Sword Trail Effect in Three.js](https://80.lv/articles/slow-motion-sword-trail-effect-recreated-with-three-js)

## Related Topics

- [Custom Particle Systems](./custom-particle-systems.md)
- [three.quarks Library](./three-quarks-library.md)
- [Wawa VFX](./wawa-vfx.md)
- [Weather Effects](../17-natural-phenomena/weather-effects.md)
