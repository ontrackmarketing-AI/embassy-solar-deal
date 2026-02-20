# Noise Functions and Signed Distance Functions
> Category: 06 - Custom Shaders and GLSL | Difficulty: Advanced | Three.js r170+

## Overview

Noise functions and Signed Distance Functions (SDFs) are the two most important building blocks of procedural content in shader programming. Noise functions generate pseudo-random patterns with controllable smoothness, scale, and character -- essential for organic surfaces, terrain, clouds, fire, water, and countless natural phenomena. SDFs represent shapes as mathematical functions that return the signed distance from any point to the nearest surface, enabling implicit modeling, smooth blending, and ray marching without traditional polygon meshes.

Together, noise and SDFs form the foundation of procedural shading. Noise adds organic detail and variation to surfaces, while SDFs enable the creation of complex geometry entirely in the fragment shader. Advanced techniques like domain warping (distorting space with noise), Fractal Brownian Motion (layering noise at multiple frequencies), and CSG (Constructive Solid Geometry with SDFs) allow for sophisticated effects that would be impossible or impractical with traditional texture-based approaches.

Understanding these techniques unlocks a vast creative space for Three.js developers, from subtle material effects to fully procedural worlds rendered in real-time.

## Prerequisites

- Strong GLSL fundamentals (functions, math, vectors)
- Understanding of fragment shaders and UV coordinates
- Basic calculus concepts (gradients, derivatives) are helpful
- Familiarity with Three.js `ShaderMaterial`

## Core Concepts

### Noise Fundamentals

All procedural noise functions share key properties:
- **Continuity**: Small changes in input produce small changes in output (smooth, not random)
- **Repeatability**: Same input always gives same output (deterministic)
- **Controllable frequency**: The "scale" of features can be adjusted
- **Statistical uniformity**: No visible patterns or directional bias

### Hash Functions (Pseudo-Random Base)

Before noise, you need a hash -- a deterministic function that appears random:

```glsl
// Simple 1D hash
float hash(float n) {
  return fract(sin(n) * 43758.5453123);
}

// 2D hash
float hash(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}

// 2D -> 2D hash (for Worley noise)
vec2 hash2(vec2 p) {
  p = vec2(dot(p, vec2(127.1, 311.7)),
           dot(p, vec2(269.5, 183.3)));
  return fract(sin(p) * 43758.5453);
}
```

### Value Noise

The simplest noise: random values at grid points, interpolated between them:

```glsl
float valueNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);

  // Smooth interpolation curve (hermite)
  vec2 u = f * f * (3.0 - 2.0 * f);

  // Random values at corners
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));

  // Bilinear interpolation with smooth curve
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
```

### Perlin Noise (Gradient Noise)

Perlin noise uses random gradients at grid points instead of random values, producing smoother results with less visible grid alignment:

```glsl
// 2D Perlin-style gradient noise
vec2 grad(vec2 p) {
  float angle = hash(p) * 6.28318530718;
  return vec2(cos(angle), sin(angle));
}

float perlinNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);

  // Quintic interpolation (smoother than hermite)
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);

  // Gradient dot products at four corners
  float a = dot(grad(i + vec2(0.0, 0.0)), f - vec2(0.0, 0.0));
  float b = dot(grad(i + vec2(1.0, 0.0)), f - vec2(1.0, 0.0));
  float c = dot(grad(i + vec2(0.0, 1.0)), f - vec2(0.0, 1.0));
  float d = dot(grad(i + vec2(1.0, 1.0)), f - vec2(1.0, 1.0));

  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
```

### Simplex Noise

Simplex noise uses a simplex grid (triangles in 2D, tetrahedra in 3D) instead of a square grid. It has lower computational cost, fewer directional artifacts, and scales better to higher dimensions. The canonical GLSL implementation by Stefan Gustavson:

