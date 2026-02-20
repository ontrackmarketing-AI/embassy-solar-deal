# Vertex and Fragment Shaders
> Category: 06 - Custom Shaders and GLSL | Difficulty: Intermediate | Three.js r170+

## Overview

Vertex and fragment shaders are the two programmable stages of the WebGL rendering pipeline that Three.js exposes through `ShaderMaterial` and `RawShaderMaterial`. The vertex shader runs once per vertex and determines where geometry appears on screen by computing `gl_Position`. The fragment shader runs once per pixel (fragment) covered by the rasterized geometry and determines the color output via `gl_FragColor` (WebGL 1) or a declared output variable (WebGL 2).

Three.js provides two shader material classes: `ShaderMaterial`, which automatically injects commonly needed uniforms (like `modelViewMatrix`, `projectionMatrix`) and attributes (`position`, `normal`, `uv`), and `RawShaderMaterial`, which provides no built-in variables at all, giving you complete control. Most custom shaders use `ShaderMaterial` for convenience, while `RawShaderMaterial` is preferred when you need full control over the GLSL version header and all declarations.

Understanding the vertex-to-fragment pipeline -- how data flows from geometry buffers through vertex processing, rasterization, interpolation, and fragment coloring -- is the foundation of every custom visual effect in Three.js.

## Prerequisites

- Solid understanding of GLSL data types, vectors, and matrices
- Basic Three.js scene setup (scene, camera, renderer, geometry, material)
- Understanding of 3D coordinate spaces (object, world, view, clip, screen)
- Familiarity with linear algebra: matrix multiplication for transforms

## Core Concepts

### The Rendering Pipeline

The WebGL pipeline relevant to shader programming flows as follows:

1. **Vertex Shader**: Processes each vertex. Transforms positions from object space to clip space. Passes data to the fragment shader via varyings.
2. **Primitive Assembly**: Vertices are grouped into triangles.
3. **Rasterization**: Triangles are converted to fragments (candidate pixels). Varyings are interpolated across the triangle surface.
4. **Fragment Shader**: Each fragment receives interpolated varyings and computes a color.
5. **Depth Test / Blending**: Fragments are tested against the depth buffer and blended if transparent.

### Vertex Shader Pipeline

The vertex shader's primary responsibility is setting `gl_Position`, a `vec4` in clip space:

```glsl
void main() {
  // Standard transformation chain:
  // Object Space -> World Space -> View Space -> Clip Space
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
```

The transformation chain explained:

```glsl
// modelMatrix: object space -> world space (position, rotation, scale of mesh)
// viewMatrix: world space -> view/camera space (camera's position and orientation)
// modelViewMatrix: combined modelMatrix * viewMatrix (Three.js pre-multiplies this)
// projectionMatrix: view space -> clip space (perspective or orthographic projection)

// Full explicit chain (equivalent to the shorthand above):
vec4 worldPosition = modelMatrix * vec4(position, 1.0);
vec4 viewPosition = viewMatrix * worldPosition;
gl_Position = projectionMatrix * viewPosition;
```

The vertex shader can also set:

```glsl
gl_PointSize = 10.0; // Size of point primitives (for Points geometry)
```

### Fragment Shader Pipeline

The fragment shader outputs a color for each pixel:

```glsl
// WebGL 1 style (used by ShaderMaterial by default)
void main() {
  gl_FragColor = vec4(1.0, 0.0, 0.0, 1.0); // solid red
}

// WebGL 2 style (used with RawShaderMaterial + #version 300 es)
out vec4 fragColor;
void main() {
  fragColor = vec4(1.0, 0.0, 0.0, 1.0);
}
```

The fragment shader can also use:

```glsl
gl_FragCoord  // vec4: window-space coordinates (x, y from bottom-left, z = depth)
gl_FrontFacing // bool: true if fragment is on front face of triangle
discard;       // Skip this fragment entirely (punch holes in geometry)
```

### ShaderMaterial vs RawShaderMaterial

**ShaderMaterial** automatically prepends uniforms, attributes, and defines:

