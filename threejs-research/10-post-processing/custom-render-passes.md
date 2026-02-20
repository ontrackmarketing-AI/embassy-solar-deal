# Custom Render Passes
> Category: 10 - Post-Processing | Difficulty: Advanced | Three.js r170+

## Overview

Custom render passes extend the Three.js post-processing pipeline beyond built-in effects. By writing custom `ShaderPass` shaders or extending the `Pass` base class, you can implement any full-screen image effect -- from stylized rendering techniques like toon outlines and pixel art downscaling, to advanced multi-pass algorithms like screen-space reflections, motion blur, and custom blur kernels.

The key architectural concept is the full-screen quad: every post-processing pass renders a textured quad that covers the entire viewport, with a fragment shader that reads the previous pass's output and writes a transformed result. Understanding how to manage render targets, read depth and normal buffers, implement ping-pong buffer patterns, and combine custom passes with built-in ones gives you complete control over the final rendered image.

This reference covers writing custom shader passes from scratch, extending the `Pass` class for complex multi-pass effects, ping-pong buffer techniques for iterative processing, and integration patterns for combining custom effects with the existing EffectComposer pipeline.

## Prerequisites

- Solid understanding of [EffectComposer Architecture](./effect-composer-architecture.md)
- GLSL fragment shader programming (uniforms, varyings, texture sampling)
- Knowledge of WebGL render targets (`WebGLRenderTarget`)
- Understanding of the ping-pong rendering pattern
- Familiarity with Three.js `ShaderMaterial`

## Core Concepts

### ShaderPass with Custom Shaders

The simplest way to create a custom post-processing effect is to write a shader object and pass it to `ShaderPass`:

```js
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

const MyShader = {
  uniforms: {
    tDiffuse: { value: null },     // REQUIRED: input texture from previous pass
    myParam: { value: 1.0 }        // Custom parameter
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float myParam;
    varying vec2 vUv;

    void main() {
      vec4 texel = texture2D(tDiffuse, vUv);
      // Transform the pixel here
      gl_FragColor = texel * myParam;
    }
  `
};

const myPass = new ShaderPass(MyShader);
composer.addPass(myPass);
```

**Important:** The `tDiffuse` uniform name is the default. If your shader uses a different uniform name for the input texture, pass it as the second argument to `ShaderPass`:

```js
const myPass = new ShaderPass(MyShader, 'inputTexture');
```

### Accessing Depth and Normal Buffers

Many advanced effects need access to the scene's depth or normal information. The `RenderPass` can write these to additional render targets:

```js
import * as THREE from 'three';

// Create a render target with depth texture
const depthRenderTarget = new THREE.WebGLRenderTarget(
  window.innerWidth,
  window.innerHeight,
  {
    depthTexture: new THREE.DepthTexture(
      window.innerWidth,
      window.innerHeight,
      THREE.FloatType
    ),
    depthBuffer: true
  }
);

// Render the scene to capture depth
renderer.setRenderTarget(depthRenderTarget);
renderer.render(scene, camera);
renderer.setRenderTarget(null);

