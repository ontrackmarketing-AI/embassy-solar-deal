# Custom Particle Systems
> Category: 16 - Particle Systems and VFX | Difficulty: Advanced | Three.js r170+

## Overview

While libraries like three.quarks provide ready-made particle systems, building custom particle systems from scratch using Three.js primitives gives you maximum control over rendering behavior, memory layout, and visual output. Custom systems are built using `THREE.Points` with `THREE.BufferGeometry` and either `THREE.PointsMaterial` or `THREE.ShaderMaterial`.

The `THREE.Points` object renders each vertex of its geometry as a screen-aligned square (a point sprite). By storing per-particle attributes in BufferGeometry buffers and updating them each frame, you create a fully controllable particle system. For advanced effects, custom vertex and fragment shaders allow GPU-side computation of particle behavior including size attenuation, billboard rotation, color gradients, and texture animation.

Understanding custom particle systems is essential for high-performance applications where every draw call counts, for effects that require non-standard rendering behavior, or when you need to integrate tightly with existing shader pipelines.

## Prerequisites

- Strong understanding of Three.js BufferGeometry and BufferAttribute
- Knowledge of vertex and fragment shader concepts (GLSL)
- Familiarity with ShaderMaterial and Uniforms
- Understanding of the WebGL rendering pipeline
- Basic grasp of object pooling patterns

## Core Concepts

### Points-Based Particles

The simplest particle system uses `THREE.Points` with `THREE.PointsMaterial`:

```javascript
import * as THREE from 'three';

const count = 5000;
const geometry = new THREE.BufferGeometry();

const positions = new Float32Array(count * 3);
for (let i = 0; i < count; i++) {
  positions[i * 3 + 0] = (Math.random() - 0.5) * 20;
  positions[i * 3 + 1] = (Math.random() - 0.5) * 20;
  positions[i * 3 + 2] = (Math.random() - 0.5) * 20;
}

geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

const material = new THREE.PointsMaterial({
  size: 0.15,
  sizeAttenuation: true,
  color: 0xff8844,
  transparent: true,
  opacity: 0.8,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
});

const particles = new THREE.Points(geometry, material);
scene.add(particles);
```

### Custom Particle Attributes

For dynamic particles, store per-particle data in additional BufferAttribute channels:

```javascript
const count = 10000;
const geometry = new THREE.BufferGeometry();

const positions = new Float32Array(count * 3);
const colors = new Float32Array(count * 3);
const sizes = new Float32Array(count);
const lifetimes = new Float32Array(count);
const velocities = new Float32Array(count * 3);

for (let i = 0; i < count; i++) {
  // Initial positions
  positions[i * 3 + 0] = 0;
  positions[i * 3 + 1] = 0;
  positions[i * 3 + 2] = 0;

  // Random colors
  colors[i * 3 + 0] = Math.random();
  colors[i * 3 + 1] = Math.random() * 0.5;
  colors[i * 3 + 2] = 0.1;

  // Random sizes
  sizes[i] = Math.random() * 2.0 + 0.5;

  // Random lifetimes
  lifetimes[i] = Math.random();

  // Random velocities
  const theta = Math.random() * Math.PI * 2;
  const phi = Math.acos(2 * Math.random() - 1);
  const speed = Math.random() * 5 + 1;
  velocities[i * 3 + 0] = Math.sin(phi) * Math.cos(theta) * speed;
  velocities[i * 3 + 1] = Math.sin(phi) * Math.sin(theta) * speed;
  velocities[i * 3 + 2] = Math.cos(phi) * speed;
}

geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
geometry.setAttribute('lifetime', new THREE.BufferAttribute(lifetimes, 1));
// Velocities stored on CPU for update logic
```

### Shader-Based Particles with Size Attenuation

For full control over particle rendering, use `THREE.ShaderMaterial`:

```javascript
const vertexShader = `
  attribute float size;
  attribute float lifetime;
  attribute vec3 customColor;

  varying vec3 vColor;
  varying float vLifetime;

  uniform float uTime;
  uniform float uPixelRatio;

  void main() {
    vColor = customColor;
    vLifetime = lifetime;

    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);

    // Size attenuation: particles shrink with distance
    float attenuation = 300.0 / (-mvPosition.z);
    gl_PointSize = size * uPixelRatio * attenuation;

    // Clamp minimum size to prevent invisible particles
    gl_PointSize = max(gl_PointSize, 1.0);

    gl_Position = projectionMatrix * mvPosition;
  }