```glsl
// Permutation polynomial hash
vec3 permute(vec3 x) { return mod(((x * 34.0) + 1.0) * x, 289.0); }

float snoise(vec2 v) {
  const vec4 C = vec4(0.211324865405187,  // (3.0-sqrt(3.0))/6.0
                      0.366025403784439,  // 0.5*(sqrt(3.0)-1.0)
                     -0.577350269189626,  // -1.0 + 2.0 * C.x
                      0.024390243902439); // 1.0 / 41.0

  // First corner
  vec2 i = floor(v + dot(v, C.yy));
  vec2 x0 = v - i + dot(i, C.xx);

  // Other corners
  vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz;
  x12.xy -= i1;

  // Permutations
  i = mod(i, 289.0);
  vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));

  vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
  m = m * m;
  m = m * m;

  // Gradients
  vec3 x = 2.0 * fract(p * C.www) - 1.0;
  vec3 h = abs(x) - 0.5;
  vec3 ox = floor(x + 0.5);
  vec3 a0 = x - ox;

  m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);

  // Compute final noise value at P
  vec3 g;
  g.x = a0.x * x0.x + h.x * x0.y;
  g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130.0 * dot(m, g);
}
```

### Worley / Cellular Noise

Worley noise computes the distance to the nearest feature point in a grid, creating cell-like patterns:

```glsl
float worleyNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);

  float minDist = 1.0;

  // Check 3x3 neighborhood
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 neighbor = vec2(float(x), float(y));
      vec2 point = hash2(i + neighbor); // random point in cell
      vec2 diff = neighbor + point - f;
      float dist = length(diff);
      minDist = min(minDist, dist);
    }
  }
  return minDist;
}

// F2-F1 variant (edges between cells, like Voronoi cracks)
vec2 worleyF1F2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  float f1 = 1.0, f2 = 1.0;

  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 neighbor = vec2(float(x), float(y));
      vec2 point = hash2(i + neighbor);
      float dist = length(neighbor + point - f);
      if (dist < f1) { f2 = f1; f1 = dist; }
      else if (dist < f2) { f2 = dist; }
    }
  }
  return vec2(f1, f2);
}
```

### Fractal Brownian Motion (FBM)

FBM layers multiple octaves of noise at increasing frequencies and decreasing amplitudes:

```glsl
float fbm(vec2 p) {
  float value = 0.0;
  float amplitude = 0.5;
  float frequency = 1.0;
  float lacunarity = 2.0;  // frequency multiplier per octave
  float gain = 0.5;        // amplitude multiplier per octave

  for (int i = 0; i < 6; i++) {
    value += amplitude * snoise(p * frequency);
    frequency *= lacunarity;
    amplitude *= gain;
  }
  return value;
}

// Ridged FBM (creates ridge-like features, great for mountains)
float ridgedFbm(vec2 p) {
  float value = 0.0;
  float amplitude = 0.5;
  float frequency = 1.0;
  float prev = 1.0;

  for (int i = 0; i < 6; i++) {
    float n = abs(snoise(p * frequency));
    n = 1.0 - n;       // invert to create ridges
    n = n * n;          // sharpen
    n *= prev;          // scale by previous octave for erosion effect
    prev = n;
    value += n * amplitude;
    frequency *= 2.0;
    amplitude *= 0.5;
  }
  return value;
}
```

### Domain Warping

Domain warping feeds noise into itself, distorting the coordinate space for organic, swirling patterns:

```glsl
// Simple domain warp
float warpedNoise(vec2 p) {
  vec2 q = vec2(
    fbm(p + vec2(0.0, 0.0)),
    fbm(p + vec2(5.2, 1.3))
  );
  return fbm(p + 4.0 * q);
}

// Double domain warp (Inigo Quilez technique)
float doubleWarp(vec2 p, float time) {
  vec2 q = vec2(
    fbm(p + vec2(0.0, 0.0)),
    fbm(p + vec2(5.2, 1.3))
  );

  vec2 r = vec2(
    fbm(p + 4.0 * q + vec2(1.7, 9.2) + 0.15 * time),
    fbm(p + 4.0 * q + vec2(8.3, 2.8) + 0.126 * time)
  );

  return fbm(p + 4.0 * r);
}
```

### Curl Noise

Curl noise produces divergence-free (incompressible) vector fields, ideal for fluid-like particle motion:

