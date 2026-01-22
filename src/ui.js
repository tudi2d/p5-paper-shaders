/**
 * UI Logic for p5 Paper Shaders
 */

let layersRef = []; // Reference to the active layers array
let shaderNames = {};
export let activeEditorLayerId = null;

// Callbacks
let onAddLayer = () => {};
let onRemoveLayer = () => {};
let onToggleLayer = () => {};
let onUpdateUniform = () => {};

export function initUI(layers, names, callbacks) {
  layersRef = layers;
  shaderNames = names;
  if (callbacks) {
    onAddLayer = callbacks.onAddLayer || onAddLayer;
    onRemoveLayer = callbacks.onRemoveLayer || onRemoveLayer;
    onToggleLayer = callbacks.onToggleLayer || onToggleLayer;
    onUpdateUniform = callbacks.onUpdateUniform || onUpdateUniform;
  }

  setupAddLayerDropdown();
  setupGlobalHandlers();
  renderUI();
}

export function updateLayers(newLayers) {
  layersRef = newLayers;
  renderUI();
}

function setupGlobalHandlers() {
  // Collapsible Toggle
  const toggle = document.getElementById("ui-toggle");
  const container = document.getElementById("ui-container");
  if (toggle && container) {
    toggle.onclick = () => {
      container.classList.toggle("collapsed");
      toggle.textContent = container.classList.contains("collapsed")
        ? "▲"
        : "▼";
    };
  }

  // Clear Button
  const clearBtn = document.getElementById("clear-btn");
  if (clearBtn) {
    clearBtn.onclick = () => {
      if (window.clearCanvas) window.clearCanvas();
    };
  }

  // Close Editor
  const closeEd = document.getElementById("close-editor-btn");
  if (closeEd) {
    closeEd.onclick = closeEditor;
  }
}

function setupAddLayerDropdown() {
  const sel = document.getElementById("add-layer-select");
  if (!sel) return;

  sel.innerHTML = `<option value="" disabled selected>+ Add Shader Layer</option>`;

  // Sort shader names for better UX
  const sortedIds = Object.keys(shaderNames).sort((a, b) => {
    return shaderNames[a].localeCompare(shaderNames[b]);
  });

  sortedIds.forEach((id) => {
    const opt = document.createElement("option");
    opt.value = id;
    opt.textContent = shaderNames[id];
    sel.appendChild(opt);
  });

  sel.onchange = (e) => {
    if (e.target.value) {
      onAddLayer(e.target.value);
      e.target.value = "";
    }
  };
}

export function renderUI() {
  const list = document.getElementById("layer-list");
  if (!list) return;
  list.innerHTML = "";

  if (layersRef.length === 0) {
    list.innerHTML = `<div style="padding:20px; text-align:center; color:#888; font-size:12px; font-style:italic;">No active layers</div>`;
    return;
  }

  layersRef.forEach((layer, idx) => {
    const el = document.createElement("div");
    el.className = `layer-item ${activeEditorLayerId === layer.id ? "active" : ""}`;
    el.draggable = true;
    el.dataset.id = layer.id;

    // Drag Events
    el.ondragstart = (e) => {
      e.dataTransfer.setData("text/plain", idx);
      e.dataTransfer.effectAllowed = "move";
      el.classList.add("dragging");
    };

    el.ondragend = () => {
      el.classList.remove("dragging");
      document
        .querySelectorAll(".layer-item")
        .forEach((item) => item.classList.remove("drag-over"));
    };

    el.ondragover = (e) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
      el.classList.add("drag-over");
    };

    el.ondragleave = () => {
      el.classList.remove("drag-over");
    };

    el.ondrop = (e) => {
      e.preventDefault();
      const fromIdx = parseInt(e.dataTransfer.getData("text/plain"));
      if (fromIdx !== idx) {
        // We need to reorder the layers in the main app
        // This is a bit tricky since we don't have direct access to modify the array structure in parent
        // But we can trigger a reorder callback if we implemented one.
        // For now, let's just emit a custom event or use a callback mechanism
        // Assuming we pass reordering logic:
        // For simplicity, we can't easily do it without a reorder callback
        // TODO: Implement reorder callback

        // Simplified: Just swap in UI and let main know? No, main drives UI.
        if (callbacks.onReorderLayer) {
          callbacks.onReorderLayer(fromIdx, idx);
        }
      }
    };

    const left = document.createElement("div");
    left.className = "layer-left";

    // Drag Handle
    const handle = document.createElement("span");
    handle.className = "drag-handle";
    handle.innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="5" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="9" cy="19" r="1"/><circle cx="15" cy="5" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="19" r="1"/></svg>`;
    handle.style.cursor = "grab";
    handle.style.marginRight = "8px";
    handle.style.color = "#ccc";

    const tog = document.createElement("input");
    tog.type = "checkbox";
    tog.checked = layer.enabled;
    tog.onchange = () => onToggleLayer(layer.id);

    const lbl = document.createElement("span");
    lbl.textContent = `${idx + 1}. ${shaderNames[layer.shaderId] || layer.shaderId}`;
    lbl.style.cursor = "pointer";
    lbl.style.marginLeft = "8px";
    lbl.onclick = () => openEditor(layer.id);

    left.append(handle, tog, lbl);

    const right = document.createElement("div");
    right.className = "layer-right";

    const editBtn = document.createElement("button");
    editBtn.className = `icon-btn ${activeEditorLayerId === layer.id ? "active-btn" : ""}`;
    editBtn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg>`;
    editBtn.onclick = () => openEditor(layer.id);

    const rmBtn = document.createElement("button");
    rmBtn.className = "icon-btn remove";
    rmBtn.innerHTML = "×";
    rmBtn.onclick = () => onRemoveLayer(layer.id);

    right.append(editBtn, rmBtn);
    el.append(left, right);
    list.appendChild(el);
  });
}

