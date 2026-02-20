# Kinetic Typography in Three.js
> Category: 20 - Text and Typography | Difficulty: Advanced | Three.js r170+

## Overview

Kinetic typography is the art of animating text to convey emotion, rhythm, and meaning beyond what static text can achieve. In Three.js, kinetic typography combines text rendering techniques (SDF text, TextGeometry, or MSDF) with animation systems (GSAP, custom shaders, or Three.js's built-in animation) to create effects like letter-by-letter reveals, wave distortions, text explosions into particles, morphing between words, and typewriter effects.

This technique is widely used in creative web experiences, music videos, portfolio sites, and interactive installations. The key challenge is decomposing text into individually addressable units (characters, words, or lines) so each piece can be animated independently while maintaining readable layout.

Three.js offers unique advantages for kinetic typography: full 3D space allows text to rotate, extrude, and interact with lighting; custom shaders enable per-pixel distortion effects impossible in CSS; and the GPU handles thousands of animated characters at interactive frame rates.

## Prerequisites

- Proficiency with Three.js scene graph and animation loops
- Understanding of at least one text rendering approach (troika-three-text, TextGeometry, or MSDF)
- Basic GLSL knowledge for shader-based effects
- Familiarity with easing functions and animation principles
- Optional: GSAP library knowledge for timeline-based animations

## Core Concepts

### Character Decomposition

Most kinetic typography effects require individual control over each character. With troika-three-text, you create separate Text objects per character. With TextGeometry, you create separate geometries per character:

```javascript
import { Text } from 'troika-three-text';

function decomposeText(text, options = {}) {
  const {
    fontSize = 0.3,
    font = null,
    color = 0xffffff,
    letterSpacing = 0
  } = options;

  const chars = [];
  let offsetX = 0;

  for (let i = 0; i < text.length; i++) {
    if (text[i] === ' ') {
      offsetX += fontSize * 0.4;
      continue;
    }

    const charObj = new Text();
    charObj.text = text[i];
    charObj.fontSize = fontSize;
    charObj.color = color;
    charObj.anchorX = 'center';
    charObj.anchorY = 'middle';
    if (font) charObj.font = font;

    // Store original position for animation reference
    charObj.userData.originalX = offsetX;
    charObj.userData.originalY = 0;
    charObj.userData.index = i;
    charObj.position.x = offsetX;

    charObj.sync();
    chars.push(charObj);

    offsetX += fontSize * 0.6 + letterSpacing;
  }

  // Center the group
  const totalWidth = offsetX;
  chars.forEach(c => {
    c.position.x -= totalWidth / 2;
    c.userData.originalX -= totalWidth / 2;
  });

  return chars;
}
```

### Stagger Patterns

Staggering is the technique of delaying each character's animation start time to create cascading effects:

```javascript
// Linear stagger: each char starts slightly after the previous
function linearStagger(index, total, duration) {
  return (index / total) * duration;
}

// Center-out stagger: animation starts from middle, spreads outward
function centerOutStagger(index, total, duration) {
  const center = total / 2;
  const distance = Math.abs(index - center) / center;
  return distance * duration;
}

// Random stagger
function randomStagger(index, total, duration) {
  return Math.random() * duration;
}
```

### Easing Functions

Custom easing functions shape how animations progress over time:

```javascript
const easings = {
  // Smooth acceleration and deceleration
  easeInOutCubic: (t) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,

  // Bouncy overshoot
  easeOutBack: (t) => {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  },

  // Elastic spring
  easeOutElastic: (t) => {
    if (t === 0 || t === 1) return t;
    return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * (2 * Math.PI / 3)) + 1;
  },

  // Exponential deceleration
  easeOutExpo: (t) => t === 1 ? 1 : 1 - Math.pow(2, -10 * t)
};
```

### Shader-Based Text Distortion

For per-pixel effects, modify the vertex or fragment shader of your text material. With troika-three-text, use the `material.onBeforeCompile` hook or a custom material:

```javascript
// Vertex shader distortion for wave effect
const waveVertexShader = `
  uniform float uTime;
  uniform float uWaveAmplitude;
  uniform float uWaveFrequency;

  void main() {
    vec3 pos = position;
    // Sine wave along X axis
    pos.y += sin(pos.x * uWaveFrequency + uTime * 2.0) * uWaveAmplitude;
    // Optional Z distortion for 3D wave
    pos.z += cos(pos.x * uWaveFrequency * 0.5 + uTime) * uWaveAmplitude * 0.5;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;
```

## Complete Code Examples

### Example 1: Typewriter Effect

```javascript
import * as THREE from 'three';
import { Text } from 'troika-three-text';

class TypewriterEffect {
  constructor(fullText, options = {}) {
    this.fullText = fullText;
    this.fontSize = options.fontSize || 0.25;
    this.color = options.color || 0x00ff88;
    this.speed = options.speed || 50; // ms per character
    this.cursorBlink = options.cursorBlink || 500; // ms

    this.textObj = new Text();
    this.textObj.text = '';
    this.textObj.fontSize = this.fontSize;
    this.textObj.color = this.color;
    this.textObj.font = options.font || undefined;
    this.textObj.anchorX = 'left';
    this.textObj.anchorY = 'top';

    this.cursor = new Text();
    this.cursor.text = '|';
    this.cursor.fontSize = this.fontSize;
    this.cursor.color = this.color;

    this.currentIndex = 0;
    this.isTyping = false;
    this.lastCharTime = 0;
    this.lastBlinkTime = 0;
    this.cursorVisible = true;
  }

  addToScene(scene) {
    scene.add(this.textObj);
    scene.add(this.cursor);
  }

  start() {
    this.isTyping = true;
    this.currentIndex = 0;
    this.lastCharTime = performance.now();
  }

  update(now) {
    // Typewriter character reveal
    if (this.isTyping && now - this.lastCharTime > this.speed) {
      this.currentIndex++;
      if (this.currentIndex > this.fullText.length) {
        this.isTyping = false;
        this.currentIndex = this.fullText.length;
      }
      this.textObj.text = this.fullText.substring(0, this.currentIndex);
      this.textObj.sync();
      this.lastCharTime = now;
    }

    // Cursor blink
    if (now - this.lastBlinkTime > this.cursorBlink) {
      this.cursorVisible = !this.cursorVisible;
      this.cursor.visible = this.cursorVisible;
      this.lastBlinkTime = now;
    }

    // Position cursor after text
    if (this.textObj.textRenderInfo) {
      const bounds = this.textObj.textRenderInfo.blockBounds;
      if (bounds) {
        this.cursor.position.x = this.textObj.position.x + bounds[2];
        this.cursor.position.y = this.textObj.position.y;
      }
    }
  }
}

// Usage
const typewriter = new TypewriterEffect(
  'Solar array producing 365,000 kWh annually.',
  { fontSize: 0.2, color: 0x00ccff, speed: 60 }
);
typewriter.addToScene(scene);
typewriter.start();

function animate() {
  requestAnimationFrame(animate);
  typewriter.update(performance.now());
  renderer.render(scene, camera);
}
animate();
```

### Example 2: Wave Text Animation with GSAP

```javascript
import * as THREE from 'three';
import { Text } from 'troika-three-text';
import gsap from 'gsap';

class WaveTextAnimation {
  constructor(text, scene, options = {}) {
    this.chars = [];
    this.scene = scene;
    this.fontSize = options.fontSize || 0.4;

    const letters = text.split('');
    let offsetX = 0;
    const charWidth = this.fontSize * 0.55;

    letters.forEach((letter, i) => {
      if (letter === ' ') {
        offsetX += charWidth * 0.7;
        return;
      }

      const charObj = new Text();
      charObj.text = letter;
      charObj.fontSize = this.fontSize;
      charObj.color = options.color || 0xffffff;
      charObj.anchorX = 'center';
      charObj.anchorY = 'middle';
      charObj.position.x = offsetX;
      charObj.userData.baseY = 0;
      charObj.userData.index = i;
      charObj.sync();

      this.chars.push(charObj);
      scene.add(charObj);
      offsetX += charWidth;
    });

    // Center
    const totalWidth = offsetX;
    this.chars.forEach(c => {
      c.position.x -= totalWidth / 2;
    });
  }

  // Entrance: letters drop in from above
  animateEntrance() {
    this.chars.forEach((char, i) => {
      char.position.y = 3;
      char.material.opacity = 0;

      gsap.to(char.position, {
        y: 0,
        duration: 0.8,
        delay: i * 0.05,
        ease: 'back.out(1.7)'
      });

      gsap.to(char.material, {
        opacity: 1,
        duration: 0.4,
        delay: i * 0.05
      });
    });
  }

  // Continuous wave
  animateWave(time) {
    this.chars.forEach((char, i) => {
      char.position.y = Math.sin(time * 3 + i * 0.5) * 0.15;
      char.rotation.z = Math.sin(time * 2 + i * 0.3) * 0.1;
    });
  }

  // Scatter explosion
  animateExplode() {
    this.chars.forEach((char) => {
      const angle = Math.random() * Math.PI * 2;
      const distance = 2 + Math.random() * 3;

      gsap.to(char.position, {
        x: char.position.x + Math.cos(angle) * distance,
        y: char.position.y + Math.sin(angle) * distance,
        z: (Math.random() - 0.5) * 4,
        duration: 1.5,
        ease: 'power2.out'
      });

      gsap.to(char.rotation, {
        x: (Math.random() - 0.5) * Math.PI * 4,
        y: (Math.random() - 0.5) * Math.PI * 4,
        z: (Math.random() - 0.5) * Math.PI * 4,
        duration: 1.5,
        ease: 'power2.out'
      });

      gsap.to(char, {
        fillOpacity: 0,
        duration: 1.0,
        delay: 0.5,
        onUpdate: () => char.sync()
      });
    });
  }
}

// Usage
const waveText = new WaveTextAnimation('EMBASSY SOLAR', scene, {
  fontSize: 0.5,
  color: 0x00ff88
});
waveText.animateEntrance();

// After entrance, start wave
setTimeout(() => {
  function animate(time) {
    requestAnimationFrame(animate);
    waveText.animateWave(time / 1000);
    renderer.render(scene, camera);
  }
  animate(0);
}, 2000);
```

### Example 3: Text-to-Particles Dissolve

```javascript
import * as THREE from 'three';
import { FontLoader } from 'three/addons/loaders/FontLoader.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';

class TextParticleDissolve {
  constructor(text, font, scene) {
    // Create text geometry to sample particle positions from
    const textGeo = new TextGeometry(text, {
      font,
      size: 1,
      depth: 0.1,
      curveSegments: 8,
      bevelEnabled: false
    });
    textGeo.center();

    // Sample positions from text geometry surface
    const posAttr = textGeo.getAttribute('position');
    const particleCount = posAttr.count;

    // Create particle system
    const particleGeo = new THREE.BufferGeometry();
    const positions = new Float32Array(particleCount * 3);
    const originals = new Float32Array(particleCount * 3);
    const velocities = new Float32Array(particleCount * 3);
    const randomness = new Float32Array(particleCount);

    for (let i = 0; i < particleCount; i++) {
      const x = posAttr.getX(i);
      const y = posAttr.getY(i);
      const z = posAttr.getZ(i);

      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;

      originals[i * 3] = x;
      originals[i * 3 + 1] = y;
      originals[i * 3 + 2] = z;

      velocities[i * 3] = (Math.random() - 0.5) * 0.02;
      velocities[i * 3 + 1] = Math.random() * 0.02;
      velocities[i * 3 + 2] = (Math.random() - 0.5) * 0.02;

      randomness[i] = Math.random();
    }

    particleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    particleGeo.setAttribute('aOriginal', new THREE.BufferAttribute(originals, 3));
    particleGeo.setAttribute('aVelocity', new THREE.BufferAttribute(velocities, 3));
    particleGeo.setAttribute('aRandom', new THREE.BufferAttribute(randomness, 1));

    // Shader material for particles
    const particleMat = new THREE.ShaderMaterial({
      vertexShader: `
        attribute vec3 aOriginal;
        attribute vec3 aVelocity;
        attribute float aRandom;
        uniform float uProgress;
        uniform float uTime;
        varying float vAlpha;

        void main() {
          vec3 pos = mix(aOriginal, aOriginal + aVelocity * 100.0, uProgress);

          // Add turbulence
          pos.x += sin(uTime * 2.0 + aRandom * 6.28) * uProgress * 0.5;
          pos.y += cos(uTime * 1.5 + aRandom * 6.28) * uProgress * 0.3;
          pos.y += uProgress * aRandom * 2.0; // gravity-like drift upward

          vAlpha = 1.0 - uProgress;

          vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
          gl_PointSize = (3.0 - uProgress * 2.0) * (300.0 / -mvPosition.z);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        varying float vAlpha;
        uniform vec3 uColor;

        void main() {
          // Circle shape
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5) discard;

          float strength = 1.0 - smoothstep(0.0, 0.5, d);
          gl_FragColor = vec4(uColor, strength * vAlpha);
        }
      `,
      uniforms: {
        uProgress: { value: 0 },
        uTime: { value: 0 },
        uColor: { value: new THREE.Color(0x00aaff) }
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    this.particles = new THREE.Points(particleGeo, particleMat);
    scene.add(this.particles);
    this.isDissolving = false;
    this.dissolveStart = 0;
    this.dissolveDuration = 3000;

    textGeo.dispose();
  }

  startDissolve() {
    this.isDissolving = true;
    this.dissolveStart = performance.now();
  }

  update(now) {
    this.particles.material.uniforms.uTime.value = now / 1000;

    if (this.isDissolving) {
      const elapsed = now - this.dissolveStart;
      const progress = Math.min(elapsed / this.dissolveDuration, 1);
      this.particles.material.uniforms.uProgress.value =
        progress * progress; // ease in
    }
  }
}

// Usage
const fontLoader = new FontLoader();
fontLoader.load('/fonts/helvetiker_bold.typeface.json', (font) => {
  const dissolve = new TextParticleDissolve('ENERGY', font, scene);

  // Start dissolve after 2 seconds
  setTimeout(() => dissolve.startDissolve(), 2000);

  function animate() {
    requestAnimationFrame(animate);
    dissolve.update(performance.now());
    renderer.render(scene, camera);
  }
  animate();
});
```

## Best Practices

1. **Decompose text into characters up front.** Pre-split text into individual renderable units before starting animation. Trying to decompose during animation leads to layout issues and sync problems.

2. **Store original positions in userData.** Always keep the rest-state position accessible so animations can interpolate from or return to it.

3. **Use GSAP for complex timeline orchestration.** When sequencing multiple animation phases (entrance, hold, transition, exit), GSAP timelines are far more manageable than manual time tracking.

4. **Prefer troika-three-text for character-level animation.** It is lighter than TextGeometry and each character is a separate object by design when decomposed, making individual animation straightforward.

5. **Use requestAnimationFrame time, not Date.now().** The `time` parameter from requestAnimationFrame or `performance.now()` is monotonic and unaffected by system clock changes.

6. **Pre-compute animation parameters.** Calculate random values, target positions, and delay times once during initialization rather than every frame.

7. **Use shaders for large-scale per-pixel effects.** When you need to distort every pixel of text (wave, glitch, dissolve), a custom shader is far more efficient than animating individual character objects.

## Common Pitfalls

1. **Calling sync() every frame on troika text.** The `sync()` method triggers worker communication and SDF generation. Only call it when text content or layout properties change, not on every frame for position/rotation changes.

2. **Not accounting for character width variation.** Letters have different widths. Using a fixed character width for positioning produces uneven spacing, especially for proportional fonts.

3. **Garbage collection spikes from creating/destroying text.** Creating new Text or TextGeometry objects per frame causes GC pressure. Reuse objects and change their properties instead.

4. **Forgetting to handle spaces.** Spaces have no visual representation but still need to contribute to the position offset. Skip creating objects for spaces but still advance the cursor.

5. **Z-fighting between overlapping text effects.** When layering multiple text effects (outline behind fill, glow behind text), use `depthWrite: false` and `renderOrder` to control draw order.

6. **Animating too many individual characters.** Hundreds of separate Text objects each with their own material and draw call will tank performance. For large character counts, use instancing or particle systems.

## Performance Considerations

- **Character count directly impacts draw calls.** Each troika Text object is one draw call. For 50+ animated characters, consider merging into a particle system or using instanced geometry.

- **GSAP performs well for moderate character counts.** GSAP can efficiently animate hundreds of properties per frame with minimal overhead. For thousands of particles, switch to shader-based animation.

- **Use `Object3D.visible = false` instead of removing/adding to scene.** Toggling visibility avoids scene graph mutation costs.

- **TextGeometry particle dissolve is memory-intensive.** Sampling thousands of points from text geometry creates large attribute buffers. Use `Float32Array` and typed arrays for efficiency.

- **Shader-based kinetic effects are the most performant.** A single mesh with a distortion shader can animate millions of pixels of text with zero JavaScript animation overhead per frame.

- **Profile with `renderer.info`.** Check `renderer.info.render.calls` and `renderer.info.render.triangles` to ensure your kinetic text is not exceeding your performance budget.

## References

- [Kinetic Typography with Three.js (Codrops)](https://tympanus.net/codrops/2020/06/02/kinetic-typography-with-three-js/)
- [Animating Letters with Shaders (Codrops)](https://tympanus.net/codrops/2025/03/24/animating-letters-with-shaders-interactive-text-effect-with-three-js-glsl/)
- [3D Typing Effects (Codrops)](https://tympanus.net/codrops/2022/11/08/3d-typing-effects-with-three-js/)
- [Interactive Text Destruction with WebGPU (Codrops)](https://tympanus.net/codrops/2025/07/22/interactive-text-destruction-with-three-js-webgpu-and-tsl/)
- [GSAP + Three.js Animations](https://spin.atomicobject.com/animations-threejs-gsap/)
- [GSAP Documentation](https://gsap.com/docs/v3/)

## Related Topics

- [Troika Text](./troika-text.md) - Base text rendering for character decomposition
- [SDF Text Rendering](./sdf-text-rendering.md) - Shader techniques for text effects
- [Text Geometry and Extrusion](./text-geometry-and-extrusion.md) - 3D mesh text for particle source
- [Animation Systems](../11-animation-systems/) - Broader animation patterns
- [Particle Systems and VFX](../16-particle-systems-and-vfx/) - Particle techniques for text dissolve effects