// Use the depth texture in a custom shader
const DepthVisualizerShader = {
  uniforms: {
    tDiffuse: { value: null },
    tDepth: { value: depthRenderTarget.depthTexture },
    cameraNear: { value: camera.near },
    cameraFar: { value: camera.far }
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    #include <packing>
    uniform sampler2D tDiffuse;
    uniform sampler2D tDepth;
    uniform float cameraNear;
    uniform float cameraFar;
    varying vec2 vUv;

    float readDepth(sampler2D depthSampler, vec2 coord) {
      float fragCoordZ = texture2D(depthSampler, coord).x;
      float viewZ = perspectiveDepthToViewZ(fragCoordZ, cameraNear, cameraFar);
      return viewZToOrthographicDepth(viewZ, cameraNear, cameraFar);
    }

    void main() {
      float depth = readDepth(tDepth, vUv);
      vec4 color = texture2D(tDiffuse, vUv);
      // Use depth for effects (e.g., fog, DOF, edge detection)
      gl_FragColor = vec4(vec3(1.0 - depth), 1.0);
    }
  `
};
```

### Using a Normal Buffer

Render scene normals into a separate render target:

```js
// Normal render target
const normalRenderTarget = new THREE.WebGLRenderTarget(
  window.innerWidth,
  window.innerHeight
);

const normalMaterial = new THREE.MeshNormalMaterial();

function renderNormals() {
  scene.overrideMaterial = normalMaterial;
  renderer.setRenderTarget(normalRenderTarget);
  renderer.render(scene, camera);
  renderer.setRenderTarget(null);
  scene.overrideMaterial = null;
}

// Access in shader
// uniform sampler2D tNormal;
// vec3 normal = texture2D(tNormal, vUv).xyz * 2.0 - 1.0;
```

### Extending the Pass Base Class

For complex effects that need multiple internal render passes, extend the `Pass` class directly:

```js
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import * as THREE from 'three';

class CustomMultiPass extends Pass {
  constructor(scene, camera) {
    super();

    this.scene = scene;
    this.camera = camera;

    // Internal render target for intermediate work
    this.tempTarget = new THREE.WebGLRenderTarget(
      window.innerWidth,
      window.innerHeight,
      { type: THREE.HalfFloatType }
    );

    // First pass material (e.g., edge detection)
    this.edgeMaterial = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null },
        resolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) }
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform vec2 resolution;
        varying vec2 vUv;

        void main() {
          vec2 texelSize = 1.0 / resolution;
          vec4 center = texture2D(tDiffuse, vUv);

          // Simple Sobel edge detection
          vec4 left = texture2D(tDiffuse, vUv - vec2(texelSize.x, 0.0));
          vec4 right = texture2D(tDiffuse, vUv + vec2(texelSize.x, 0.0));
          vec4 up = texture2D(tDiffuse, vUv + vec2(0.0, texelSize.y));
          vec4 down = texture2D(tDiffuse, vUv - vec2(0.0, texelSize.y));

          vec4 edge = abs(left - right) + abs(up - down);
          float edgeStrength = dot(edge.rgb, vec3(0.333));

          gl_FragColor = vec4(vec3(edgeStrength), 1.0);
        }
      `
    });

    // Second pass material (composite)
    this.compositeMaterial = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null },
        tEdge: { value: null },
        edgeColor: { value: new THREE.Color(0x000000) },
        edgeStrength: { value: 1.0 }
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform sampler2D tEdge;
        uniform vec3 edgeColor;
        uniform float edgeStrength;
        varying vec2 vUv;

        void main() {
          vec4 color = texture2D(tDiffuse, vUv);
          float edge = texture2D(tEdge, vUv).r;

          // Darken edges
          color.rgb = mix(color.rgb, edgeColor, edge * edgeStrength);
          gl_FragColor = color;
        }
      `
    });

    this.fsQuad = new FullScreenQuad();
  }

  render(renderer, writeBuffer, readBuffer /*, deltaTime, maskActive */) {
    // Pass 1: Edge detection -> tempTarget
    this.edgeMaterial.uniforms.tDiffuse.value = readBuffer.texture;
    this.fsQuad.material = this.edgeMaterial;
    renderer.setRenderTarget(this.tempTarget);
    this.fsQuad.render(renderer);

    // Pass 2: Composite original + edges -> output
    this.compositeMaterial.uniforms.tDiffuse.value = readBuffer.texture;
    this.compositeMaterial.uniforms.tEdge.value = this.tempTarget.texture;
    this.fsQuad.material = this.compositeMaterial;

    if (this.renderToScreen) {
      renderer.setRenderTarget(null);
    } else {
      renderer.setRenderTarget(writeBuffer);
    }
    this.fsQuad.render(renderer);
  }

  setSize(width, height) {
    this.tempTarget.setSize(width, height);
    this.edgeMaterial.uniforms.resolution.value.set(width, height);
  }

  dispose() {
    this.tempTarget.dispose();
    this.edgeMaterial.dispose();
    this.compositeMaterial.dispose();
    this.fsQuad.dispose();
  }
}
```

### Ping-Pong Buffer Pattern