`;

const fragmentShader = `
  varying vec3 vColor;
  varying float vLifetime;

  uniform sampler2D uTexture;

  void main() {
    // Sample circular soft particle from point coordinates
    vec2 uv = gl_PointCoord;
    float dist = length(uv - vec2(0.5));
    if (dist > 0.5) discard;

    float alpha = 1.0 - smoothstep(0.3, 0.5, dist);
    alpha *= (1.0 - vLifetime); // Fade out over lifetime

    gl_FragColor = vec4(vColor, alpha);
  }
`;

const shaderMaterial = new THREE.ShaderMaterial({
  vertexShader,
  fragmentShader,
  uniforms: {
    uTime: { value: 0 },
    uPixelRatio: { value: window.devicePixelRatio },
    uTexture: { value: new THREE.TextureLoader().load('/textures/particle.png') },
  },
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
});

const particles = new THREE.Points(geometry, shaderMaterial);
scene.add(particles);
```

### Billboard Sprites

Billboard sprites always face the camera. With `THREE.Points`, this is automatic. For mesh-based billboards, you can use `THREE.Sprite` or apply billboard rotation in a vertex shader:

```javascript
// Sprite-based billboard (simple approach)
const spriteMaterial = new THREE.SpriteMaterial({
  map: new THREE.TextureLoader().load('/textures/glow.png'),
  transparent: true,
  blending: THREE.AdditiveBlending,
});

const sprite = new THREE.Sprite(spriteMaterial);
sprite.scale.set(2, 2, 1);
scene.add(sprite);

// For instanced billboard quads with custom shader:
const billboardVertexShader = `
  attribute vec3 offset;
  attribute float particleSize;
  attribute vec4 particleColor;

  varying vec2 vUv;
  varying vec4 vColor;

  void main() {
    vUv = uv;
    vColor = particleColor;

    // Billboard: align quad to camera
    vec3 cameraRight = vec3(
      viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]
    );
    vec3 cameraUp = vec3(
      viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]
    );

    vec3 billboardPos = offset
      + cameraRight * position.x * particleSize
      + cameraUp * position.y * particleSize;

    gl_Position = projectionMatrix * viewMatrix * vec4(billboardPos, 1.0);
  }
`;
```

### Particle Pooling

Object pooling avoids garbage collection pauses by reusing particle slots:

```javascript
class ParticlePool {
  constructor(maxParticles) {
    this.max = maxParticles;
    this.alive = 0;
    this.geometry = new THREE.BufferGeometry();

    this.positions = new Float32Array(maxParticles * 3);
    this.velocities = new Float32Array(maxParticles * 3);
    this.ages = new Float32Array(maxParticles);
    this.maxAges = new Float32Array(maxParticles);
    this.sizes = new Float32Array(maxParticles);
    this.colors = new Float32Array(maxParticles * 4);

    this.geometry.setAttribute('position',
      new THREE.BufferAttribute(this.positions, 3));
    this.geometry.setAttribute('size',
      new THREE.BufferAttribute(this.sizes, 1));
    this.geometry.setAttribute('customColor',
      new THREE.BufferAttribute(this.colors, 4));

    // Mark draw range to only render alive particles
    this.geometry.setDrawRange(0, 0);
  }

  emit(position, velocity, lifetime, size, color) {
    if (this.alive >= this.max) return;

    const i = this.alive;
    this.positions[i * 3 + 0] = position.x;
    this.positions[i * 3 + 1] = position.y;
    this.positions[i * 3 + 2] = position.z;

    this.velocities[i * 3 + 0] = velocity.x;
    this.velocities[i * 3 + 1] = velocity.y;
    this.velocities[i * 3 + 2] = velocity.z;

    this.ages[i] = 0;
    this.maxAges[i] = lifetime;
    this.sizes[i] = size;

    this.colors[i * 4 + 0] = color.r;
    this.colors[i * 4 + 1] = color.g;
    this.colors[i * 4 + 2] = color.b;
    this.colors[i * 4 + 3] = color.a;

    this.alive++;
    this.geometry.setDrawRange(0, this.alive);
  }

  update(dt) {
    for (let i = 0; i < this.alive; i++) {
      this.ages[i] += dt;

      // Remove dead particles by swapping with last alive particle
      if (this.ages[i] >= this.maxAges[i]) {
        this._swap(i, this.alive - 1);
        this.alive--;
        i--; // Re-check this index
        continue;
      }

      // Update position from velocity
      this.positions[i * 3 + 0] += this.velocities[i * 3 + 0] * dt;
      this.positions[i * 3 + 1] += this.velocities[i * 3 + 1] * dt;
      this.positions[i * 3 + 2] += this.velocities[i * 3 + 2] * dt;

      // Apply gravity
      this.velocities[i * 3 + 1] -= 9.8 * dt;

      // Fade alpha based on age
      const lifeRatio = this.ages[i] / this.maxAges[i];
      this.colors[i * 4 + 3] = 1.0 - lifeRatio;
    }

    this.geometry.setDrawRange(0, this.alive);
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.size.needsUpdate = true;
    this.geometry.attributes.customColor.needsUpdate = true;
  }

  _swap(a, b) {
    // Swap all attribute arrays between indices a and b
    for (let c = 0; c < 3; c++) {
      [this.positions[a * 3 + c], this.positions[b * 3 + c]] =
        [this.positions[b * 3 + c], this.positions[a * 3 + c]];
      [this.velocities[a * 3 + c], this.velocities[b * 3 + c]] =
        [this.velocities[b * 3 + c], this.velocities[a * 3 + c]];
    }
    for (let c = 0; c < 4; c++) {
      [this.colors[a * 4 + c], this.colors[b * 4 + c]] =
        [this.colors[b * 4 + c], this.colors[a * 4 + c]];
    }
    [this.ages[a], this.ages[b]] = [this.ages[b], this.ages[a]];
    [this.maxAges[a], this.maxAges[b]] = [this.maxAges[b], this.maxAges[a]];
    [this.sizes[a], this.sizes[b]] = [this.sizes[b], this.sizes[a]];
  }
}
```

## Complete Code Examples

### Example 1: Animated Galaxy Particles

```javascript
import * as THREE from 'three';

function createGalaxy(scene) {
  const params = {
    count: 50000,
    size: 0.02,
    radius: 5,
    branches: 5,
    spin: 1.5,
    randomness: 0.3,
    insideColor: '#ff6030',
    outsideColor: '#1b3984',
  };

  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(params.count * 3);
  const colors = new Float32Array(params.count * 3);
  const scales = new Float32Array(params.count);

  const insideColor = new THREE.Color(params.insideColor);
  const outsideColor = new THREE.Color(params.outsideColor);

  for (let i = 0; i < params.count; i++) {
    const radius = Math.random() * params.radius;
    const branchAngle = (i % params.branches) / params.branches * Math.PI * 2;
    const spinAngle = radius * params.spin;

    const randomX = Math.pow(Math.random(), 3) * (Math.random() < 0.5 ? 1 : -1) * params.randomness * radius;
    const randomY = Math.pow(Math.random(), 3) * (Math.random() < 0.5 ? 1 : -1) * params.randomness * radius * 0.3;
    const randomZ = Math.pow(Math.random(), 3) * (Math.random() < 0.5 ? 1 : -1) * params.randomness * radius;

    positions[i * 3 + 0] = Math.cos(branchAngle + spinAngle) * radius + randomX;
    positions[i * 3 + 1] = randomY;
    positions[i * 3 + 2] = Math.sin(branchAngle + spinAngle) * radius + randomZ;

    const mixedColor = insideColor.clone().lerp(outsideColor, radius / params.radius);
    colors[i * 3 + 0] = mixedColor.r;
    colors[i * 3 + 1] = mixedColor.g;
    colors[i * 3 + 2] = mixedColor.b;

    scales[i] = Math.random();
  }

  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));

  const vertexShader = `
    uniform float uTime;
    uniform float uSize;
    attribute float aScale;

    varying vec3 vColor;

    void main() {
      vec4 modelPosition = modelMatrix * vec4(position, 1.0);

      // Rotate galaxy
      float angle = atan(modelPosition.x, modelPosition.z);
      float dist = length(modelPosition.xz);
      float offset = (1.0 / dist) * uTime * 0.2;
      angle += offset;
      modelPosition.x = cos(angle) * dist;
      modelPosition.z = sin(angle) * dist;

      vec4 viewPosition = viewMatrix * modelPosition;
      vec4 projectedPosition = projectionMatrix * viewPosition;
      gl_Position = projectedPosition;

      gl_PointSize = uSize * aScale;
      gl_PointSize *= (300.0 / -viewPosition.z);

      vColor = color;
    }
  `;

  const fragmentShader = `
    varying vec3 vColor;

    void main() {
      float dist = length(gl_PointCoord - vec2(0.5));
      if (dist > 0.5) discard;

      float strength = 1.0 - (dist * 2.0);
      strength = pow(strength, 2.0);

      vec3 finalColor = mix(vec3(0.0), vColor, strength);
      gl_FragColor = vec4(finalColor, strength);
    }
  `;

  const material = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: {
      uTime: { value: 0 },
      uSize: { value: 30.0 * window.devicePixelRatio },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexColors: true,
  });

  const points = new THREE.Points(geometry, material);
  scene.add(points);

  return {
    mesh: points,
    update(elapsed) {
      material.uniforms.uTime.value = elapsed;
    },
  };
}
```