```glsl
vec2 curlNoise(vec2 p) {
  float eps = 0.001;

  // Numerical partial derivatives
  float dndx = (snoise(p + vec2(eps, 0.0)) - snoise(p - vec2(eps, 0.0))) / (2.0 * eps);
  float dndy = (snoise(p + vec2(0.0, eps)) - snoise(p - vec2(0.0, eps))) / (2.0 * eps);

  // Curl in 2D: rotate gradient 90 degrees
  return vec2(dndy, -dndx);
}

// 3D curl noise
vec3 curlNoise3D(vec3 p) {
  float eps = 0.001;
  vec3 dx = vec3(eps, 0.0, 0.0);
  vec3 dy = vec3(0.0, eps, 0.0);
  vec3 dz = vec3(0.0, 0.0, eps);

  float x = snoise(vec2((p + dy).y, (p + dy).z)) - snoise(vec2((p - dy).y, (p - dy).z))
          - snoise(vec2((p + dz).y, (p + dz).z)) + snoise(vec2((p - dz).y, (p - dz).z));
  float y = snoise(vec2((p + dz).x, (p + dz).z)) - snoise(vec2((p - dz).x, (p - dz).z))
          - snoise(vec2((p + dx).x, (p + dx).z)) + snoise(vec2((p - dx).x, (p - dx).z));
  float z = snoise(vec2((p + dx).x, (p + dx).y)) - snoise(vec2((p - dx).x, (p - dx).y))
          - snoise(vec2((p + dy).x, (p + dy).y)) + snoise(vec2((p - dy).x, (p - dy).y));

  return normalize(vec3(x, y, z) / (2.0 * eps));
}
```

### SDF Primitives (2D)

```glsl
// Circle
float sdCircle(vec2 p, float r) {
  return length(p) - r;
}

// Box
float sdBox(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}

// Rounded box
float sdRoundedBox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + r;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}

// Line segment
float sdSegment(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h);
}
```

### SDF Primitives (3D)

```glsl
// Sphere
float sdSphere(vec3 p, float r) {
  return length(p) - r;
}

// Box
float sdBox(vec3 p, vec3 b) {
  vec3 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0);
}

// Round box
float sdRoundBox(vec3 p, vec3 b, float r) {
  vec3 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r;
}

// Torus
float sdTorus(vec3 p, vec2 t) {
  vec2 q = vec2(length(p.xz) - t.x, p.y);
  return length(q) - t.y;
}

// Cylinder
float sdCylinder(vec3 p, float h, float r) {
  vec2 d = abs(vec2(length(p.xz), p.y)) - vec2(r, h);
  return min(max(d.x, d.y), 0.0) + length(max(d, 0.0));
}

// Plane
float sdPlane(vec3 p, vec3 n, float h) {
  return dot(p, n) + h;
}
```

### SDF Operations (CSG)

```glsl
// Boolean operations
float opUnion(float d1, float d2) { return min(d1, d2); }
float opSubtraction(float d1, float d2) { return max(-d1, d2); }
float opIntersection(float d1, float d2) { return max(d1, d2); }

// Smooth boolean operations (Inigo Quilez)
float opSmoothUnion(float d1, float d2, float k) {
  float h = clamp(0.5 + 0.5 * (d2 - d1) / k, 0.0, 1.0);
  return mix(d2, d1, h) - k * h * (1.0 - h);
}

float opSmoothSubtraction(float d1, float d2, float k) {
  float h = clamp(0.5 - 0.5 * (d2 + d1) / k, 0.0, 1.0);
  return mix(d2, -d1, h) + k * h * (1.0 - h);
}

float opSmoothIntersection(float d1, float d2, float k) {
  float h = clamp(0.5 - 0.5 * (d2 - d1) / k, 0.0, 1.0);
  return mix(d2, d1, h) + k * h * (1.0 - h);
}

// Domain operations
float opRepeat(vec3 p, vec3 c) {
  vec3 q = mod(p + 0.5 * c, c) - 0.5 * c;
  return sdSphere(q, 0.3); // or any SDF
}

// Displacement with noise
float opDisplace(vec3 p) {
  float d1 = sdSphere(p, 1.0);
  float d2 = sin(20.0 * p.x) * sin(20.0 * p.y) * sin(20.0 * p.z) * 0.05;
  return d1 + d2;
}
```