Ping-pong rendering alternates between two render targets across multiple passes. This is essential for iterative effects like Gaussian blur (separate horizontal and vertical passes) or fluid simulations.

```js
class GaussianBlurPass extends Pass {
  constructor(radius = 4, iterations = 8) {
    super();

    this.radius = radius;
    this.iterations = iterations;

    // Two render targets for ping-pong
    const params = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter };
    this.targetA = new THREE.WebGLRenderTarget(1, 1, params);
    this.targetB = new THREE.WebGLRenderTarget(1, 1, params);

    this.blurMaterial = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null },
        direction: { value: new THREE.Vector2(1, 0) },
        resolution: { value: new THREE.Vector2() }
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform vec2 direction;
        uniform vec2 resolution;
        varying vec2 vUv;

        void main() {
          vec2 texelSize = direction / resolution;
          vec4 result = vec4(0.0);
          float totalWeight = 0.0;

          for (int i = -4; i <= 4; i++) {
            float weight = exp(-float(i * i) / 8.0);
            result += texture2D(tDiffuse, vUv + texelSize * float(i)) * weight;
            totalWeight += weight;
          }

          gl_FragColor = result / totalWeight;
        }
      `
    });

    this.fsQuad = new FullScreenQuad(this.blurMaterial);
  }

  render(renderer, writeBuffer, readBuffer) {
    const { blurMaterial, targetA, targetB, fsQuad, iterations } = this;

    let inputTarget = readBuffer;
    let outputTarget = targetA;

    for (let i = 0; i < iterations; i++) {
      // Horizontal pass
      blurMaterial.uniforms.tDiffuse.value = inputTarget.texture;
      blurMaterial.uniforms.direction.value.set(this.radius, 0);
      renderer.setRenderTarget(outputTarget);
      fsQuad.render(renderer);

      // Swap for vertical pass
      const temp = inputTarget === readBuffer ? targetB : inputTarget;
      inputTarget = outputTarget;
      outputTarget = temp;

      // Vertical pass
      blurMaterial.uniforms.tDiffuse.value = inputTarget.texture;
      blurMaterial.uniforms.direction.value.set(0, this.radius);
      renderer.setRenderTarget(outputTarget);
      fsQuad.render(renderer);

      // Swap for next iteration
      const swap = inputTarget;
      inputTarget = outputTarget;
      outputTarget = swap;
    }

    // Copy final result to writeBuffer or screen
    blurMaterial.uniforms.tDiffuse.value = inputTarget.texture;
    blurMaterial.uniforms.direction.value.set(0, 0); // No blur for copy

    if (this.renderToScreen) {
      renderer.setRenderTarget(null);
    } else {
      renderer.setRenderTarget(writeBuffer);
    }
    fsQuad.render(renderer);
  }

  setSize(width, height) {
    this.targetA.setSize(width, height);
    this.targetB.setSize(width, height);
    this.blurMaterial.uniforms.resolution.value.set(width, height);
  }

  dispose() {
    this.targetA.dispose();
    this.targetB.dispose();
    this.blurMaterial.dispose();
    this.fsQuad.dispose();
  }
}
```

### Combining Custom and Built-In Passes

Custom passes integrate seamlessly into the standard EffectComposer pipeline:

```js
const composer = new EffectComposer(renderer);

// Standard render
composer.addPass(new RenderPass(scene, camera));

// Built-in SSAO
composer.addPass(new SSAOPass(scene, camera, width, height));

// Custom edge detection (our class from above)
const edgePass = new CustomMultiPass(scene, camera);
composer.addPass(edgePass);

// Built-in bloom
composer.addPass(new UnrealBloomPass(new THREE.Vector2(width, height), 0.5, 0.4, 0.85));

// Custom color grading shader
composer.addPass(new ShaderPass(ColorGradingShader));

// Output
composer.addPass(new OutputPass());
```

### Multi-Render-Target (MRT) Pattern

For passes that need to output multiple textures simultaneously (e.g., a G-buffer pass that outputs albedo, normal, and depth in one draw):

```js
// NOTE: MRT requires WebGL 2 (standard in modern browsers)
const gBufferTarget = new THREE.WebGLMultipleRenderTargets(
  window.innerWidth,
  window.innerHeight,
  3 // Three output textures
);

