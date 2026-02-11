/**
 * Screenshot capture for 3D viewer
 * Works both client-side (download) and with Puppeteer (programmatic)
 */

export function captureScreenshot(renderer, filename = 'saudi-embassy-solar-3d.png') {
  try {
    const dataURL = renderer.domElement.toDataURL('image/png');
    const link = document.createElement('a');
    link.href = dataURL;
    link.download = filename;
    link.click();
    return dataURL;
  } catch (e) {
    console.error('Screenshot capture failed:', e);
    return null;
  }
}

// For Puppeteer: returns base64 PNG data without triggering download
export function captureBase64(renderer) {
  try {
    return renderer.domElement.toDataURL('image/png');
  } catch (e) {
    console.error('Base64 capture failed:', e);
    return null;
  }
}
