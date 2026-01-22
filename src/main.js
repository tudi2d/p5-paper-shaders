import p5 from "p5";
import {
  paperShaders,
  vertexShaderSource,
  setCommonUniforms,
} from "./paper-shader-adapter.js";
import { UNIFORM_DEFS } from "./uniform-defs.js";
import * as UI from "./ui.js";

// --- CONFIGURATION ---
const ALLOWED_SHADERS = Object.keys(paperShaders);

const SHADER_NAMES = {};
Object.entries(paperShaders).forEach(([key, val]) => {
  SHADER_NAMES[key] = val.displayName + (val.requiresImage ? " 🖼️" : "");
});

const DEFAULT_TRANSFORMS = {
  u_scale: 1,
  u_rotation: 0,
  u_offsetX: 0,
  u_offsetY: 0,
};

// --- GLOBAL STATE ---
let layers = [];
let nextLayerId = 1;

// --- STATE MANAGEMENT ---
function addLayer(shaderId) {
  try {
    const id = nextLayerId++;
    const defs = getShaderDefaults(shaderId);
    layers.push({ id, shaderId, uniforms: defs, enabled: true });
    UI.updateLayers(layers);
  } catch (e) {
    console.error("Add layer failed", e);
  }
}

function removeLayer(id) {
  layers = layers.filter((l) => l.id !== id);
  if (UI.activeEditorLayerId === id) UI.closeEditor();
  UI.updateLayers(layers);
}

function toggleLayer(id) {
  const l = layers.find((l) => l.id === id);
  if (l) {
    l.enabled = !l.enabled;
    UI.updateLayers(layers);
  }
}

function reorderLayer(fromIdx, toIdx) {
  const item = layers.splice(fromIdx, 1)[0];
  layers.splice(toIdx, 0, item);
  UI.updateLayers(layers);
}

// Map UI callbacks
const uiCallbacks = {
  onAddLayer: addLayer,
  onRemoveLayer: removeLayer,
  onToggleLayer: toggleLayer,
  onReorderLayer: reorderLayer,
  onUpdateUniform: () => {}, // Nothing special needed, object is mutated in place
};