gBufferTarget.texture[0].name = 'albedo';
gBufferTarget.texture[1].name = 'normal';
gBufferTarget.texture[2].name = 'position';

// Use in a custom pass
class GBufferPass extends Pass {
  constructor(scene, camera) {
    super();
    this.scene = scene;
    this.camera = camera;

    this.gBufferMaterial = new THREE.ShaderMaterial({
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vPosition;

        void main() {
          vNormal = normalMatrix * normal;
          vPosition = (modelViewMatrix * vec4(position, 1.0)).xyz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        layout(location = 0) out vec4 gAlbedo;
        layout(location = 1) out vec4 gNormal;
        layout(location = 2) out vec4 gPosition;

        varying vec3 vNormal;
        varying vec3 vPosition;

        void main() {
          gAlbedo = vec4(1.0, 0.0, 0.0, 1.0); // Would come from material
          gNormal = vec4(normalize(vNormal) * 0.5 + 0.5, 1.0);
          gPosition = vec4(vPosition, 1.0);
        }
      `,
      glslVersion: THREE.GLSL3
    });

    this.gBufferTarget = new THREE.WebGLMultipleRenderTargets(1, 1, 3);
  }

  render(renderer, writeBuffer, readBuffer) {
    this.scene.overrideMaterial = this.gBufferMaterial;
    renderer.setRenderTarget(this.gBufferTarget);
    renderer.render(this.scene, this.camera);
    renderer.setRenderTarget(null);
    this.scene.overrideMaterial = null;

    // gBufferTarget.texture[0], [1], [2] are now available
    // for subsequent passes
  }

  setSize(width, height) {
    this.gBufferTarget.setSize(width, height);
  }

  dispose() {
    this.gBufferTarget.dispose();
    this.gBufferMaterial.dispose();
  }
}
```

## Complete Code Examples

### Example 1: Custom Pixelation Pass

```js
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GUI } from 'three/addons/libs/lil-gui.module.min.js';

const renderer = new THREE.WebGLRenderer();
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x222244);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 3, 6);
const controls = new OrbitControls(camera, renderer.domElement);

// Scene content
const sphere = new THREE.Mesh(
  new THREE.SphereGeometry(1, 32, 32),
  new THREE.MeshStandardMaterial({ color: 0xff6644, roughness: 0.3 })
);
sphere.position.y = 1.5;
scene.add(sphere);

const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(10, 10),
  new THREE.MeshStandardMaterial({ color: 0x666666, roughness: 0.8 })
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

scene.add(new THREE.DirectionalLight(0xffffff, 1.5).position.set(3, 8, 5));
scene.add(new THREE.AmbientLight(0x333344, 0.4));

// Custom pixelation shader
const PixelateShader = {
  uniforms: {
    tDiffuse: { value: null },
    resolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
    pixelSize: { value: 4.0 }
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform vec2 resolution;
    uniform float pixelSize;
    varying vec2 vUv;

    void main() {
      // Snap UV to pixel grid
      vec2 pixelatedUv = floor(vUv * resolution / pixelSize) * pixelSize / resolution;
      gl_FragColor = texture2D(tDiffuse, pixelatedUv);
    }
  `
};

// Post-processing
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));

const pixelPass = new ShaderPass(PixelateShader);
composer.addPass(pixelPass);

composer.addPass(new OutputPass());

// GUI
const gui = new GUI();
gui.add(pixelPass.uniforms['pixelSize'], 'value', 1, 16, 1).name('Pixel Size');

window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  composer.setSize(w, h);
  pixelPass.uniforms['resolution'].value.set(w, h);
});

