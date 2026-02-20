# SDF Text Rendering in Three.js
> Category: 20 - Text and Typography | Difficulty: Advanced | Three.js r170+

## Overview

Signed Distance Field (SDF) text rendering is a GPU-accelerated technique for displaying resolution-independent text in WebGL. Instead of storing pixel colors, an SDF texture encodes the distance from each texel to the nearest edge of a glyph. The GPU fragment shader then uses this distance value to determine whether a pixel is inside or outside the character, producing crisp edges at any zoom level without increasing texture resolution.

Multi-channel Signed Distance Fields (MSDF) extend this concept by encoding distance information across the red, green, and blue channels independently. This preserves sharp corners that single-channel SDF tends to round off. MSDF is generally the preferred format for production use because it delivers higher fidelity at smaller texture atlas sizes.

Understanding SDF text rendering is valuable even if you use a library like troika-three-text, because the underlying technique determines your options for effects like glow, outlines, drop shadows, and custom shader modifications. This knowledge lets you build custom text rendering pipelines when libraries do not meet your needs.

## Prerequisites

- Understanding of Three.js ShaderMaterial and custom shaders
- Basic GLSL knowledge (uniforms, varyings, fragment shader operations)
- Familiarity with texture atlases and UV mapping
- Understanding of alpha testing and blending in WebGL
- Knowledge of how fonts are structured (glyphs, metrics, kerning)

## Core Concepts

### How SDF Works

In a standard SDF texture, each pixel stores a normalized distance value:
- Values above 0.5 are inside the glyph (positive distance from edge)
- Values below 0.5 are outside the glyph (negative distance from edge)
- Exactly 0.5 represents the glyph edge

The fragment shader applies a threshold (typically `step()` or `smoothstep()`) to this distance to produce a hard or anti-aliased edge:

```glsl
// Hard edge
float alpha = step(0.5, sdfValue);

// Anti-aliased edge using screen-space derivatives
float edgeWidth = fwidth(sdfValue);
float alpha = smoothstep(0.5 - edgeWidth, 0.5 + edgeWidth, sdfValue);
```

Because the distance field is smooth and continuous, bilinear texture filtering produces correct results even when the texture is magnified far beyond its native resolution.

### SDF vs MSDF vs MTSDF

**Single-channel SDF** stores one distance value per texel. Simple to generate and use, but corners become rounded at high magnification because a single channel cannot represent sharp intersections.

**Multi-channel SDF (MSDF)** uses three channels (RGB) that each encode distance to different edge segments. The median of the three channels produces a distance that preserves sharp corners:

```glsl
float median(float r, float g, float b) {
    return max(min(r, g), min(max(r, g), b));
}

vec3 msdf = texture2D(uMsdfTexture, vUv).rgb;
float sd = median(msdf.r, msdf.g, msdf.b);
float alpha = smoothstep(0.5 - fwidth(sd), 0.5 + fwidth(sd), sd);
```

**Multi-channel + True SDF (MTSDF)** adds a fourth channel (alpha) containing a true SDF, useful for effects that need both sharp rendering and smooth distance information (like glow behind sharp text).

### Generating SDF Font Atlases

There are several tools for generating SDF/MSDF font atlases:

**msdf-bmfont-xml** (CLI tool):
```bash
npx msdf-bmfont-xml -f json -m 512,512 -s 42 -r 8 -t msdf ./MyFont.ttf
```

This produces:
- A PNG atlas image with MSDF-encoded glyphs
- A JSON file with glyph metrics, kerning pairs, and UV coordinates

**msdf-atlas-gen** (C++ tool by Chlumsky, the SDF technique inventor):
```bash
msdf-atlas-gen -font MyFont.ttf -type msdf -format png -size 42 \
  -pxrange 4 -imageout atlas.png -json atlas.json
```

**Browser-based tools** like msdf-bmfont-web provide a GUI for generating atlases without installing command-line tools.

### Anatomy of a Font Atlas