## Complete Code Examples

### Example 1: Animated FBM Cloud Texture

```javascript
import * as THREE from 'three';

const fragmentShader = /* glsl */`
  precision highp float;

  uniform float uTime;
  uniform vec2 uResolution;
  varying vec2 vUv;

  vec3 permute(vec3 x) { return mod(((x*34.0)+1.0)*x, 289.0); }

  float snoise(vec2 v) {
    const vec4 C = vec4(0.211324865405187, 0.366025403784439,
                       -0.577350269189626, 0.024390243902439);
    vec2 i = floor(v + dot(v, C.yy));
    vec2 x0 = v - i + dot(i, C.xx);
    vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
    vec4 x12 = x0.xyxy + C.xxzz;
    x12.xy -= i1;
    i = mod(i, 289.0);
    vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
    vec3 m = max(0.5 - vec3(dot(x0,x0), dot(x12.xy,x12.xy), dot(x12.zw,x12.zw)), 0.0);
    m = m*m; m = m*m;
    vec3 x = 2.0 * fract(p * C.www) - 1.0;
    vec3 h = abs(x) - 0.5;
    vec3 ox = floor(x + 0.5);
    vec3 a0 = x - ox;
    m *= 1.79284291400159 - 0.85373472095314 * (a0*a0 + h*h);
    vec3 g;
    g.x = a0.x * x0.x + h.x * x0.y;
    g.yz = a0.yz * x12.xz + h.yz * x12.yw;
    return 130.0 * dot(m, g);
  }

  float fbm(vec2 p) {
    float value = 0.0;
    float amp = 0.5;
    float freq = 1.0;
    for (int i = 0; i < 6; i++) {
      value += amp * snoise(p * freq);
      freq *= 2.0;
      amp *= 0.5;
    }
    return value;
  }

  void main() {
    vec2 uv = vUv * 4.0;

    // Domain warping for organic look
    vec2 q = vec2(fbm(uv), fbm(uv + vec2(5.2, 1.3)));
    vec2 r = vec2(
      fbm(uv + 4.0 * q + vec2(1.7, 9.2) + 0.15 * uTime),
      fbm(uv + 4.0 * q + vec2(8.3, 2.8) + 0.126 * uTime)
    );
    float f = fbm(uv + 4.0 * r);

    // Color mapping
    vec3 skyColor = vec3(0.4, 0.6, 0.9);
    vec3 cloudColor = vec3(1.0, 1.0, 1.0);
    vec3 darkCloud = vec3(0.3, 0.3, 0.4);

    float t = f * 0.5 + 0.5;
    vec3 color = mix(skyColor, cloudColor, smoothstep(0.3, 0.7, t));
    color = mix(color, darkCloud, smoothstep(0.7, 0.95, t));

    gl_FragColor = vec4(color, 1.0);
  }
`;

const vertexShader = /* glsl */`
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const material = new THREE.ShaderMaterial({
  vertexShader,
  fragmentShader,
  uniforms: {
    uTime: { value: 0 },
    uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
  },
});

