/**
 * SceneManager - Main orchestrator for the 3D UAE Embassy solar visualization
 * Creates and coordinates scene, camera, renderer, controls, and all sub-modules
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createMaterials } from './materials.js';
import { createBuilding } from './buildingGeometry.js';
import { createPanelArray, calculatePanelPositions, getPanelStats } from './panelPlacement3D.js';
import { createLighting } from './lighting.js';
import { createEnvironment } from './environment.js';
import { PRESETS, animateCamera } from './cameraPresets.js';
import { captureScreenshot as captureImg, captureBase64 } from './captureImage.js';

export class SceneManager {
  constructor() {
    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.controls = null;
    this.container = null;
    this.panelGroup = null;
    this.panelsVisible = true;
    this.currentPreset = 'isometric';
    this.animationId = null;
    this.panelStats = null;
    this._boundResize = this._onResize.bind(this);
  }

  /**
   * Initialize the full 3D scene
   * @param {HTMLElement} container - DOM element to mount the renderer in
   * @param {Object} geometryData - Building geometry descriptor
   * @returns {Object} panelStats - { panelCount, capacityKw, coverageArea, annualProductionKwh }
   */
  async init(container, geometryData) {
    this.container = container;
    const w = window.innerWidth;
    const h = window.innerHeight;

    // Renderer - use existing canvas element directly
    this.renderer = new THREE.WebGLRenderer({
      canvas: container,
      antialias: true,
      preserveDrawingBuffer: true,
      alpha: false
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(w, h);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    // Scene
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x87ceeb);

    // Camera
    const aspect = w / h;
    this.camera = new THREE.PerspectiveCamera(45, aspect, 1, 2000);

    // OrbitControls
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 30;
    this.controls.maxDistance = 600;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.05; // prevent going below ground
    this.controls.target.set(73, 10, 44);

    // Materials
    const materials = await createMaterials();

    // Building
    const buildingGroup = createBuilding(geometryData, materials);
    this.scene.add(buildingGroup);

    // Environment
    const envGroup = createEnvironment(geometryData, materials);
    this.scene.add(envGroup);

    // Panels
    const panelPositions = calculatePanelPositions(geometryData);
    this.panelStats = getPanelStats(panelPositions);
    this.panelGroup = createPanelArray(panelPositions, materials);
    this.scene.add(this.panelGroup);

    // Lighting
    this.lighting = createLighting(this.scene);

    // Set default camera (isometric)
    this.setCameraPreset('isometric', false);

    // Resize handler
    window.addEventListener('resize', this._boundResize);

    // Start render loop
    this._animate();

    return this.panelStats;
  }

  /**
   * Transition camera to a named preset
   * @param {string} presetName - Key from PRESETS (e.g. 'aerial', 'isometric')
   * @param {boolean} animate - Whether to animate the transition (default true)
   */
  setCameraPreset(presetName, animate = true) {
    const preset = PRESETS[presetName];
    if (!preset) {
      console.warn(`Unknown camera preset: ${presetName}`);
      return;
    }

    this.currentPreset = presetName;

    if (animate) {
      animateCamera(this.camera, this.controls, preset, 1200);
    } else {
      this.camera.position.copy(preset.position);
      this.controls.target.copy(preset.target);
      this.controls.update();
    }
  }

  /**
   * Toggle solar panel visibility (before/after comparison)
   * @param {boolean} visible - Show or hide panels
   */
  togglePanels(visible) {
    if (!this.panelGroup) return;
    this.panelsVisible = visible;
    this.panelGroup.visible = visible;
  }

  /**
   * Capture a screenshot and trigger browser download
   * @param {string} filename - Download filename
   * @returns {string|null} Data URL of the screenshot
   */
  captureScreenshot(filename) {
    if (!this.renderer) return null;
    // Force a render so the buffer is current
    this.renderer.render(this.scene, this.camera);
    return captureImg(this.renderer, filename);
  }

  /**
   * Get base64 PNG data (for Puppeteer/server-side capture)
   * @returns {string|null} Base64 data URL
   */
  captureBase64() {
    if (!this.renderer) return null;
    this.renderer.render(this.scene, this.camera);
    return captureBase64(this.renderer);
  }

  /**
   * Get available camera presets
   * @returns {Object} PRESETS dictionary
   */
  getPresets() {
    return PRESETS;
  }

  /** Render loop */
  _animate() {
    this.animationId = requestAnimationFrame(() => this._animate());
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }

  /** Handle container/window resize */
  _onResize() {
    if (!this.camera || !this.renderer) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  /** Clean up resources */
  dispose() {
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
      this.animationId = null;
    }
    window.removeEventListener('resize', this._boundResize);

    if (this.controls) {
      this.controls.dispose();
    }
    if (this.renderer) {
      this.renderer.dispose();
      if (this.renderer.domElement && this.renderer.domElement.parentNode) {
        this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
      }
    }

    // Traverse and dispose geometries/materials
    if (this.scene) {
      this.scene.traverse(obj => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          if (Array.isArray(obj.material)) {
            obj.material.forEach(m => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });
    }
  }
}
