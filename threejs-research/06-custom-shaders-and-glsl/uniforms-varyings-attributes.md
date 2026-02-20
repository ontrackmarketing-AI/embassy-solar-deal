# Uniforms, Varyings, and Attributes
> Category: 06 - Custom Shaders and GLSL | Difficulty: Intermediate | Three.js r170+

## Overview

Uniforms, varyings, and attributes are the three mechanisms for passing data into and through GLSL shaders in Three.js. Understanding how they work -- what data they carry, when they update, and how they flow through the pipeline -- is essential for writing any custom shader beyond trivial examples.

**Attributes** are per-vertex data stored in GPU buffers (positions, normals, UVs, custom per-vertex values). They are only accessible in the vertex shader. **Uniforms** are values that remain constant across all vertices and fragments within a single draw call -- think of them as global parameters (time, colors, textures, matrices). **Varyings** are the bridge between vertex and fragment shaders: they are written in the vertex shader and automatically interpolated across the triangle surface before reaching the fragment shader.

Three.js manages many built-in uniforms and attributes automatically through `ShaderMaterial`, but you can add your own custom uniforms, define custom attributes on `BufferGeometry`, and create varyings to pipe any data from vertex to fragment processing.

## Prerequisites

- Understanding of the vertex and fragment shader pipeline
- Basic GLSL syntax knowledge (types, vectors, matrices)
- Familiarity with Three.js `BufferGeometry` and `BufferAttribute`
- Knowledge of Three.js material system

## Core Concepts

### Three.js Built-in Uniforms

When using `ShaderMaterial`, Three.js automatically provides these uniforms:

```glsl
// Transform matrices
uniform mat4 modelMatrix;       // object space -> world space
uniform mat4 viewMatrix;        // world space -> camera/view space
uniform mat4 modelViewMatrix;   // object space -> view space (modelMatrix * viewMatrix)
uniform mat4 projectionMatrix;  // view space -> clip space
uniform mat3 normalMatrix;      // inverse-transpose of upper-left 3x3 of modelViewMatrix

// Camera
uniform vec3 cameraPosition;   // camera world position

// When using fog:
uniform vec3 fogColor;
uniform float fogNear;         // linear fog
uniform float fogFar;          // linear fog
uniform float fogDensity;      // exponential fog
```

### Three.js Built-in Attributes

`ShaderMaterial` also provides standard geometry attributes:

```glsl
attribute vec3 position;   // vertex position
attribute vec3 normal;     // vertex normal
attribute vec2 uv;         // primary UV coordinates
attribute vec2 uv2;        // secondary UV coordinates (if present)
attribute vec3 color;      // vertex colors (if present)
attribute vec3 tangent;    // tangent vectors (if computed)
```

### Custom Uniforms

Uniforms are defined in JavaScript and passed to the shader material:

```javascript
const material = new THREE.ShaderMaterial({
  uniforms: {
    // Scalar types
    uTime: { value: 0.0 },
    uOpacity: { value: 1.0 },
    uCount: { value: 10 },
    uEnabled: { value: true },

    // Vector types
    uColor: { value: new THREE.Color('#ff6600') },  // passed as vec3
    uMouse: { value: new THREE.Vector2(0, 0) },     // vec2
    uLightPos: { value: new THREE.Vector3(5, 10, 5) }, // vec3
    uClipPlane: { value: new THREE.Vector4(0, 1, 0, 0) }, // vec4

    // Matrix types
    uCustomMatrix: { value: new THREE.Matrix3() },  // mat3
    uTransform: { value: new THREE.Matrix4() },     // mat4

    // Textures
    uDiffuseMap: { value: textureLoader.load('diffuse.jpg') }, // sampler2D
    uNormalMap: { value: null },  // can be set later
    uEnvMap: { value: cubeTexture }, // samplerCube
  },
  vertexShader: '...',
  fragmentShader: '...',
});
```

### Updating Uniforms at Runtime

Uniforms are updated by modifying the `.value` property:

```javascript
function animate(time) {
  // Update scalar
  material.uniforms.uTime.value = time * 0.001;

  // Update vector (modify in place for performance)
  material.uniforms.uMouse.value.set(mouseX, mouseY);

  // Update color
  material.uniforms.uColor.value.setHSL(time * 0.0001, 1.0, 0.5);

  // Replace texture
  material.uniforms.uDiffuseMap.value = newTexture;

  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}
```