const plane = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), material);
scene.add(plane);
```

### Example 2: SDF Scene with Smooth Boolean Operations

```javascript
const fragmentShader = /* glsl */`
  precision highp float;

  uniform float uTime;
  varying vec2 vUv;

  float sdSphere(vec3 p, float r) { return length(p) - r; }
  float sdBox(vec3 p, vec3 b) {
    vec3 q = abs(p) - b;
    return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0);
  }
  float sdTorus(vec3 p, vec2 t) {
    vec2 q = vec2(length(p.xz) - t.x, p.y);
    return length(q) - t.y;
  }

  float opSmoothUnion(float d1, float d2, float k) {
    float h = clamp(0.5 + 0.5 * (d2 - d1) / k, 0.0, 1.0);
    return mix(d2, d1, h) - k * h * (1.0 - h);
  }

  float scene(vec3 p) {
    // Animated sphere
    float sphere = sdSphere(p - vec3(sin(uTime) * 1.5, 0.0, 0.0), 0.8);

    // Static box
    float box = sdBox(p, vec3(0.6));

    // Rotating torus
    float c = cos(uTime * 0.5);
    float s = sin(uTime * 0.5);
    vec3 tp = vec3(p.x * c - p.z * s, p.y, p.x * s + p.z * c);
    float torus = sdTorus(tp, vec2(1.2, 0.3));

    // Smooth union everything
    float d = opSmoothUnion(sphere, box, 0.3);
    d = opSmoothUnion(d, torus, 0.2);
    return d;
  }

  vec3 getNormal(vec3 p) {
    float eps = 0.001;
    return normalize(vec3(
      scene(p + vec3(eps, 0, 0)) - scene(p - vec3(eps, 0, 0)),
      scene(p + vec3(0, eps, 0)) - scene(p - vec3(0, eps, 0)),
      scene(p + vec3(0, 0, eps)) - scene(p - vec3(0, 0, eps))
    ));
  }

  void main() {
    // Set up ray from UV
    vec2 uv = vUv * 2.0 - 1.0;
    vec3 ro = vec3(0.0, 0.0, 4.0);
    vec3 rd = normalize(vec3(uv, -1.5));

    // Ray march
    float t = 0.0;
    for (int i = 0; i < 100; i++) {
      vec3 p = ro + rd * t;
      float d = scene(p);
      if (d < 0.001) break;
      t += d;
      if (t > 20.0) break;
    }

    vec3 color = vec3(0.05, 0.05, 0.1); // background
    if (t < 20.0) {
      vec3 p = ro + rd * t;
      vec3 n = getNormal(p);
      vec3 lightDir = normalize(vec3(1.0, 2.0, 3.0));
      float diff = max(dot(n, lightDir), 0.0);
      float spec = pow(max(dot(reflect(-lightDir, n), -rd), 0.0), 32.0);
      color = vec3(0.2, 0.4, 0.8) * diff + vec3(1.0) * spec * 0.5 + vec3(0.05);
    }

    gl_FragColor = vec4(color, 1.0);
  }
`;
```

### Example 3: Worley Noise for Organic Material

```javascript
const fragmentShader = /* glsl */`
  precision highp float;

  uniform float uTime;
  uniform float uScale;
  varying vec2 vUv;

  vec2 hash2(vec2 p) {
    p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
    return fract(sin(p) * 43758.5453);
  }

  vec3 worleyNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    float f1 = 1.0, f2 = 1.0;
    vec2 closestPoint = vec2(0.0);

    for (int y = -1; y <= 1; y++) {
      for (int x = -1; x <= 1; x++) {
        vec2 neighbor = vec2(float(x), float(y));
        vec2 point = hash2(i + neighbor);
        // Animate points
        point = 0.5 + 0.5 * sin(uTime * 0.5 + 6.2831 * point);
        float dist = length(neighbor + point - f);
        if (dist < f1) {
          f2 = f1;
          f1 = dist;
          closestPoint = point;
        } else if (dist < f2) {
          f2 = dist;
        }
      }
    }
    return vec3(f1, f2, f2 - f1);
  }

  void main() {
    vec2 uv = vUv * uScale;
    vec3 w = worleyNoise(uv);

    // Cell interior color from closest point hash
    vec3 cellColor = vec3(
      hash2(vec2(w.x * 100.0, w.y * 100.0)).x,
      hash2(vec2(w.y * 100.0, w.x * 50.0)).x,
      hash2(vec2(w.x * 50.0, w.y * 200.0)).x
    );

    // Edge glow (F2 - F1)
    float edge = 1.0 - smoothstep(0.0, 0.1, w.z);

    // Combine
    vec3 color = mix(cellColor * 0.3, vec3(0.9, 0.95, 1.0), edge);

    gl_FragColor = vec4(color, 1.0);
  }
`;