A font atlas consists of two files:

1. **The texture atlas** (PNG): A single image containing all glyphs laid out in a grid, with each glyph rendered as an SDF/MSDF.

2. **The metrics file** (JSON or FNT): Contains for each glyph:
   - UV coordinates (position in the atlas)
   - Size and offset for proper positioning
   - Advance width (how far to move for the next character)
   - Kerning pairs (spacing adjustments between specific character pairs)

### Building Geometry from Glyphs

Text rendering requires constructing a quad (two triangles) for each glyph, positioned according to the font metrics:

```javascript
function buildTextGeometry(text, fontData, fontSize) {
  const positions = [];
  const uvs = [];
  const indices = [];
  let cursor = 0;
  const scale = fontSize / fontData.info.size;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const glyph = fontData.chars.find(c => c.char === char);
    if (!glyph) continue;

    const x = cursor + glyph.xoffset * scale;
    const y = -glyph.yoffset * scale;
    const w = glyph.width * scale;
    const h = glyph.height * scale;

    // Quad vertices
    const vi = positions.length / 3;
    positions.push(x, y, 0, x + w, y, 0, x + w, y - h, 0, x, y - h, 0);

    // UV coordinates from atlas
    const u0 = glyph.x / fontData.common.scaleW;
    const v0 = glyph.y / fontData.common.scaleH;
    const u1 = (glyph.x + glyph.width) / fontData.common.scaleW;
    const v1 = (glyph.y + glyph.height) / fontData.common.scaleH;
    uvs.push(u0, 1 - v0, u1, 1 - v0, u1, 1 - v1, u0, 1 - v1);

    // Two triangles per quad
    indices.push(vi, vi + 1, vi + 2, vi, vi + 2, vi + 3);

    cursor += glyph.xadvance * scale;

    // Apply kerning
    if (i < text.length - 1) {
      const kern = fontData.kernings?.find(
        k => k.first === glyph.id && k.second === text.charCodeAt(i + 1)
      );
      if (kern) cursor += kern.amount * scale;
    }
  }

  return { positions, uvs, indices };
}
```

## Complete Code Examples

### Example 1: Custom MSDF Text Renderer

```javascript
import * as THREE from 'three';

// MSDF shader material
const msdfVertexShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const msdfFragmentShader = `
  uniform sampler2D uAtlas;
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec2 vUv;

  float median(float r, float g, float b) {
    return max(min(r, g), min(max(r, g), b));
  }

  void main() {
    vec3 sample = texture2D(uAtlas, vUv).rgb;
    float sd = median(sample.r, sample.g, sample.b);
    float edge = fwidth(sd) * 0.5;
    float alpha = smoothstep(0.5 - edge, 0.5 + edge, sd);
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(uColor, alpha * uOpacity);
  }
`;

class MsdfText extends THREE.Mesh {
  constructor(atlasTexture, fontData) {
    const material = new THREE.ShaderMaterial({
      vertexShader: msdfVertexShader,
      fragmentShader: msdfFragmentShader,
      uniforms: {
        uAtlas: { value: atlasTexture },
        uColor: { value: new THREE.Color(0xffffff) },
        uOpacity: { value: 1.0 }
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide
    });

    super(new THREE.BufferGeometry(), material);
    this._fontData = fontData;
    this._text = '';
  }

  set text(value) {
    this._text = value;
    this._updateGeometry();
  }

  _updateGeometry() {
    const { positions, uvs, indices } = buildTextGeometry(
      this._text, this._fontData, 1.0
    );

    this.geometry.dispose();
    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position',
      new THREE.Float32BufferAttribute(positions, 3));
    this.geometry.setAttribute('uv',
      new THREE.Float32BufferAttribute(uvs, 2));
    this.geometry.setIndex(indices);
  }
}

// Usage
const atlasTexture = new THREE.TextureLoader().load('/fonts/roboto-msdf.png');
atlasTexture.minFilter = THREE.LinearFilter;
atlasTexture.magFilter = THREE.LinearFilter;

const fontDataResponse = await fetch('/fonts/roboto-msdf.json');
const fontData = await fontDataResponse.json();

const label = new MsdfText(atlasTexture, fontData);
label.text = 'MSDF Text Rendering';
label.material.uniforms.uColor.value.set(0x00ff88);
label.scale.setScalar(0.3);
scene.add(label);
```