**Important**: For vectors and colors, prefer modifying in place (`.set()`, `.setX()`) rather than creating new objects each frame to avoid garbage collection overhead.

### Uniform Types Reference

| JavaScript Type | GLSL Type | Notes |
|---|---|---|
| `Number` | `float` or `int` | |
| `Boolean` | `bool` | |
| `THREE.Vector2` | `vec2` | |
| `THREE.Vector3` | `vec3` | |
| `THREE.Vector4` | `vec4` | |
| `THREE.Color` | `vec3` | RGB components as 0-1 floats |
| `THREE.Matrix3` | `mat3` | |
| `THREE.Matrix4` | `mat4` | |
| `THREE.Texture` | `sampler2D` | |
| `THREE.CubeTexture` | `samplerCube` | |
| `THREE.Data3DTexture` | `sampler3D` | WebGL 2 only |
| `Float32Array` | `float[]` | Uniform arrays |
| `Array<THREE.Vector3>` | `vec3[]` | Struct arrays need special handling |

### Uniform Arrays

```javascript
const material = new THREE.ShaderMaterial({
  uniforms: {
    // Float array
    uWeights: { value: [0.1, 0.3, 0.5, 0.7, 0.9] },

    // Vector array (array of Vector3)
    uLightPositions: {
      value: [
        new THREE.Vector3(5, 10, 5),
        new THREE.Vector3(-5, 8, -3),
        new THREE.Vector3(0, 15, 0),
      ],
    },

    // Color array
    uPalette: {
      value: [
        new THREE.Color('#ff0000'),
        new THREE.Color('#00ff00'),
        new THREE.Color('#0000ff'),
      ],
    },
  },
  fragmentShader: /* glsl */`
    uniform float uWeights[5];
    uniform vec3 uLightPositions[3];
    uniform vec3 uPalette[3];

    void main() {
      vec3 color = uPalette[0] * uWeights[0];
      gl_FragColor = vec4(color, 1.0);
    }
  `,
  vertexShader: /* glsl */`
    void main() {
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
});
```

### Custom Attributes via BufferGeometry

Attributes are per-vertex data stored in typed arrays:

```javascript
const geometry = new THREE.BufferGeometry();
const count = 1000;

// Standard attributes
const positions = new Float32Array(count * 3);
const uvs = new Float32Array(count * 2);

// Custom attributes
const aRandomness = new Float32Array(count);
const aColor = new Float32Array(count * 3);
const aSize = new Float32Array(count);

for (let i = 0; i < count; i++) {
  // Fill position
  positions[i * 3 + 0] = (Math.random() - 0.5) * 10;
  positions[i * 3 + 1] = (Math.random() - 0.5) * 10;
  positions[i * 3 + 2] = (Math.random() - 0.5) * 10;

  // Custom per-vertex random value
  aRandomness[i] = Math.random();

  // Custom per-vertex color
  aColor[i * 3 + 0] = Math.random();
  aColor[i * 3 + 1] = Math.random();
  aColor[i * 3 + 2] = Math.random();

  // Custom per-vertex size
  aSize[i] = Math.random() * 10.0 + 1.0;
}

geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
geometry.setAttribute('aRandomness', new THREE.BufferAttribute(aRandomness, 1));
geometry.setAttribute('aColor', new THREE.BufferAttribute(aColor, 3));
geometry.setAttribute('aSize', new THREE.BufferAttribute(aSize, 1));
```

Then in the vertex shader:

```glsl
attribute float aRandomness;
attribute vec3 aColor;
attribute float aSize;

varying vec3 vColor;
varying float vRandomness;