function animate() {
  requestAnimationFrame(animate);
  sphere.rotation.y += 0.01;
  controls.update();
  composer.render();
}
animate();
```

### Example 2: Custom Toon/Cel Shading Outline Pass

```js
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// Custom outline pass using depth + normal edge detection
class OutlinePass extends Pass {
  constructor(scene, camera, resolution) {
    super();
    this.scene = scene;
    this.camera = camera;
    this.resolution = resolution.clone();

    // Render targets for depth and normals
    this.depthTarget = new THREE.WebGLRenderTarget(resolution.x, resolution.y, {
      depthTexture: new THREE.DepthTexture(resolution.x, resolution.y, THREE.FloatType),
      depthBuffer: true
    });

    this.normalTarget = new THREE.WebGLRenderTarget(resolution.x, resolution.y);
    this.normalMaterial = new THREE.MeshNormalMaterial();

    // Composite shader: detect edges from depth + normal discontinuities
    this.compositeMaterial = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null },
        tDepth: { value: this.depthTarget.depthTexture },
        tNormal: { value: this.normalTarget.texture },
        resolution: { value: resolution },
        outlineColor: { value: new THREE.Color(0x000000) },
        depthThreshold: { value: 0.01 },
        normalThreshold: { value: 0.5 },
        cameraNear: { value: camera.near },
        cameraFar: { value: camera.far }
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        #include <packing>
        uniform sampler2D tDiffuse;
        uniform sampler2D tDepth;
        uniform sampler2D tNormal;
        uniform vec2 resolution;
        uniform vec3 outlineColor;
        uniform float depthThreshold;
        uniform float normalThreshold;
        uniform float cameraNear;
        uniform float cameraFar;
        varying vec2 vUv;

        float getDepth(vec2 uv) {
          float z = texture2D(tDepth, uv).x;
          return perspectiveDepthToViewZ(z, cameraNear, cameraFar);
        }

        vec3 getNormal(vec2 uv) {
          return texture2D(tNormal, uv).xyz * 2.0 - 1.0;
        }

        void main() {
          vec2 texelSize = 1.0 / resolution;
          vec4 color = texture2D(tDiffuse, vUv);

          // Sample depth neighbors
          float dc = getDepth(vUv);
          float dl = getDepth(vUv - vec2(texelSize.x, 0.0));
          float dr = getDepth(vUv + vec2(texelSize.x, 0.0));
          float du = getDepth(vUv + vec2(0.0, texelSize.y));
          float dd = getDepth(vUv - vec2(0.0, texelSize.y));

          float depthEdge = abs(dl - dr) + abs(du - dd);
          float isDepthEdge = step(depthThreshold, depthEdge);

          // Sample normal neighbors
          vec3 nc = getNormal(vUv);
          vec3 nl = getNormal(vUv - vec2(texelSize.x, 0.0));
          vec3 nr = getNormal(vUv + vec2(texelSize.x, 0.0));
          vec3 nu = getNormal(vUv + vec2(0.0, texelSize.y));
          vec3 nd = getNormal(vUv - vec2(0.0, texelSize.y));

          float normalEdge = length(nl - nr) + length(nu - nd);
          float isNormalEdge = step(normalThreshold, normalEdge);

          float edge = max(isDepthEdge, isNormalEdge);
          color.rgb = mix(color.rgb, outlineColor, edge);

          gl_FragColor = color;
        }
      `
    });

    this.fsQuad = new FullScreenQuad(this.compositeMaterial);
  }

  render(renderer, writeBuffer, readBuffer) {
    // Render depth
    renderer.setRenderTarget(this.depthTarget);
    renderer.render(this.scene, this.camera);

    // Render normals
    this.scene.overrideMaterial = this.normalMaterial;
    renderer.setRenderTarget(this.normalTarget);
    renderer.render(this.scene, this.camera);
    this.scene.overrideMaterial = null;

    // Composite
    this.compositeMaterial.uniforms.tDiffuse.value = readBuffer.texture;

    if (this.renderToScreen) {
      renderer.setRenderTarget(null);
    } else {
      renderer.setRenderTarget(writeBuffer);
    }
    this.fsQuad.render(renderer);
  }

  setSize(width, height) {
    this.depthTarget.setSize(width, height);
    this.normalTarget.setSize(width, height);
    this.compositeMaterial.uniforms.resolution.value.set(width, height);
  }

  dispose() {
    this.depthTarget.dispose();
    this.normalTarget.dispose();
    this.normalMaterial.dispose();
    this.compositeMaterial.dispose();
    this.fsQuad.dispose();
  }
}

// Usage
const renderer = new THREE.WebGLRenderer();
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xffffff);
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 3, 6);

// Objects
const torus = new THREE.Mesh(
  new THREE.TorusKnotGeometry(1, 0.3, 128, 32),
  new THREE.MeshStandardMaterial({ color: 0x4488ff, roughness: 0.5 })
);
torus.position.y = 2;
scene.add(torus);

scene.add(new THREE.Mesh(
  new THREE.PlaneGeometry(10, 10),
  new THREE.MeshStandardMaterial({ color: 0xcccccc })
).rotateX(-Math.PI / 2));

scene.add(new THREE.DirectionalLight(0xffffff, 1).position.set(3, 5, 3));
scene.add(new THREE.AmbientLight(0x444444));

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));

const outlinePass = new OutlinePass(
  scene, camera,
  new THREE.Vector2(window.innerWidth, window.innerHeight)
);
composer.addPass(outlinePass);

composer.addPass(new OutputPass());

function animate() {
  requestAnimationFrame(animate);
  torus.rotation.y += 0.01;
  composer.render();
}
animate();
```

### Example 3: Screen-Space Radial Blur

```js
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// Radial blur emanating from a screen-space center point
const RadialBlurShader = {
  uniforms: {
    tDiffuse: { value: null },
    center: { value: new THREE.Vector2(0.5, 0.5) },
    strength: { value: 0.3 },
    samples: { value: 32 }
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform vec2 center;
    uniform float strength;
    uniform int samples;
    varying vec2 vUv;

    void main() {
      vec2 dir = center - vUv;
      float dist = length(dir);
      dir = normalize(dir);

      vec4 color = vec4(0.0);
      float totalWeight = 0.0;

      for (int i = 0; i < 64; i++) {
        if (i >= samples) break;
        float t = float(i) / float(samples);
        float weight = 1.0 - t; // Fade weight with distance from sample

        vec2 sampleUv = vUv + dir * t * strength * dist;
        color += texture2D(tDiffuse, sampleUv) * weight;
        totalWeight += weight;
      }

      gl_FragColor = color / totalWeight;
    }
  `
};