const material = new THREE.ShaderMaterial({
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader,
  uniforms: {
    uTime: { value: 0 },
    uScale: { value: 8.0 },
  },
});
```

## Best Practices

1. **Use simplex noise over classic Perlin** for better visual quality and performance, especially in 3D and higher dimensions.
2. **Limit FBM octaves** to 4-6 for real-time use. Each octave doubles the texture lookups or computation.
3. **Precompute noise into textures** for static or slowly changing patterns. Sample from a noise texture instead of computing procedurally per frame.
4. **Use `fract()` and `floor()` for grid-based noise** rather than modular arithmetic to avoid precision issues on mobile.
5. **Scale SDF results appropriately**: SDF distances are in world units. When combining SDFs, ensure all shapes use consistent scales.
6. **Cache intermediate SDF results** in local variables. The GLSL compiler usually handles this, but explicit caching improves readability.
7. **Use smooth min/max with small `k` values** (0.1-0.5) for subtle blending. Large `k` values distort the distance field significantly.

## Common Pitfalls

1. **`sin()`-based hash breaks at large coordinates**: The `fract(sin(...) * 43758.5453)` hash loses precision for large input values (beyond ~10000). Use integer-based hashes for tiled or infinite worlds.
2. **Noise range assumptions**: Perlin noise returns values in approximately [-1, 1], simplex in [-1, 1], value noise in [0, 1], and Worley in [0, ~1.4]. Always remap to your expected range explicitly.
3. **FBM amplitude accumulation**: With gain=0.5 and 6 octaves, total amplitude is ~0.984 (sum of geometric series). Account for this when normalizing.
4. **SDF normals require re-evaluation**: Computing `getNormal()` with finite differences requires 6 extra evaluations of the entire SDF scene. This is the biggest performance cost in ray marching.
5. **Smooth union breaks Lipschitz continuity**: The smooth min operation can make the SDF field non-Lipschitz (gradient > 1), causing ray marching to overshoot. Reduce step size near blended regions.
6. **Domain repetition edge artifacts**: `mod()` repetition can cause artifacts at cell boundaries if the SDF extends beyond its cell. Use `clamp()` or limit the repetition domain.

## Performance Considerations

- **Noise computation is ALU-bound**: Modern GPUs handle arithmetic well, but 6 octaves of 3D simplex noise per fragment adds up. Profile on target hardware.
- **Texture-based noise is faster for simple cases**: A 256x256 noise texture sampled with bilinear filtering is faster than computing 2D Perlin noise procedurally.
- **SDF evaluation count matters**: A scene with 20 SDF primitives evaluated 100 times per ray = 2000 evaluations per pixel. Use bounding volumes or spatial acceleration.
- **Domain warping multiplies cost**: Double domain warping evaluates the noise function ~7 times (3 FBMs, each with 6 octaves = 18 noise evaluations per pixel).
- **3D noise is 2-3x slower than 2D**: When possible, slice 3D noise along a plane or use 2D noise with animated parameters.
- **Precompute SDFs to 3D textures** for complex static scenes, then sample the texture during ray marching instead of evaluating the SDF analytically.

## References

- [The Book of Shaders - Noise](https://thebookofshaders.com/11/)
- [The Book of Shaders - Fractal Brownian Motion](https://thebookofshaders.com/13/)
- [The Book of Shaders - Cellular Noise](https://thebookofshaders.com/12/)
- [Inigo Quilez - Distance Functions](https://iquilezles.org/articles/distfunctions/)
- [GLSL Noise Algorithms (GitHub Gist)](https://gist.github.com/patriciogonzalezvivo/670c22f3966e662d2f83)
- [Stefan Gustavson - webgl-noise](https://stegu.github.io/webgl-noise/webdemo/)
- [Efficient Computational Noise in GLSL (Gustavson, 2012)](https://ar5iv.labs.arxiv.org/html/1204.1461)
- [gl-Noise Library](https://farazzshaikh.github.io/glNoise/)

## Related Topics

- [GLSL Language Reference](./glsl-language-reference.md)
- [Ray Marching](./ray-marching.md)
- [Vertex and Fragment Shaders](./vertex-and-fragment-shaders.md)
- [GPU Particle Systems](../15-gpgpu-and-compute/gpu-particle-systems.md)
- [GPU Physics Simulation](../15-gpgpu-and-compute/gpu-physics-simulation.md)