// --- P5 SKETCH DEFINITION ---
const sketch = (p) => {
  let drawingLayer;
  let pingPongA;
  let pingPongB;
  let passBuffer;
  let recentPoints = [];
  let isDrawingCurve = false;

  // Responsive Constants
  const PREFERRED_WIDTH = 1000;
  const PREFERRED_HEIGHT = 600;
  const MARGIN_MOBILE_SIDE = 16;
  const MARGIN_MOBILE_TOP = 200; // Actually used for top AND bottom buffer

  // Calculated geometry
  let canvasX = 0;
  let canvasY = 0;

  p.setup = () => {
    // 1. Calculate Size
    const { w, h, x, y } = calculateCanvasGeometry();
    canvasX = x;
    canvasY = y;

    const canvas = p.createCanvas(w, h, p.WEBGL);
    canvas.position(x, y);
    canvas.style("display", "block");
    canvas.style("box-shadow", "0 0 40px rgba(0,0,0,0.1)");
    canvas.style("border-radius", "4px");
    canvas.style("background", "white");

    p.pixelDensity(1);
    p.noStroke();

    if (p.elt) p.elt.oncontextmenu = () => false;

    // 2. Drawing Layer (2D)
    drawingLayer = p.createGraphics(w, h);
    drawingLayer.pixelDensity(1);
    drawingLayer.clear();
    drawingLayer.stroke(0);
    drawingLayer.strokeWeight(15);
    drawingLayer.strokeCap(p.ROUND);
    drawingLayer.strokeJoin(p.ROUND);

    // 3. Buffers
    pingPongA = p.createGraphics(w, h, p.WEBGL);
    pingPongA.pixelDensity(1);
    pingPongB = p.createGraphics(w, h, p.WEBGL);
    pingPongB.pixelDensity(1);
    passBuffer = p.createGraphics(w, h, p.WEBGL);
    passBuffer.pixelDensity(1);

    // Internal Helper
    p._clearDrawing = () => {
      if (drawingLayer) {
        drawingLayer.clear();
        // Reset buffers too
        pingPongA.clear();
        pingPongB.clear();
      }
    };

    // Wire up global clean
    window.clearCanvas = p._clearDrawing;

    // Initialize UI
    UI.initUI(layers, SHADER_NAMES, uiCallbacks);
    UI.setCallbacks(uiCallbacks);
  };

  function calculateCanvasGeometry() {
    const sw = window.innerWidth;
    const sh = window.innerHeight;

    // Check if we can fit 1000x600 with some margin?
    // Actually the requirement is:
    // "Make the canvas width 1000, height 600 & if screen is smaller make it full width (16 margin to the sides) & full height with 200 margin top and bottom."

    const targetW = 1000;
    const targetH = 600;

    const fitsWidth = sw >= targetW + MARGIN_MOBILE_SIDE * 2;
    const fitsHeight = sh >= targetH + MARGIN_MOBILE_TOP; // Relaxed check

    if (fitsWidth && fitsHeight) {
      // Desktop centered
      return {
        w: targetW,
        h: targetH,
        x: (sw - targetW) / 2,
        y: (sh - targetH) / 2,
      };
    } else {
      // Mobile / Small Screen
      const w = sw - MARGIN_MOBILE_SIDE * 2;
      // "full height with 200 margin top and bottom" -> total 400 margin? Or 200 total?
      // Interpreting as: Margin Top 200, Margin Bottom 200 results in height = sh - 400.
      // IF that results in too small canvas, maybe clamp min height?
      // Let's assume sh - 400. If negative, clamp to something small or full height.
      let h = sh - 400;
      if (h < 300) h = sh - 100; // Fallback for very small screens

      return {
        w: w,
        h: h,
        x: MARGIN_MOBILE_SIDE,
        y: 200, // Margin Top
      };
    }
  }

  p.draw = () => {
    // --- INPUT HANDLING (DRAWING) ---
    // Mouse coords are relative to canvas element in p5 generally (0,0 is top left of canvas)
    // BUT in WEBGL mode (0,0) is center. Wait, p.mouseX/Y are relative to top-left of canvas.
    // However, if we position canvas with .position(), let's verify.

    // Input handling logic from simple_water.js was expecting absolute screen coords and mapping.
    // Here we use p.mouseX, p.mouseY which are relative to the canvas element.

    const mx = p.mouseX;
    const my = p.mouseY;
    const isMousePressed = p.mouseIsPressed;

    // Hit testing UI is handled by CSS mostly, but we want to prevent drawing if hovering UI?
    // In p5, mouseX/Y updates even over HTML elements.
    // Let's check if we are over UI.
    const uiContainer = document.getElementById("ui-container");
    const editorPanel = document.getElementById("editor-panel");

    // We need CLIENT coordinates for hit testing HTML elements
    // ClientX = canvasX + mx
    // ClientY = canvasY + my
    const clientX = canvasX + mx;
    const clientY = canvasY + my;

    let hittingUI = false;
    if (
      uiContainer &&
      uiContainer.contains(document.elementFromPoint(clientX, clientY))
    )
      hittingUI = true;
    if (
      editorPanel &&
      editorPanel.contains(document.elementFromPoint(clientX, clientY))
    )
      hittingUI = true;

    // Also check if clear button
    const clearBtn = document.getElementById("clear-top-right");
    if (
      clearBtn &&
      clearBtn.contains(document.elementFromPoint(clientX, clientY))
    )
      hittingUI = true;

    const inCanvas = mx >= 0 && mx <= p.width && my >= 0 && my <= p.height;

    if (isMousePressed && !hittingUI && inCanvas) {
      drawingLayer.push();
      // 2D drawing layer coordinate system: (0,0) is top-left default.
      drawingLayer.stroke(0);
      drawingLayer.strokeWeight(15);

      const pVector = p.createVector(mx, my);

      if (
        recentPoints.length === 0 ||
        pVector.dist(recentPoints[recentPoints.length - 1]) > 2
      ) {
        recentPoints.push(pVector);

        if (recentPoints.length === 1) {
          drawingLayer.point(pVector.x, pVector.y);
          isDrawingCurve = false;
        }

        if (recentPoints.length >= 3) {
          const len = recentPoints.length;
          const p1 = recentPoints[len - 3];
          const p2 = recentPoints[len - 2];
          const p3 = recentPoints[len - 1];

          const mid1x = (p1.x + p2.x) / 2;
          const mid1y = (p1.y + p2.y) / 2;
          const mid2x = (p2.x + p3.x) / 2;
          const mid2y = (p2.y + p3.y) / 2;

          if (!isDrawingCurve) {
            drawingLayer.line(p1.x, p1.y, mid1x, mid1y);
            isDrawingCurve = true;
          }

          drawingLayer.noFill();
          drawingLayer.bezier(
            mid1x,
            mid1y,
            mid1x + (2 / 3) * (p2.x - mid1x),
            mid1y + (2 / 3) * (p2.y - mid1y),
            mid2x + (2 / 3) * (p2.x - mid2x),
            mid2y + (2 / 3) * (p2.y - mid2y),
            mid2x,
            mid2y,
          );
        }
      }
      drawingLayer.pop();
    } else {
      // Flush
      if (recentPoints.length >= 2) {
        const p1 = recentPoints[recentPoints.length - 2];
        const p2 = recentPoints[recentPoints.length - 1];
        const midx = (p1.x + p2.x) / 2;
        const midy = (p1.y + p2.y) / 2;
        if (!isDrawingCurve) drawingLayer.line(p1.x, p1.y, midx, midy);
        drawingLayer.line(midx, midy, p2.x, p2.y);
      }
      recentPoints = [];
      isDrawingCurve = false;
    }

    // --- RENDER PIPELINE ---
    const activeLayers = layers.filter((l) => l.enabled);
    const time = p.millis() / 1000;

    p.clear();

    if (activeLayers.length === 0) {
      p.push();
      p.resetShader();
      p.imageMode(p.CENTER);
      p.image(drawingLayer, 0, 0, p.width, p.height);
      p.pop();
      return;
    }

    // Ping Pong Logic
    pingPongA.push();
    pingPongA.clear();
    pingPongA.imageMode(p.CENTER);
    pingPongA.image(drawingLayer, 0, 0, pingPongA.width, pingPongA.height);
    pingPongA.pop();

    let source = pingPongA;
    let dest = pingPongB;

    activeLayers.forEach((layer) => {
      // 1. Render Shader to 'passBuffer'
      renderShaderPass(passBuffer, layer, source, time);

      // 2. Blend 'passBuffer' into 'dest'
      dest.push();
      dest.clear();
      dest.imageMode(p.CENTER);

      // Draw previous state (Source)
      dest.image(source, 0, 0, dest.width, dest.height);

      // Draw new layer (Pass) with Opacity
      const opacity = layer.uniforms.u_opacity ?? 1.0;

      dest.tint(255, opacity * 255);
      dest.image(passBuffer, 0, 0, dest.width, dest.height);
      dest.noTint();
      dest.pop();

      // Swap
      source = dest;
      dest = dest === pingPongA ? pingPongB : pingPongA;
    });

    // Final render to screen
    p.push();
    p.resetShader();
    p.imageMode(p.CENTER);
    p.image(source, 0, 0, p.width, p.height);
    p.pop();
  };

  p.windowResized = () => {
    const { w, h, x, y } = calculateCanvasGeometry();
    canvasX = x;
    canvasY = y;

    p.resizeCanvas(w, h);
    p.canvas.style.left = x + "px";
    p.canvas.style.top = y + "px";

    // Recreate Draw Layer
    const newDrawing = p.createGraphics(w, h);
    newDrawing.pixelDensity(1);
    newDrawing.clear();

    // Copy old content
    newDrawing.imageMode(p.CORNER);
    if (drawingLayer) {
      newDrawing.image(drawingLayer, 0, 0, w, h); // Stretch to fit
      drawingLayer.remove(); // Cleanup old layer
    }

    newDrawing.stroke(0);
    newDrawing.strokeWeight(15);
    newDrawing.strokeCap(p.ROUND);
    newDrawing.strokeJoin(p.ROUND);
    drawingLayer = newDrawing;

    // Resizing buffers - cleanup old ones
    if (pingPongA) pingPongA.remove();
    if (pingPongB) pingPongB.remove();
    if (passBuffer) passBuffer.remove();

    pingPongA = p.createGraphics(w, h, p.WEBGL);
    pingPongA.pixelDensity(1);
    pingPongB = p.createGraphics(w, h, p.WEBGL);
    pingPongB.pixelDensity(1);
    passBuffer = p.createGraphics(w, h, p.WEBGL);
    passBuffer.pixelDensity(1);

    p._pShaderCache = {};
  };

  function renderShaderPass(context, layer, sourceImage, time) {
    if (!context._pShaderCache) context._pShaderCache = {};

    let shader = context._pShaderCache[layer.shaderId];
    if (!shader) {
      const sData = paperShaders[layer.shaderId];
      if (!sData) return;
      shader = context.createShader(vertexShaderSource, sData.fragmentShader);
      context._pShaderCache[layer.shaderId] = shader;
    }

    context.shader(shader);

    const w = context.width;
    const h = context.height;

    setCommonUniforms(shader, {
      time,
      resolution: [w, h],
      imageAspectRatio: w / h,
      ...DEFAULT_TRANSFORMS,
    });

    shader.setUniform("u_image", sourceImage);
    try {
      shader.setUniform("u_texture", sourceImage);
    } catch (e) {}
    try {
      shader.setUniform("u_imageTexture", sourceImage);
    } catch (e) {}
    try {
      shader.setUniform("u_isImage", true);
    } catch (e) {}

    const margins = [
      "u_marginLeft",
      "u_marginRight",
      "u_marginTop",
      "u_marginBottom",
    ];
    margins.forEach((m) => {
      try {
        shader.setUniform(m, 0);
      } catch (e) {}
    });
    try {
      shader.setUniform("u_shape", 0);
    } catch (e) {}

    for (const [key, val] of Object.entries(layer.uniforms)) {
      if (key === "u_opacity") continue;
      try {
        if (Array.isArray(val) && val.length > 0 && Array.isArray(val[0])) {
          shader.setUniform(key, val.flat());
          shader.setUniform("u_colorsCount", val.length);
        } else {
          shader.setUniform(key, val);
        }
      } catch (e) {}
    }

    context.resetMatrix();
    context.quad(-1, -1, 1, -1, 1, 1, -1, 1);
  }
};

new p5(sketch);

function getShaderDefaults(id) {
  const defs = {};
  defs.u_opacity = 1.0;
  defs.u_colors = [
    0.95, 0.4, 0.3, 1, 0.3, 0.7, 0.95, 1, 0.2, 0.95, 0.6, 1, 0.95, 0.8, 0.2, 1,
    0.8, 0.3, 0.9, 1,
  ];
  defs.u_colorsCount = 5;

  if (!UNIFORM_DEFS) return defs;
  const common = UNIFORM_DEFS.common || {};
  for (const [k, v] of Object.entries(common)) {
    if (!DEFAULT_TRANSFORMS.hasOwnProperty(k)) defs[k] = v.default;
  }
  const specific = UNIFORM_DEFS[id] || {};
  for (const [k, v] of Object.entries(specific)) {
    defs[k] = v.default;
  }
  return defs;
}