void main() {
  vColor = aColor;
  vRandomness = aRandomness;
  gl_PointSize = aSize;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
```

### Updating Attributes at Runtime

```javascript
// Modify the typed array directly
const posAttr = geometry.getAttribute('position');
for (let i = 0; i < count; i++) {
  posAttr.array[i * 3 + 1] = Math.sin(time + i * 0.1) * 2.0;
}
// Flag the attribute for GPU upload
posAttr.needsUpdate = true;

// For partial updates (more efficient), use updateRange:
posAttr.updateRange.offset = 0;       // start index
posAttr.updateRange.count = 100 * 3;  // number of components to update
posAttr.needsUpdate = true;
```

### Varyings: Vertex to Fragment Data Flow

Varyings are declared in both shaders and interpolated by the rasterizer:

```glsl
// Vertex shader
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vWorldPosition;
varying float vFogDepth;

void main() {
  vUv = uv;
  vNormal = normalize(normalMatrix * normal);

  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  vWorldPosition = worldPos.xyz;

  vec4 viewPos = modelViewMatrix * vec4(position, 1.0);
  vFogDepth = -viewPos.z; // depth for fog calculation

  gl_Position = projectionMatrix * viewPos;
}

// Fragment shader
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vWorldPosition;
varying float vFogDepth;

void main() {
  // vNormal has been interpolated across the triangle
  // Re-normalize because interpolation can denormalize it
  vec3 normal = normalize(vNormal);

  // vUv is smoothly interpolated for texture sampling
  vec4 texColor = texture2D(uDiffuseMap, vUv);

  gl_FragColor = texColor;
}
```

### Flat Varyings (WebGL 2)

In WebGL 2 (`RawShaderMaterial` with `#version 300 es`), you can use `flat` interpolation to prevent interpolation:

```glsl
// Vertex shader (WebGL 2)
flat out int vInstanceId;  // no interpolation -- takes value from provoking vertex
out vec2 vUv;               // normal smooth interpolation

// Fragment shader (WebGL 2)
flat in int vInstanceId;
in vec2 vUv;
```

## Complete Code Examples

### Example 1: Custom Attributes for Particle System

```javascript
import * as THREE from 'three';

// Create particle geometry with custom attributes
function createParticles(count) {
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const phases = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    const theta = Math.random() * Math.PI * 2;
    const r = Math.random() * 5;
    positions[i * 3] = Math.cos(theta) * r;
    positions[i * 3 + 1] = (Math.random() - 0.5) * 2;
    positions[i * 3 + 2] = Math.sin(theta) * r;

    const hue = r / 5;
    const color = new THREE.Color().setHSL(hue, 0.8, 0.6);
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;

    sizes[i] = Math.random() * 20 + 5;
    phases[i] = Math.random() * Math.PI * 2;
  }

  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

  return geometry;
}

const vertexShader = /* glsl */`
  uniform float uTime;
  uniform float uPixelRatio;

  attribute vec3 aColor;
  attribute float aSize;
  attribute float aPhase;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vColor = aColor;

    // Animate size with phase offset
    float pulse = sin(uTime * 2.0 + aPhase) * 0.5 + 0.5;
    vAlpha = 0.3 + pulse * 0.7;

    vec4 viewPos = modelViewMatrix * vec4(position, 1.0);

    // Scale point size by distance (perspective attenuation)
    gl_PointSize = aSize * uPixelRatio * (200.0 / -viewPos.z) * (0.5 + pulse * 0.5);
    gl_Position = projectionMatrix * viewPos;
  }
`;

const fragmentShader = /* glsl */`
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    // Circular point shape
    vec2 center = gl_PointCoord - 0.5;
    float dist = length(center);
    if (dist > 0.5) discard;

    // Soft edge
    float alpha = 1.0 - smoothstep(0.3, 0.5, dist);
    alpha *= vAlpha;

    gl_FragColor = vec4(vColor, alpha);
  }
`;

const material = new THREE.ShaderMaterial({
  vertexShader,
  fragmentShader,
  uniforms: {
    uTime: { value: 0 },
    uPixelRatio: { value: renderer.getPixelRatio() },
  },
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
});

const particles = new THREE.Points(createParticles(5000), material);
scene.add(particles);
```

### Example 2: Multi-Uniform Material Controller