### Example 2: Pooled Fountain with Shader Material

```javascript
import * as THREE from 'three';

class FountainParticleSystem {
  constructor(scene, maxParticles = 5000) {
    this.max = maxParticles;
    this.alive = 0;

    // CPU-side arrays
    this.positions = new Float32Array(maxParticles * 3);
    this.velocities = new Float32Array(maxParticles * 3);
    this.ages = new Float32Array(maxParticles);
    this.maxAges = new Float32Array(maxParticles);
    this.startSizes = new Float32Array(maxParticles);

    // GPU-side geometry
    this.geometry = new THREE.BufferGeometry();
    this.posAttr = new THREE.BufferAttribute(this.positions, 3);
    this.ageAttr = new THREE.BufferAttribute(this.ages, 1);
    this.maxAgeAttr = new THREE.BufferAttribute(this.maxAges, 1);
    this.sizeAttr = new THREE.BufferAttribute(this.startSizes, 1);

    this.geometry.setAttribute('position', this.posAttr);
    this.geometry.setAttribute('aAge', this.ageAttr);
    this.geometry.setAttribute('aMaxAge', this.maxAgeAttr);
    this.geometry.setAttribute('aSize', this.sizeAttr);
    this.geometry.setDrawRange(0, 0);

    const vertexShader = `
      attribute float aAge;
      attribute float aMaxAge;
      attribute float aSize;

      varying float vLifeRatio;

      void main() {
        vLifeRatio = clamp(aAge / aMaxAge, 0.0, 1.0);

        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPos;

        float sizeAtten = 200.0 / -mvPos.z;
        float lifeFade = 1.0 - vLifeRatio;
        gl_PointSize = aSize * sizeAtten * lifeFade;
        gl_PointSize = max(gl_PointSize, 1.0);
      }
    `;

    const fragmentShader = `
      varying float vLifeRatio;

      void main() {
        float dist = length(gl_PointCoord - 0.5);
        if (dist > 0.5) discard;

        float softEdge = 1.0 - smoothstep(0.2, 0.5, dist);

        // Color gradient: white -> blue -> dark blue
        vec3 color = mix(
          vec3(0.6, 0.8, 1.0),
          vec3(0.0, 0.2, 0.6),
          vLifeRatio
        );

        float alpha = softEdge * (1.0 - vLifeRatio * vLifeRatio);
        gl_FragColor = vec4(color, alpha);
      }
    `;

    this.material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.mesh = new THREE.Points(this.geometry, this.material);
    scene.add(this.mesh);
  }

  emit(count, origin) {
    for (let n = 0; n < count; n++) {
      if (this.alive >= this.max) break;
      const i = this.alive;

      this.positions[i * 3 + 0] = origin.x + (Math.random() - 0.5) * 0.2;
      this.positions[i * 3 + 1] = origin.y;
      this.positions[i * 3 + 2] = origin.z + (Math.random() - 0.5) * 0.2;

      const angle = Math.random() * Math.PI * 2;
      const spreadSpeed = Math.random() * 1.5;
      this.velocities[i * 3 + 0] = Math.cos(angle) * spreadSpeed;
      this.velocities[i * 3 + 1] = 5 + Math.random() * 3;
      this.velocities[i * 3 + 2] = Math.sin(angle) * spreadSpeed;

      this.ages[i] = 0;
      this.maxAges[i] = 1.5 + Math.random() * 1.5;
      this.startSizes[i] = 3 + Math.random() * 4;

      this.alive++;
    }
  }

  update(dt) {
    for (let i = 0; i < this.alive; i++) {
      this.ages[i] += dt;

      if (this.ages[i] >= this.maxAges[i]) {
        this._swap(i, this.alive - 1);
        this.alive--;
        i--;
        continue;
      }

      this.velocities[i * 3 + 1] -= 9.8 * dt;

      this.positions[i * 3 + 0] += this.velocities[i * 3 + 0] * dt;
      this.positions[i * 3 + 1] += this.velocities[i * 3 + 1] * dt;
      this.positions[i * 3 + 2] += this.velocities[i * 3 + 2] * dt;
    }

    this.geometry.setDrawRange(0, this.alive);
    this.posAttr.needsUpdate = true;
    this.ageAttr.needsUpdate = true;
    this.maxAgeAttr.needsUpdate = true;
    this.sizeAttr.needsUpdate = true;
  }

  _swap(a, b) {
    for (let c = 0; c < 3; c++) {
      [this.positions[a * 3 + c], this.positions[b * 3 + c]] =
        [this.positions[b * 3 + c], this.positions[a * 3 + c]];
      [this.velocities[a * 3 + c], this.velocities[b * 3 + c]] =
        [this.velocities[b * 3 + c], this.velocities[a * 3 + c]];
    }
    [this.ages[a], this.ages[b]] = [this.ages[b], this.ages[a]];
    [this.maxAges[a], this.maxAges[b]] = [this.maxAges[b], this.maxAges[a]];
    [this.startSizes[a], this.startSizes[b]] = [this.startSizes[b], this.startSizes[a]];
  }
}

// Usage
const fountain = new FountainParticleSystem(scene, 5000);
const origin = new THREE.Vector3(0, 0, 0);

function animate() {
  const dt = clock.getDelta();
  fountain.emit(20, origin);
  fountain.update(dt);
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}
```