const renderer = new THREE.WebGLRenderer();
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x111111);
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 2, 5);

// Bright scene content
for (let i = 0; i < 20; i++) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.4, 0.4, 0.4),
    new THREE.MeshStandardMaterial({
      color: new THREE.Color().setHSL(i / 20, 0.9, 0.5),
      emissive: new THREE.Color().setHSL(i / 20, 0.9, 0.2)
    })
  );
  mesh.position.set(
    (Math.random() - 0.5) * 6,
    Math.random() * 3,
    (Math.random() - 0.5) * 6
  );
  mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, 0);
  scene.add(mesh);
}

scene.add(new THREE.DirectionalLight(0xffffff, 1).position.set(3, 5, 3));
scene.add(new THREE.AmbientLight(0x333333));

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));

const radialBlur = new ShaderPass(RadialBlurShader);
composer.addPass(radialBlur);

composer.addPass(new OutputPass());

const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const t = clock.getElapsedTime();

  // Animate the blur center
  radialBlur.uniforms['center'].value.set(
    0.5 + Math.sin(t * 0.5) * 0.2,
    0.5 + Math.cos(t * 0.5) * 0.2
  );

  // Pulse the blur strength
  radialBlur.uniforms['strength'].value = 0.1 + Math.sin(t) * 0.05;

  composer.render();
}
animate();
```

## Best Practices

1. **Always implement `setSize()` and `dispose()` on custom passes.** The composer calls `setSize()` on window resize, and `dispose()` prevents GPU memory leaks when passes are removed.

2. **Use `FullScreenQuad` from the Pass module** instead of manually creating a screen-aligned quad. It handles geometry and rendering correctly.

3. **Set `this.needsSwap = true`** (the default) on passes that write to the output buffer. Set it to `false` only for passes that do not modify the pipeline's read/write chain (e.g., a pass that only renders to its own internal target).

4. **Use `THREE.HalfFloatType` for intermediate render targets** when working with HDR values or linear color space. Default `Uint8` (RGBA8) clips values above 1.0 and introduces banding in dark areas.

5. **Include `#include <packing>`** in GLSL when reading depth textures. It provides `perspectiveDepthToViewZ()` and `viewZToOrthographicDepth()` for converting depth buffer values to linear depth.