```javascript
import * as THREE from 'three';

const vertexShader = /* glsl */`
  uniform float uBend;
  uniform float uTwist;

  varying vec2 vUv;
  varying vec3 vNormal;

  void main() {
    vUv = uv;

    vec3 pos = position;

    // Twist deformation around Y axis
    float twistAngle = pos.y * uTwist;
    float cosT = cos(twistAngle);
    float sinT = sin(twistAngle);
    pos.xz = mat2(cosT, sinT, -sinT, cosT) * pos.xz;

    // Bend deformation
    float bendAngle = pos.y * uBend;
    float radius = 1.0 / max(abs(uBend), 0.001);
    pos.z += radius * (1.0 - cos(bendAngle));
    pos.y = radius * sin(bendAngle);

    // Transform normal (approximate)
    vec3 n = normal;
    n.xz = mat2(cosT, sinT, -sinT, cosT) * n.xz;
    vNormal = normalize(normalMatrix * n);

    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const fragmentShader = /* glsl */`
  uniform vec3 uColor;
  uniform float uMetalness;
  uniform float uRoughness;
  uniform sampler2D uMatcap;

  varying vec2 vUv;
  varying vec3 vNormal;

  void main() {
    // Matcap lookup using view-space normal
    vec2 matcapUv = vNormal.xy * 0.5 + 0.5;
    vec3 matcapColor = texture2D(uMatcap, matcapUv).rgb;

    // Blend with base color
    vec3 color = mix(uColor, matcapColor, uMetalness);

    // Simple roughness simulation
    color = mix(color, vec3(dot(color, vec3(0.299, 0.587, 0.114))), uRoughness * 0.5);

    gl_FragColor = vec4(color, 1.0);
  }
`;

const material = new THREE.ShaderMaterial({
  vertexShader,
  fragmentShader,
  uniforms: {
    uBend: { value: 0.0 },
    uTwist: { value: 0.0 },
    uColor: { value: new THREE.Color('#4488cc') },
    uMetalness: { value: 0.5 },
    uRoughness: { value: 0.3 },
    uMatcap: { value: new THREE.TextureLoader().load('matcap.png') },
  },
});

const mesh = new THREE.Mesh(
  new THREE.BoxGeometry(1, 3, 1, 1, 64, 1),
  material,
);
scene.add(mesh);

// Animate deformations
function animate(time) {
  const t = time * 0.001;
  material.uniforms.uBend.value = Math.sin(t) * 0.5;
  material.uniforms.uTwist.value = Math.sin(t * 0.7) * 2.0;
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);
```

### Example 3: Dynamic Attribute Updates (Morphing Geometry)

```javascript
import * as THREE from 'three';

const count = 100;
const segments = count - 1;
const geometry = new THREE.BufferGeometry();

const positions = new Float32Array(count * 3);
const aTargets = new Float32Array(count * 3);
const aProgress = new Float32Array(count);

// Initial line: straight
for (let i = 0; i < count; i++) {
  const t = i / segments;
  positions[i * 3] = t * 10 - 5;
  positions[i * 3 + 1] = 0;
  positions[i * 3 + 2] = 0;

  // Target: sine wave
  aTargets[i * 3] = t * 10 - 5;
  aTargets[i * 3 + 1] = Math.sin(t * Math.PI * 4) * 2;
  aTargets[i * 3 + 2] = Math.cos(t * Math.PI * 4) * 2;

  aProgress[i] = 0;
}

geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
geometry.setAttribute('aTarget', new THREE.BufferAttribute(aTargets, 3));
geometry.setAttribute('aProgress', new THREE.BufferAttribute(aProgress, 1));

const vertexShader = /* glsl */`
  attribute vec3 aTarget;
  attribute float aProgress;

  varying float vProgress;

  void main() {
    vProgress = aProgress;
    vec3 pos = mix(position, aTarget, aProgress);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const fragmentShader = /* glsl */`
  varying float vProgress;

  void main() {
    vec3 startColor = vec3(0.2, 0.4, 1.0);
    vec3 endColor = vec3(1.0, 0.3, 0.1);
    vec3 color = mix(startColor, endColor, vProgress);
    gl_FragColor = vec4(color, 1.0);
  }
`;

const material = new THREE.ShaderMaterial({
  vertexShader,
  fragmentShader,
});

const line = new THREE.Line(geometry, material);
scene.add(line);

// Animate progress attribute
function animate(time) {
  const t = time * 0.001;
  const progressAttr = geometry.getAttribute('aProgress');

  for (let i = 0; i < count; i++) {
    const delay = i / count;
    const p = Math.max(0, Math.min(1, (Math.sin(t - delay * 3) + 1) * 0.5));
    progressAttr.array[i] = p;
  }
  progressAttr.needsUpdate = true;

  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);
```

## Best Practices

1. **Update uniforms in place**: Use `.set()` on `Vector2`/`Vector3`/`Color` rather than assigning new objects. This avoids GC pressure during animation loops.
2. **Batch related uniforms into vectors**: Instead of `uFogNear` and `uFogFar` as separate floats, pack them into `uFogParams` as a `vec2`.
3. **Use `needsUpdate` sparingly for attributes**: Only set `needsUpdate = true` when the data has actually changed. GPU uploads are expensive.
4. **Prefer uniforms over attributes for data shared across vertices**: Attributes consume GPU memory per vertex. If a value is the same for all vertices, use a uniform.
5. **Name custom attributes with a prefix**: Use `a` prefix (e.g., `aRandomness`, `aColor`) to distinguish custom attributes from Three.js built-ins in your code.
6. **Re-normalize varyings in the fragment shader**: Linear interpolation across a triangle can change vector magnitude. Always `normalize()` interpolated normals and directions.
7. **Use `THREE.UniformsLib` and `THREE.UniformsUtils`** when you need to merge your custom uniforms with Three.js built-in uniform sets (like fog or lighting uniforms).

## Common Pitfalls

1. **Attribute size mismatch**: If you create a `BufferAttribute` with `itemSize: 3` but declare it as `attribute vec2` in the shader, you will get undefined behavior or WebGL errors.
2. **Forgetting `needsUpdate`**: Modifying a `BufferAttribute`'s array without setting `needsUpdate = true` will not upload the changes to the GPU.
3. **Uniform not declared in shader**: Defining a uniform in JavaScript but not declaring it in GLSL is silently ignored. However, declaring it in GLSL but not providing it in JavaScript will cause a WebGL warning and the value will be zero/null.
4. **Texture uniforms set to `null`**: If a `sampler2D` uniform is `null`, calling `texture2D()` on it causes a WebGL error. Either provide a placeholder texture or guard with `#ifdef`.
5. **Overwriting built-in attribute names**: Using `setAttribute('color', ...)` on geometry conflicts with the built-in `color` attribute. Three.js expects `color` to be a `vec3` with `itemSize: 3`.
6. **Varying precision mismatch**: If vertex and fragment shaders declare the same varying with different precision qualifiers, linking will fail on some drivers.

## Performance Considerations

- **Uniforms have a per-draw-call cost**: Each uniform set/change involves a WebGL API call. Batch uniforms into vectors or matrices where possible (e.g., pack 4 floats into a `vec4`).
- **Attributes consume VRAM per vertex**: A custom `float` attribute on a 1M vertex mesh uses 4MB of GPU memory. Use the minimum `itemSize` needed.
- **Texture uniforms are expensive to bind**: Switching textures between draw calls is one of the costliest state changes. Use texture atlases or arrays where possible.
- **`needsUpdate` triggers a full buffer upload**: For attributes that partially change, use `updateRange` to upload only the modified region.
- **Instanced attributes** (`InstancedBufferAttribute`) amortize vertex data across instances, making them far more memory-efficient than duplicating geometry.
- **Uniform Buffer Objects** (UBOs, WebGL 2) allow sharing uniforms across materials without re-binding, but Three.js does not yet expose a high-level API for them.

## References

- [Three.js ShaderMaterial Docs](https://threejs.org/docs/#api/en/materials/ShaderMaterial)
- [Three.js BufferGeometry Docs](https://threejs.org/docs/#api/en/core/BufferGeometry)
- [Three.js BufferAttribute Docs](https://threejs.org/docs/#api/en/core/BufferAttribute)
- [Custom Shaders with Three.JS: Uniforms, Textures, and Lighting](https://csantosbh.wordpress.com/2014/01/09/custom-shaders-with-three-js-uniforms-textures-and-lighting/)
- [Shaders in Three.js (Mark Horgan)](https://markhorgan.com/blog/shaders-in-threejs/)
- [Three.js Custom Materials with ShaderMaterial (cjgammon)](https://blog.cjgammon.com/threejs-custom-shader-material/)

## Related Topics

- [GLSL Language Reference](./glsl-language-reference.md)
- [Vertex and Fragment Shaders](./vertex-and-fragment-shaders.md)
- [Noise Functions and SDF](./noise-functions-and-sdf.md)
- [FBO Ping-Pong Technique](../15-gpgpu-and-compute/fbo-ping-pong-technique.md)
- [GPU Particle Systems](../15-gpgpu-and-compute/gpu-particle-systems.md)