### Example 3: Textured Sprite Particles with Sprite Sheet

```javascript
import * as THREE from 'three';

function createSpriteSheetParticles(scene, textureUrl, columns, rows) {
  const count = 3000;
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(count * 3);
  const frames = new Float32Array(count); // sprite sheet frame index
  const lifetimes = new Float32Array(count);
  const speeds = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    positions[i * 3 + 0] = (Math.random() - 0.5) * 10;
    positions[i * 3 + 1] = Math.random() * 10;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 10;
    frames[i] = Math.floor(Math.random() * columns * rows);
    lifetimes[i] = Math.random();
    speeds[i] = 0.5 + Math.random() * 2;
  }

  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aFrame', new THREE.BufferAttribute(frames, 1));
  geometry.setAttribute('aLifetime', new THREE.BufferAttribute(lifetimes, 1));
  geometry.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));

  const texture = new THREE.TextureLoader().load(textureUrl);

  const vertexShader = `
    attribute float aFrame;
    attribute float aLifetime;
    attribute float aSpeed;

    uniform float uTime;

    varying float vFrame;
    varying float vLifetime;

    void main() {
      // Animate lifetime
      float age = mod(uTime * aSpeed + aLifetime, 1.0);
      vLifetime = age;

      // Animate frame based on lifetime
      vFrame = aFrame;

      vec3 pos = position;
      pos.y = mod(pos.y - uTime * aSpeed, 10.0);

      vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
      gl_Position = projectionMatrix * mvPos;
      gl_PointSize = (80.0 / -mvPos.z) * (1.0 - age * 0.5);
    }
  `;

  const fragmentShader = `
    uniform sampler2D uTexture;
    uniform float uColumns;
    uniform float uRows;

    varying float vFrame;
    varying float vLifetime;

    void main() {
      // Calculate sprite sheet UV
      float frame = floor(vFrame);
      float col = mod(frame, uColumns);
      float row = floor(frame / uColumns);

      vec2 spriteUV = vec2(
        (col + gl_PointCoord.x) / uColumns,
        1.0 - (row + gl_PointCoord.y) / uRows
      );

      vec4 texColor = texture2D(uTexture, spriteUV);
      texColor.a *= (1.0 - vLifetime);

      if (texColor.a < 0.01) discard;
      gl_FragColor = texColor;
    }
  `;

  const material = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: {
      uTime: { value: 0 },
      uTexture: { value: texture },
      uColumns: { value: columns },
      uRows: { value: rows },
    },
    transparent: true,
    depthWrite: false,
  });

  const particles = new THREE.Points(geometry, material);
  scene.add(particles);

  return {
    mesh: particles,
    update(elapsed) {
      material.uniforms.uTime.value = elapsed;
    },
  };
}
```

