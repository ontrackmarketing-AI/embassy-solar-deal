/**
 * saudiEmbassy3D.js - Entry point for the Saudi Embassy 3D solar viewer.
 * Fetches geometry data, initializes the Three.js scene, and wires up the HUD.
 */

import { SceneManager } from './three/sceneManager.js';
import { initUI } from './three/uiControls.js';

const ENDPOINT = '/api/3d-data/saudi';

document.addEventListener('DOMContentLoaded', async () => {
  const loadingOverlay = document.getElementById('loading-overlay');
  const loadingText = document.getElementById('loading-text');
  const canvas = document.getElementById('viewer-canvas');

  try {
    // --- Fetch geometry + panel data ---
    loadingText.textContent = 'Fetching building data\u2026';
    const response = await fetch(ENDPOINT);

    if (!response.ok) {
      throw new Error(`Server returned ${response.status}: ${response.statusText}`);
    }

    const data = await response.json();

    // --- Initialize Three.js scene ---
    loadingText.textContent = 'Building 3D scene\u2026';
    const sceneManager = new SceneManager();
    const panelStats = await sceneManager.init(canvas, data.geometry);

    // Expose for Puppeteer PDF capture
    window.sceneManager = sceneManager;

    // --- Wire up HUD controls ---
    loadingText.textContent = 'Preparing interface\u2026';
    initUI(document.body, sceneManager, panelStats);

    // --- Hide loading overlay with fade ---
    loadingOverlay.classList.add('hidden');
    loadingOverlay.addEventListener('transitionend', () => {
      loadingOverlay.style.display = 'none';
    }, { once: true });

  } catch (err) {
    console.error('3D Viewer initialization failed:', err);
    loadingText.innerHTML =
      '<i class="fas fa-exclamation-triangle" style="color:var(--solar-gold);font-size:1.5rem;margin-bottom:8px;display:block;"></i>' +
      'Failed to load 3D visualization.<br>' +
      '<span style="font-size:0.75rem;opacity:0.6;">' + escapeHtml(err.message) + '</span>';
  }
});

/** Escape HTML entities to prevent XSS when displaying error messages. */
function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}