### Example 2: SDF Text with Glow and Outline Effects

```javascript
const effectFragmentShader = `
  uniform sampler2D uAtlas;
  uniform vec3 uColor;
  uniform vec3 uOutlineColor;
  uniform vec3 uGlowColor;
  uniform float uOutlineWidth;
  uniform float uGlowRadius;
  uniform float uGlowIntensity;
  varying vec2 vUv;

  float median(float r, float g, float b) {
    return max(min(r, g), min(max(r, g), b));
  }

  void main() {
    vec3 sample = texture2D(uAtlas, vUv).rgb;
    float sd = median(sample.r, sample.g, sample.b);
    float edge = fwidth(sd) * 0.5;

    // Core text
    float fillAlpha = smoothstep(0.5 - edge, 0.5 + edge, sd);

    // Outline
    float outlineInner = 0.5 - uOutlineWidth;
    float outlineAlpha = smoothstep(outlineInner - edge, outlineInner + edge, sd);

    // Glow
    float glowOuter = 0.5 - uOutlineWidth - uGlowRadius;
    float glowAlpha = smoothstep(glowOuter, 0.5 - uOutlineWidth, sd) * uGlowIntensity;

    // Composite layers: glow behind outline behind fill
    vec3 color = mix(uGlowColor, uOutlineColor, outlineAlpha);
    color = mix(color, uColor, fillAlpha);
    float alpha = max(max(fillAlpha, outlineAlpha), glowAlpha);

    if (alpha < 0.01) discard;
    gl_FragColor = vec4(color, alpha);
  }
`;

const glowMaterial = new THREE.ShaderMaterial({
  vertexShader: msdfVertexShader,
  fragmentShader: effectFragmentShader,
  uniforms: {
    uAtlas: { value: atlasTexture },
    uColor: { value: new THREE.Color(0xffffff) },
    uOutlineColor: { value: new THREE.Color(0x0044ff) },
    uGlowColor: { value: new THREE.Color(0x0088ff) },
    uOutlineWidth: { value: 0.08 },
    uGlowRadius: { value: 0.15 },
    uGlowIntensity: { value: 0.6 }
  },
  transparent: true,
  depthWrite: false
});
```

### Example 3: Using three-msdf-text-utils

```javascript
import * as THREE from 'three';
import { MSDFTextGeometry, MSDFTextMaterial } from 'three-msdf-text-utils';

// Load atlas and font data
const atlasTexture = new THREE.TextureLoader().load('/fonts/atlas.png');
const response = await fetch('/fonts/atlas-msdf.json');
const fontData = await response.json();

// Create geometry
const geometry = new MSDFTextGeometry({
  text: 'Hello MSDF!',
  font: fontData,
  align: 'center',
  width: 500,
  letterSpacing: 2
});

// Create material with built-in MSDF support
const material = new MSDFTextMaterial();
material.uniforms.uMap.value = atlasTexture;
material.uniforms.uColor.value = new THREE.Color(0x00ff00);

const mesh = new THREE.Mesh(geometry, material);
mesh.scale.set(0.005, -0.005, 0.005); // Flip Y, scale down
mesh.position.set(-1, 0, 0);
scene.add(mesh);
```

## Best Practices

1. **Use MSDF over single-channel SDF** for text rendering. The marginal increase in atlas complexity is worth the dramatically sharper corners, especially for geometric sans-serif fonts.

2. **Generate atlases at an appropriate SDF range.** A pixel range of 4-8 is typical. Larger ranges support thicker outlines and glows but reduce the effective resolution per glyph in the atlas.