import { UNIFORM_DEFS } from "./uniform-defs.js";

// Make callbacks available for drag-drop
let callbacks = {};
export function setCallbacks(cbs) {
  callbacks = cbs;
}

export function openEditor(id) {
  activeEditorLayerId = id;
  renderUI();

  const layer = layersRef.find((l) => l.id === id);
  if (!layer) return;

  const panel = document.getElementById("editor-panel");
  const content = document.getElementById("editor-content");
  const title = document.getElementById("editor-title");

  title.textContent = `Editing: ${shaderNames[layer.shaderId] || layer.shaderId}`;
  content.innerHTML = "";

  const commonDefs = UNIFORM_DEFS.common || {};
  const specDefs = UNIFORM_DEFS[layer.shaderId] || {};

  const ignoreList = ["u_scale", "u_rotation", "u_offsetX", "u_offsetY"];
  const appendSection = (name, defsToCheck) => {
    let items = [];
    for (const [k, v] of Object.entries(defsToCheck)) {
      if (ignoreList.includes(k)) continue;
      items.push({ k, v });
    }
    if (items.length === 0) return;
    const div = document.createElement("div");
    div.className = "editor-section";
    div.innerHTML = `<h4>${name}</h4>`;
    items.forEach(({ k, v }) => div.appendChild(createControl(layer, k, v)));
    content.appendChild(div);
  };

  appendSection("Common", commonDefs);

  // Custom Controls for Opacity
  const customs = document.createElement("div");
  customs.className = "editor-section";
  customs.innerHTML = `<h4>Blending</h4>`;
  customs.appendChild(
    createControl(layer, "u_opacity", {
      label: "Opacity",
      type: "range",
      min: 0,
      max: 1,
      step: 0.01,
      default: 1.0,
    }),
  );
  content.appendChild(customs);

  appendSection("Parameters", specDefs);
  panel.classList.add("open");
}

export function closeEditor() {
  const panel = document.getElementById("editor-panel");
  if (panel) panel.classList.remove("open");
  activeEditorLayerId = null;
  renderUI();
}

function createControl(layer, name, def) {
  const row = document.createElement("div");
  row.className = "control-row";

  const label = document.createElement("label");
  label.textContent = def.label;
  row.appendChild(label);

  const uniforms = layer.uniforms;
  let val = uniforms[name] ?? def.default;

  if (def.type === "range") {
    const wrapper = document.createElement("div");
    wrapper.className = "range-wrapper";
    const input = document.createElement("input");
    input.type = "range";
    input.min = def.min;
    input.max = def.max;
    input.step = def.step;
    input.value = val;
    const disp = document.createElement("span");
    disp.className = "value-display";
    disp.textContent = Number(val).toFixed(2);
    input.oninput = () => {
      const v = parseFloat(input.value);
      uniforms[name] = v;
      disp.textContent = v.toFixed(2);
      onUpdateUniform(); // Notify change
    };
    wrapper.append(input, disp);
    row.appendChild(wrapper);
  } else if (def.type === "color") {
    const wrapper = document.createElement("div");
    wrapper.className = "color-wrapper";
    const input = document.createElement("input");
    input.type = "color";
    input.value = rgbaToHex(val);
    input.oninput = () => {
      uniforms[name] = hexToRgba(input.value);
      onUpdateUniform();
    };
    wrapper.appendChild(input);
    row.appendChild(wrapper);
    wrapper.appendChild(input);
    row.appendChild(wrapper);
  } else if (def.type === "colors") {
    // Multi-color picker
    const wrapper = document.createElement("div");
    wrapper.className = "colors-wrapper";
    wrapper.style.display = "flex";
    wrapper.style.flexWrap = "wrap";
    wrapper.style.gap = "4px";

    // Ensure val is an array of colors
    if (!Array.isArray(val) || !Array.isArray(val[0])) val = def.default;

    // We render as many pickers as there are colors in current val
    val.forEach((color, idx) => {
      const input = document.createElement("input");
      input.type = "color";
      input.value = rgbaToHex(color);
      input.style.width = "24px";
      input.style.height = "24px";
      input.style.border = "none";
      input.style.padding = "0";
      input.style.cursor = "pointer";

      input.oninput = () => {
        const newColor = hexToRgba(input.value);
        // Mutate the specific color in the array
        val[idx] = newColor;
        onUpdateUniform();
      };
      wrapper.appendChild(input);
    });
    row.appendChild(wrapper);
  } else if (def.type === "bool") {
    const input = document.createElement("input");
    input.type = "checkbox";
    input.checked = val;
    input.onchange = () => {
      uniforms[name] = input.checked;
      onUpdateUniform();
    };
    row.appendChild(input);
  } else if (def.type === "select") {
    const sel = document.createElement("select");
    def.options.forEach(([optLabel, optVal]) => {
      const opt = document.createElement("option");
      opt.value = optVal;
      opt.textContent = optLabel;
      opt.selected = optVal == val;
      sel.appendChild(opt);
    });
    sel.onchange = () => {
      uniforms[name] = parseFloat(sel.value);
      onUpdateUniform();
    };
    row.appendChild(sel);
  }
  return row;
}

function rgbaToHex(rgba) {
  if (!rgba) return "#000000";
  const toHex = (n) => {
    const h = Math.round(Math.max(0, Math.min(1, n)) * 255).toString(16);
    return h.length === 1 ? "0" + h : h;
  };
  return `#${toHex(rgba[0])}${toHex(rgba[1])}${toHex(rgba[2])}`;
}

function hexToRgba(hex) {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  return [r, g, b, 1];
}