6. **Profile custom passes** using `renderer.info` to track draw calls and texture memory. Complex passes can easily double the frame cost.

7. **Avoid reading from and writing to the same render target.** Always use separate input and output targets, or use the ping-pong pattern.

## Common Pitfalls

1. **Forgetting `renderToScreen` check.** Custom passes must check `this.renderToScreen` and set `renderer.setRenderTarget(null)` for the last pass, or `renderer.setRenderTarget(writeBuffer)` otherwise.

2. **Not restoring `overrideMaterial` to null.** If you use `scene.overrideMaterial` for depth or normal passes, always set it back to `null` after rendering.

3. **Incorrect UV wrapping on texture reads.** When sampling UVs outside the 0-1 range (e.g., blur kernels near edges), the default `ClampToEdgeWrapping` prevents artifacts. Be aware of this when designing blur shaders.

4. **Missing `resolution` uniform updates.** If your shader uses a resolution uniform and you do not update it in `setSize()`, the effect will be distorted after window resize.

5. **Using `gl_FragColor` with GLSL 3.** If you set `glslVersion: THREE.GLSL3`, you must use `out vec4 fragColor` instead of `gl_FragColor`, and `texture()` instead of `texture2D()`.

6. **Ping-pong buffer initialization.** The first iteration of a ping-pong loop should read from `readBuffer` (the composer's input), not from one of the custom targets which may be uninitialized.

## Performance Considerations

- **Each custom pass is a full-screen draw call.** A pass with a simple shader costs ~0.1-0.5ms at 1080p. Complex shaders with many texture samples can cost 2-5ms.

- **Texture bandwidth** is often the bottleneck. Each `texture2D()` call in the fragment shader reads from VRAM. Blur kernels with 32+ samples per pixel are expensive due to texture fetch volume.

- **Render target allocation** costs GPU memory. Each render target at 1920x1080 with RGBA HalfFloat uses ~16MB. Track total allocation with `renderer.info.memory.textures`.

- **Multiple scene renders** (for depth, normals, etc.) re-traverse the scene graph and issue draw calls. Minimize the number of scene renders per frame.

- **Consider resolution scaling.** Blur and other spatial effects can be computed at half resolution and upscaled, saving 75% of fragment shader work.

- **Use `enabled = false`** to completely skip a pass. Disabled passes have zero cost.

## References

- [Three.js Source - Pass.js](https://github.com/mrdoob/three.js/blob/dev/examples/jsm/postprocessing/Pass.js)
- [Three.js Source - ShaderPass.js](https://github.com/mrdoob/three.js/blob/dev/examples/jsm/postprocessing/ShaderPass.js)
- [Three.js Source - EffectComposer.js](https://github.com/mrdoob/three.js/blob/dev/examples/jsm/postprocessing/EffectComposer.js)
- [Three.js Examples - Custom Post-Processing](https://threejs.org/examples/?q=postprocessing)
- [pmndrs postprocessing - Custom Passes](https://github.com/pmndrs/postprocessing/wiki/Custom-Passes)
- [Sketchy Pencil Effect - Codrops](https://tympanus.net/codrops/2022/11/29/sketchy-pencil-effect-with-three-js-post-processing/)
- [Multi-Pass Rendering - threejstuts](https://sites.google.com/site/threejstuts/home/multi-pass-rendering)

## Related Topics

- [EffectComposer Architecture](./effect-composer-architecture.md)
- [Bloom, SSAO, and DOF](./bloom-ssao-dof.md)
- [Color Grading and LUTs](./color-grading-and-luts.md)
- [Custom Shaders and GLSL](../06-custom-shaders-and-glsl/)
- [GPGPU and Compute](../15-gpgpu-and-compute/)