3. **Keep atlas textures power-of-two.** Sizes like 512x512 or 1024x1024 are optimal for GPU memory alignment and mipmapping compatibility.

4. **Use `LinearFilter` for SDF textures.** Bilinear filtering is essential for the SDF technique to work. Never use `NearestFilter` on SDF textures.

5. **Pre-generate atlases for known character sets.** If you know which characters you need, generate the atlas at build time rather than runtime to avoid startup latency.

6. **Use `fwidth()` for screen-space anti-aliasing.** This GLSL function computes the rate of change across fragments, giving you perfect anti-aliasing independent of zoom level.

7. **Set `depthWrite: false` and enable `transparent: true`** on SDF text materials to prevent z-fighting artifacts with scene geometry.

## Common Pitfalls

1. **Using NearestFilter on SDF textures.** This produces blocky, pixelated text because the SDF technique relies on smooth interpolation between distance values.

2. **Forgetting to flip UV coordinates.** Many font atlas generators use a top-left origin for the Y axis, while Three.js textures use bottom-left. You may need to invert the V coordinate.

3. **Incorrect pixel range values.** The smoothstep thresholds in your shader must match the pixel range used when generating the atlas. A mismatch causes either blurry or clipped text.

4. **Not accounting for premultiplied alpha.** If your atlas PNG is premultiplied, your shader compositing must handle this correctly or you get dark fringes around glyphs.

5. **Ignoring kerning data.** Without kerning, letter pairs like "AV" or "To" will have visually incorrect spacing. Always apply kerning from the metrics file.

6. **Overdrawing transparent quads.** SDF text quads extend beyond the visible glyph. Disable depth writing and sort draw order to avoid transparency artifacts, or use alpha testing with `discard`.

## Performance Considerations

- **SDF text is extremely GPU-efficient.** A single texture lookup per fragment, no geometry tessellation, and all glyphs share one atlas texture. Thousands of glyphs can render in a single draw call with instancing.

- **Atlas size is the main memory cost.** A 1024x1024 RGBA atlas at 4 bytes per pixel = 4MB of GPU memory. This is typically enough for the full ASCII set plus extended Latin characters.

- **Batch text into fewer draw calls.** If you have many labels with the same font and material, consider merging their geometry into a single BufferGeometry to reduce draw call overhead.

- **Use `discard` in the fragment shader** for pixels with near-zero alpha. This prevents the GPU from performing blending operations on invisible pixels and can improve fill rate.

- **Prefer MSDF over higher-resolution SDF atlases.** An MSDF at 512x512 is sharper than a single-channel SDF at 2048x2048, using 1/16th the memory.

## References

- [MSDF Text Implementation in Three.js (Medium)](https://medium.com/@brianbawuah/from-bitmap-to-vector-implementing-msdf-text-in-three-js-d63b1d6ef6d9)
- [three-msdf-text-utils GitHub](https://github.com/leochocolat/three-msdf-text-utils)
- [SDF Font Basics (Red Blob Games)](https://www.redblobgames.com/x/2403-distance-field-fonts/)
- [WebGL Text Rendering Techniques (CSS-Tricks)](https://css-tricks.com/techniques-for-rendering-text-with-webgl/)
- [msdf-atlas-gen by Chlumsky](https://github.com/Chlumsky/msdf-atlas-gen)
- [Codrops MSDF Dissolve Effect](https://tympanus.net/codrops/2026/01/28/webgpu-gommage-effect-dissolving-msdf-text-into-dust-and-petals-with-three-js-tsl/)

## Related Topics

- [Troika Text](./troika-text.md) - High-level library that uses SDF internally
- [Text Geometry and Extrusion](./text-geometry-and-extrusion.md) - Mesh-based 3D text alternative
- [Kinetic Typography](./kinetic-typography.md) - Animating SDF text for creative effects
- [Custom Shaders and GLSL](../06-custom-shaders-and-glsl/) - Shader fundamentals for custom SDF effects