```javascript
// ShaderMaterial - Three.js injects built-in variables automatically
const material = new THREE.ShaderMaterial({
  vertexShader: /* glsl */`
    // These are already available (injected by Three.js):
    // uniform mat4 modelViewMatrix;
    // uniform mat4 projectionMatrix;
    // uniform mat4 modelMatrix;
    // uniform mat4 viewMatrix;
    // uniform mat3 normalMatrix;
    // uniform vec3 cameraPosition;
    // attribute vec3 position;
    // attribute vec3 normal;
    // attribute vec2 uv;

    varying vec2 vUv;

    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */`
    // precision highp float; is also injected
    varying vec2 vUv;

    void main() {
      gl_FragColor = vec4(vUv, 0.0, 1.0);
    }
  `,
});
```

**RawShaderMaterial** injects nothing -- you must declare everything:

```javascript
const material = new THREE.RawShaderMaterial({
  vertexShader: /* glsl */`
    precision highp float;

    uniform mat4 modelViewMatrix;
    uniform mat4 projectionMatrix;

    attribute vec3 position;
    attribute vec2 uv;

    varying vec2 vUv;

    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */`
    precision highp float;

    varying vec2 vUv;

    void main() {
      gl_FragColor = vec4(vUv, 0.0, 1.0);
    }
  `,
});
```

### Coordinate Space Transformations in the Vertex Shader

```glsl
varying vec3 vWorldPosition;
varying vec3 vViewPosition;
varying vec3 vWorldNormal;

void main() {
  // Object space position (raw geometry data)
  vec3 objectPos = position;

  // World space position
  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  vWorldPosition = worldPos.xyz;

  // View/camera space position
  vec4 viewPos = modelViewMatrix * vec4(position, 1.0);
  vViewPosition = viewPos.xyz;

  // World space normal (use normalMatrix to handle non-uniform scale)
  vWorldNormal = normalize(normalMatrix * normal);
  // Or for world-space normals specifically:
  // vWorldNormal = normalize((modelMatrix * vec4(normal, 0.0)).xyz);

  // Clip space (final output)
  gl_Position = projectionMatrix * viewPos;
}
```

### Vertex Displacement

One of the most powerful uses of custom vertex shaders is displacement:

```glsl
uniform float uTime;
uniform float uAmplitude;
varying vec3 vNormal;
varying float vDisplacement;

void main() {
  // Displace vertices along their normal
  float displacement = sin(position.x * 5.0 + uTime) *
                        sin(position.y * 5.0 + uTime) *
                        uAmplitude;

  vec3 newPosition = position + normal * displacement;
  vDisplacement = displacement;
  vNormal = normalMatrix * normal;

  gl_Position = projectionMatrix * modelViewMatrix * vec4(newPosition, 1.0);
}
```

## Complete Code Examples

### Example 1: Animated Wave Displacement

```javascript
import * as THREE from 'three';

const vertexShader = /* glsl */`
  uniform float uTime;
  uniform float uFrequency;
  uniform float uAmplitude;

  varying vec2 vUv;
  varying float vElevation;

  void main() {
    vUv = uv;

    // Create wave displacement
    float elevation = sin(position.x * uFrequency + uTime) * uAmplitude;
    elevation += sin(position.z * uFrequency * 0.8 + uTime * 1.3) * uAmplitude * 0.5;

    vec3 displaced = position;
    displaced.y += elevation;

    vElevation = elevation;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
  }
`;

const fragmentShader = /* glsl */`
  uniform vec3 uDeepColor;
  uniform vec3 uSurfaceColor;

  varying vec2 vUv;
  varying float vElevation;

  void main() {
    // Map elevation to color
    float t = (vElevation + 0.2) / 0.4; // normalize to 0..1
    t = clamp(t, 0.0, 1.0);
    vec3 color = mix(uDeepColor, uSurfaceColor, t);

    gl_FragColor = vec4(color, 1.0);
  }
`;

const geometry = new THREE.PlaneGeometry(4, 4, 128, 128);
geometry.rotateX(-Math.PI / 2);

const material = new THREE.ShaderMaterial({
  vertexShader,
  fragmentShader,
  uniforms: {
    uTime: { value: 0 },
    uFrequency: { value: 3.0 },
    uAmplitude: { value: 0.2 },
    uDeepColor: { value: new THREE.Color('#1a3c6e') },
    uSurfaceColor: { value: new THREE.Color('#4fc3f7') },
  },
  side: THREE.DoubleSide,
});

const mesh = new THREE.Mesh(geometry, material);
scene.add(mesh);

function animate(time) {
  material.uniforms.uTime.value = time * 0.001;
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);
```

### Example 2: Fresnel / Rim Lighting Effect

```javascript
import * as THREE from 'three';

const vertexShader = /* glsl */`
  varying vec3 vNormal;
  varying vec3 vViewDir;

  void main() {
    // Transform normal to view space
    vNormal = normalize(normalMatrix * normal);

    // View direction in view space (camera is at origin in view space)
    vec4 viewPos = modelViewMatrix * vec4(position, 1.0);
    vViewDir = normalize(-viewPos.xyz);

    gl_Position = projectionMatrix * viewPos;
  }
`;

const fragmentShader = /* glsl */`
  uniform vec3 uBaseColor;
  uniform vec3 uFresnelColor;
  uniform float uFresnelPower;
  uniform float uFresnelScale;

  varying vec3 vNormal;
  varying vec3 vViewDir;

  void main() {
    // Fresnel factor: stronger at glancing angles
    float fresnel = 1.0 - max(0.0, dot(vViewDir, vNormal));
    fresnel = pow(fresnel, uFresnelPower) * uFresnelScale;
    fresnel = clamp(fresnel, 0.0, 1.0);

    vec3 color = mix(uBaseColor, uFresnelColor, fresnel);

    gl_FragColor = vec4(color, 1.0);
  }
`;

const material = new THREE.ShaderMaterial({
  vertexShader,
  fragmentShader,
  uniforms: {
    uBaseColor: { value: new THREE.Color('#1a1a2e') },
    uFresnelColor: { value: new THREE.Color('#00d4ff') },
    uFresnelPower: { value: 3.0 },
    uFresnelScale: { value: 1.5 },
  },
});

const sphere = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 64), material);
scene.add(sphere);
```

### Example 3: Screen-Space Pattern with gl_FragCoord

```javascript
import * as THREE from 'three';

const vertexShader = /* glsl */`
  void main() {
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = /* glsl */`
  uniform vec2 uResolution;
  uniform float uTime;

  void main() {
    // Normalized screen coordinates (0 to 1)
    vec2 st = gl_FragCoord.xy / uResolution;

    // Center and aspect-correct
    vec2 uv = st - 0.5;
    uv.x *= uResolution.x / uResolution.y;

    // Animated concentric rings
    float dist = length(uv);
    float ring = sin(dist * 30.0 - uTime * 3.0);
    ring = smoothstep(0.0, 0.05, ring);

    // Color based on angle
    float angle = atan(uv.y, uv.x);
    vec3 color = vec3(
      sin(angle * 3.0) * 0.5 + 0.5,
      sin(angle * 5.0 + 2.0) * 0.5 + 0.5,
      sin(angle * 7.0 + 4.0) * 0.5 + 0.5
    );

    color *= ring;
    color += vec3(0.02); // slight ambient to avoid pure black

    gl_FragColor = vec4(color, 1.0);
  }
`;

const material = new THREE.ShaderMaterial({
  vertexShader,
  fragmentShader,
  uniforms: {
    uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
    uTime: { value: 0.0 },
  },
});

// Fullscreen quad
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
scene.add(quad);

// Use orthographic camera for fullscreen quad
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

window.addEventListener('resize', () => {
  material.uniforms.uResolution.value.set(window.innerWidth, window.innerHeight);
});
```

## Best Practices

1. **Use `ShaderMaterial` unless you specifically need full control** -- it saves you from declaring all the standard Three.js uniforms and attributes.
2. **Tag shader strings with `/* glsl */`** for syntax highlighting in editors that support it (VS Code with the "Comment Tagged Templates" extension).
3. **Compute expensive values in the vertex shader** and pass them via varyings. The fragment shader executes orders of magnitude more frequently.
4. **Normalize varyings in the fragment shader**, not just the vertex shader. Interpolation across a triangle can denormalize vectors like normals and view directions.
5. **Use `#define` for configuration** rather than branching on uniforms. The GLSL compiler eliminates dead code from `#ifdef` blocks.
6. **Test on multiple devices** -- mobile GPUs may not support `highp` in fragment shaders, and precision issues can cause visual artifacts.
7. **Set material properties on the JavaScript side**: `transparent`, `depthWrite`, `depthTest`, `side`, and `blending` are configured on the `ShaderMaterial`, not in the shader code.

## Common Pitfalls

1. **Forgetting `vec4` for `gl_Position`**: The w component must be 1.0 for positions. Writing `gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 0.0)` will cause the mesh to collapse to a point.
2. **Normal transform with `modelMatrix`**: Non-uniform scaling distorts normals. Always use `normalMatrix` (the inverse transpose of the upper-left 3x3 of `modelViewMatrix`) to transform normals correctly.
3. **Varying interpolation artifacts**: Varyings are linearly interpolated, which is incorrect for directions and normals in perspective projection. Always normalize interpolated direction vectors in the fragment shader.
4. **`gl_FragColor` not set on all paths**: If a conditional path skips setting `gl_FragColor`, the output is undefined. Ensure every code path writes to the output.
5. **Using `discard` breaks depth buffer optimization**: Early-Z testing is disabled when the shader can `discard` fragments. The GPU must run the full fragment shader before it knows whether to keep the fragment.
6. **Clip space vs NDC confusion**: `gl_Position` is in clip space (pre-division). The GPU performs perspective division (dividing by `w`) to get NDC. Do not manually divide by `w` in your vertex shader.

## Performance Considerations

- **Vertex count matters**: Complex vertex shaders on high-poly geometry can become bottlenecks. Consider using displacement maps read via `texture2D` in the vertex shader instead of computing displacement procedurally.
- **Fragment shader is usually the bottleneck**: At 1080p, there are ~2 million fragments per fullscreen pass. Minimize texture lookups and complex math in the fragment shader.
- **Use `lowp` or `mediump` for colors and UVs** on mobile when precision is not critical. This can double throughput on some mobile GPUs.
- **Fullscreen quad shaders** (post-processing, ray marching) always process every pixel. Keep their fragment shaders lean.
- **Avoid dynamic loops** in fragment shaders. If the loop count depends on a uniform, the compiler cannot unroll it, leading to slower execution on some hardware.
- **`gl_FragCoord` is free** -- it is a built-in that requires no additional computation.

## References

- [Three.js ShaderMaterial Docs](https://threejs.org/docs/#api/en/materials/ShaderMaterial)
- [Three.js RawShaderMaterial Docs](https://threejs.org/docs/#api/en/materials/RawShaderMaterial)
- [Three.js Shaders Lesson (Three.js Journey)](https://threejs-journey.com/lessons/shaders)
- [Writing GLSL with Three.js (Medium)](https://medium.com/@pailhead011/writing-glsl-with-three-js-part-1-1acb1de77e5c)
- [Three.js Custom Shader Material Tutorial (cjgammon)](https://blog.cjgammon.com/threejs-custom-shader-material/)
- [An Introduction to Shaders (Aerotwist)](https://aerotwist.com/tutorials/an-introduction-to-shaders-part-1/)
- [Shaders in Three.js (Mark Horgan)](https://markhorgan.com/blog/shaders-in-threejs/)

## Related Topics

- [GLSL Language Reference](./glsl-language-reference.md)
- [Uniforms, Varyings, and Attributes](./uniforms-varyings-attributes.md)
- [Noise Functions and SDF](./noise-functions-and-sdf.md)
- [Ray Marching](./ray-marching.md)
- [TSL Shaders](../23-webgpu-and-future/tsl-shaders.md)