## Best Practices

1. **Use `Float32Array` typed arrays** for all attribute data. They map directly to GPU buffers with no conversion overhead.
2. **Set `needsUpdate = true`** only on attributes that actually changed. Avoid marking static attributes as dirty every frame.
3. **Use `setDrawRange()`** to limit rendering to only alive particles rather than iterating the full buffer.
4. **Swap-and-pop dead particles** to keep alive particles contiguous at the front of the buffer, enabling efficient draw range control.
5. **Pre-allocate maximum buffer size** at initialization time. Resizing BufferAttributes at runtime is expensive and causes GPU buffer reallocation.
6. **Use `depthWrite: false`** for transparent particles to prevent visual sorting artifacts.
7. **Choose additive blending** (`THREE.AdditiveBlending`) for glowing, emissive effects and normal blending for opaque smoke or dust.
8. **Clamp `gl_PointSize`** to a minimum of 1.0 in the vertex shader to prevent particles from vanishing at distance.

## Common Pitfalls

1. **Forgetting `needsUpdate`** on BufferAttributes after CPU-side modifications - particles will appear frozen.
2. **Not using `setDrawRange`** and rendering the full buffer including dead particles, wasting GPU work and showing garbage data.
3. **Creating new Float32Array objects per frame** instead of reusing pre-allocated buffers, triggering garbage collection.
4. **Point size limit**: WebGL has a maximum point size (varies by GPU, often 64-256px). Very large particles need instanced quads instead of Points.
5. **Sorting transparency**: Points do not sort per-particle. For non-additive blending with overlapping particles, you may see incorrect ordering. Consider using instanced meshes with manual sorting for these cases.
6. **Not accounting for pixel ratio** in point size calculations, causing particles to appear different sizes on high-DPI displays.
7. **Using `THREE.PointsMaterial` with textures** without setting `alphaTest` or `alphaMap`, resulting in visible square edges around circular particles.

## Performance Considerations

- Points-based particles use a single draw call regardless of count, making them extremely efficient for large numbers of small particles.
- CPU-updated particles (modifying Float32Array + `needsUpdate`) are practical up to around 50,000-100,000 particles. Beyond that, consider GPGPU simulation.
- Each `needsUpdate = true` triggers a GPU buffer upload. Minimize the number of attributes marked dirty per frame.
- `gl_PointSize` computation in the vertex shader is essentially free compared to CPU-side size calculations.
- Texture lookups in the fragment shader have negligible cost for point sprites since the shader runs on a small screen area per particle.
- Consider using `THREE.InstancedMesh` for particles that need to be larger than the GPU's max point size or that require full 3D geometry.
- For static particle distributions (star fields, background dust), set attributes once and never update them.

## References

- [Three.js Points Documentation](https://threejs.org/docs/#api/en/objects/Points)
- [Three.js BufferGeometry Documentation](https://threejs.org/docs/#api/en/core/BufferGeometry)
- [Three.js ShaderMaterial Documentation](https://threejs.org/docs/#api/en/materials/ShaderMaterial)
- [Three.js BufferAttribute Documentation](https://threejs.org/docs/#api/en/core/BufferAttribute)
- [Codrops - Crafting a Dreamy Particle Effect with GPGPU](https://tympanus.net/codrops/2024/12/19/crafting-a-dreamy-particle-effect-with-three-js-and-gpgpu/)
- [Three.js Journey - Particles Lesson](https://threejs-journey.com/lessons/particles)

## Related Topics

- [three.quarks Library](./three-quarks-library.md)
- [Wawa VFX](./wawa-vfx.md)
- [Trails and Ribbons](./trails-and-ribbons.md)
- [Fire, Smoke and Volumetrics](../17-natural-phenomena/fire-smoke-volumetrics.md)
