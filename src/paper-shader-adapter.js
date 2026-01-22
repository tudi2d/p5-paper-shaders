/**
 * Paper Shaders Adapter for p5.js
 *
 * This utility adapts @paper-design/shaders library for use with p5.js.
 * The paper shaders use WebGL2 (#version 300 es) with specific uniform and
 * varying conventions that need to be adapted for p5.js's shader system.
 */

import * as PaperShaders from "@paper-design/shaders";

/**
 * Simplified fullscreen vertex shader for p5.js
 *
 * This shader fills the entire viewport by using simple UV calculations.
 * All UV outputs are set to fullscreen values so fragment shaders fill the entire area.
 */
const vertexShaderSource = `#version 300 es
precision mediump float;

in vec3 aPosition;

uniform vec2 u_resolution;
uniform float u_pixelRatio;
uniform float u_imageAspectRatio;

// Keep all the uniform declarations even if unused (for compatibility)
uniform float u_originX;
uniform float u_originY;
uniform float u_worldWidth;
uniform float u_worldHeight;
uniform float u_fit;
uniform float u_scale;
uniform float u_rotation;
uniform float u_offsetX;
uniform float u_offsetY;
uniform float u_pxSize;

out vec2 v_objectUV;
out vec2 v_objectBoxSize;
out vec2 v_objectHelperBox;

out vec2 v_responsiveUV;
out vec2 v_responsiveBoxSize;
out vec2 v_responsiveHelperBox;
out vec2 v_responsiveBoxGivenSize;

out vec2 v_patternUV;
out vec2 v_patternBoxSize;
out vec2 v_patternHelperBox;

out vec2 v_imageUV;

void main() {
  gl_Position = vec4(aPosition, 1.0);

  // UV from -0.5 to 0.5 (centered)
  vec2 uv = aPosition.xy * 0.5;

  // Scale UVs based on aspect ratio of resolution
  float aspect = u_resolution.x / u_resolution.y;
  
  // All UVs - scale appropriately for fullscreen coverage
  v_objectUV = uv;
  v_responsiveUV = uv;
  v_responsiveUV.x *= aspect; // Correct for aspect ratio
  v_patternUV = uv * u_resolution * 0.01;

  // Large box sizes to maximize coverage
  float boxSize = max(u_resolution.x, u_resolution.y) * 2.0;
  v_objectBoxSize = vec2(boxSize);
  v_responsiveBoxSize = vec2(boxSize * aspect, boxSize);
  v_responsiveBoxGivenSize = u_resolution;
  v_patternBoxSize = u_resolution;

  // Small helper box values for crisp edges
  v_objectHelperBox = vec2(0.001);
  v_responsiveHelperBox = vec2(0.001);
  v_patternHelperBox = vec2(0.001);

  // Image UV (0-1 mapping with Y flip)
  v_imageUV = uv + 0.5;
  v_imageUV.y = 1.0 - v_imageUV.y;
}`;

/**
 * Shader categories based on their functionality
 */
export const ShaderCategories = {
  GRADIENT: "Gradients",
  NOISE: "Noise & Patterns",
  GEOMETRIC: "Geometric",
  IMAGE_EFFECT: "Image Effects",
  ORGANIC: "Organic & Fluid",
};

/**
 * Metadata for each shader including category and description
 */
const shaderMetadata = {
  meshGradient: {
    category: ShaderCategories.GRADIENT,
    description: "Flowing interplay of color spots with organic distortion",
    requiresImage: false,
  },
  smokeRing: {
    category: ShaderCategories.ORGANIC,
    description: "Radial multi-colored gradient with layered noise",
    requiresImage: false,
  },
  neuroNoise: {
    category: ShaderCategories.ORGANIC,
    description: "Glowing web-like structure of fluid lines",
    requiresImage: false,
  },
  dotOrbit: {
    category: ShaderCategories.GEOMETRIC,
    description: "Animated multi-color dots orbiting around cell centers",
    requiresImage: false,
  },
  dotGrid: {
    category: ShaderCategories.GEOMETRIC,
    description: "Static grid pattern of various shapes",
    requiresImage: false,
  },
  simplexNoise: {
    category: ShaderCategories.NOISE,
    description: "Multi-color gradient mapped into animated curves",
    requiresImage: false,
  },
  metaballs: {
    category: ShaderCategories.ORGANIC,
    description: "Gooey blobs merging into smooth organic shapes",
    requiresImage: false,
  },
  perlinNoise: {
    category: ShaderCategories.NOISE,
    description: "Animated 3D Perlin noise",
    requiresImage: false,
  },
  voronoi: {
    category: ShaderCategories.NOISE,
    description: "Anti-aliased animated Voronoi pattern",
    requiresImage: false,
  },
  waves: {
    category: ShaderCategories.GEOMETRIC,
    description: "Static line pattern from zigzags to flowing waves",
    requiresImage: false,
  },
  warp: {
    category: ShaderCategories.NOISE,
    description: "Animated color fields warped by noise and swirls",
    requiresImage: false,
  },
  godRays: {
    category: ShaderCategories.ORGANIC,
    description: "Animated rays of light radiating from center",
    requiresImage: false,
  },
  spiral: {
    category: ShaderCategories.GEOMETRIC,
    description: "Single-colored animated spiral morphing shapes",
    requiresImage: false,
  },
  swirl: {
    category: ShaderCategories.ORGANIC,
    description: "Animated bands of color twisting and bending",
    requiresImage: false,
  },
  dithering: {
    category: ShaderCategories.NOISE,
    description: "Animated 2-color dithering with multiple patterns",
    requiresImage: false,
  },
  grainGradient: {
    category: ShaderCategories.GRADIENT,
    description: "Multi-color gradients with grainy texture",
    requiresImage: false,
  },
  pulsingBorder: {
    category: ShaderCategories.ORGANIC,
    description: "Luminous trails of color in a glowing gradient frame",
    requiresImage: false,
  },
  colorPanels: {
    category: ShaderCategories.GEOMETRIC,
    description: "Glowing translucent 3D panels rotating",
    requiresImage: false,
  },
  staticMeshGradient: {
    category: ShaderCategories.GRADIENT,
    description: "Multi-point mesh gradients with warping",
    requiresImage: false,
  },
  staticRadialGradient: {
    category: ShaderCategories.GRADIENT,
    description: "Radial gradient with focal point control",
    requiresImage: false,
  },
  paperTexture: {
    category: ShaderCategories.NOISE,
    description: "Multiple noise layers for paper/cardboard surfaces",
    requiresImage: false,
  },
  water: {
    category: ShaderCategories.IMAGE_EFFECT,
    description: "Water-like surface distortion with caustics",
    requiresImage: true,
  },
  flutedGlass: {
    category: ShaderCategories.IMAGE_EFFECT,
    description: "Fluted glass filter with streaked distortions",
    requiresImage: true,
  },
  imageDithering: {
    category: ShaderCategories.IMAGE_EFFECT,
    description: "Dithering image filter with color palettes",
    requiresImage: true,
  },
  heatmap: {
    category: ShaderCategories.IMAGE_EFFECT,
    description: "Glowing gradient flowing through an image",
    requiresImage: true,
  },
  liquidMetal: {
    category: ShaderCategories.IMAGE_EFFECT,
    description: "Futuristic liquid metal material effect",
    requiresImage: true,
  },
  halftoneDots: {
    category: ShaderCategories.IMAGE_EFFECT,
    description: "Halftone-dot image filter with customizable grids",
    requiresImage: true,
  },
};

/**
 * Discover and extract all fragment shaders from the Paper Shaders library
 */
function discoverShaders() {
  const shaders = {};

  for (const key of Object.keys(PaperShaders)) {
    if (key.endsWith("FragmentShader")) {
      // Convert from "meshGradientFragmentShader" to "meshGradient"
      const baseName = key.replace("FragmentShader", "");

      // Create display name: "meshGradient" -> "Mesh Gradient"
      const displayName = baseName
        .replace(/([A-Z])/g, " $1")
        .replace(/^./, (str) => str.toUpperCase())
        .trim();

      const metadata = shaderMetadata[baseName] || {
        category: ShaderCategories.NOISE,
        description: "Shader effect",
        requiresImage: false,
      };

      shaders[baseName] = {
        id: baseName,
        displayName,
        fragmentShader: PaperShaders[key],
        ...metadata,
      };
    }
  }

  return shaders;
}

/**
 * Get all discovered shaders
 */
export const paperShaders = discoverShaders();

/**
 * Get shaders organized by category
 */
export function getShadersByCategory() {
  const categories = {};

  for (const [id, shader] of Object.entries(paperShaders)) {
    const cat = shader.category;
    if (!categories[cat]) {
      categories[cat] = [];
    }
    categories[cat].push(shader);
  }

  // Sort each category by display name
  for (const cat of Object.keys(categories)) {
    categories[cat].sort((a, b) => a.displayName.localeCompare(b.displayName));
  }

  return categories;
}

/**
 * Get just the basic shaders (non-image effect)
 */
export function getBasicShaders() {
  return Object.values(paperShaders).filter((s) => !s.requiresImage);
}

/**
 * Get just the image effect shaders
 */
export function getImageEffectShaders() {
  return Object.values(paperShaders).filter((s) => s.requiresImage);
}

/**
 * Get the vertex shader source from the Paper Shaders library
 */
export function getVertexShader() {
  return vertexShaderSource;
}

/**
 * Create a p5.js shader from a Paper shader
 *
 * @example
 * // In p5.js setup
 * myShader = createPaperShader(p, "meshGradient");
 *
 * @param {object} graphics - p5.Graphics or p5 instance object (must be in WEBGL mode)
 * @param {string} shaderId - ID of the shader to create (e.g., "meshGradient", "water", "halftoneDots")
 * @returns {p5.Shader|null} The created shader ready to be used with `shader(s)`, or null if failed
 */
export function createPaperShader(graphics, shaderId) {
  const shaderData = paperShaders[shaderId];
  if (!shaderData) {
    console.error(`Shader not found: ${shaderId}`);
    return null;
  }

  try {
    return graphics.createShader(vertexShaderSource, shaderData.fragmentShader);
  } catch (e) {
    console.error(`Failed to create shader ${shaderId}:`, e);
    return null;
  }
}

/**
 * Set common uniforms on a Paper shader
 *
 * Sets standard uniforms that are shared across most Paper Shaders.
 *
 * @example
 * setCommonUniforms(myShader, {
 *   time: millis() / 1000,
 *   resolution: [width, height],
 *   scale: 1.5
 * });
 *
 * @param {p5.Shader} shader - The p5.Shader object to set uniforms on
 * @param {object} options - Uniform options
 * @param {number} [options.time=0] - Time in seconds (u_time)
 * @param {number[]} [options.resolution=[512,512]] - Canvas resolution [width, height] (u_resolution)
 * @param {number} [options.pixelRatio=1] - Pixel density/ratio (u_pixelRatio)
 * @param {number} [options.scale=1.0] - Global scale factor (u_scale)
 * @param {number} [options.rotation=0.0] - Global rotation in degrees (u_rotation)
 * @param {number} [options.offsetX=0.0] - Global X offset -1 to 1 (u_offsetX)
 * @param {number} [options.offsetY=0.0] - Global Y offset -1 to 1 (u_offsetY)
 * @param {number} [options.originX=0.5] - Transform origin X 0-1 (u_originX)
 * @param {number} [options.originY=0.5] - Transform origin Y 0-1 (u_originY)
 * @param {number} [options.worldWidth] - World width in pixels (defaults to resolution width) (u_worldWidth)
 * @param {number} [options.worldHeight] - World height in pixels (defaults to resolution height) (u_worldHeight)
 * @param {number} [options.fit=2.0] - Fit mode: 0=none, 1=contain, 2=cover (u_fit)
 * @param {number} [options.imageAspectRatio=1.0] - Aspect ratio of input image if one is used (u_imageAspectRatio)
 */
export function setCommonUniforms(shader, options = {}) {
  const {
    time = 0,
    resolution = [512, 512],
    pixelRatio = 1,
    scale = 1.0,
    rotation = 0.0,
    offsetX = 0.0,
    offsetY = 0.0,
    originX = 0.5,
    originY = 0.5,
    worldWidth = null,
    worldHeight = null,
    fit = 2.0, // 0 = none, 1 = contain, 2 = cover
    imageAspectRatio = 1.0,
  } = options;

  const [w, h] = resolution;

  // Helper to safely set uniform
  const setU = (name, val) => {
    try {
      shader.setUniform(name, val);
    } catch (e) {
      // Uniform may not exist in this shader, that's ok
    }
  };

  // Time and resolution (most shaders need these)
  setU("u_time", time);
  setU("u_resolution", [w, h]);
  setU("u_pixelRatio", pixelRatio);

  // Sizing uniforms
  setU("u_scale", scale);
  setU("u_rotation", rotation);
  setU("u_offsetX", offsetX);
  setU("u_offsetY", offsetY);
  setU("u_originX", originX);
  setU("u_originY", originY);
  setU("u_worldWidth", worldWidth ?? w);
  setU("u_worldHeight", worldHeight ?? h);
  setU("u_fit", fit);
  setU("u_imageAspectRatio", imageAspectRatio);
}

/**
 * Export the vertex shader source for direct use
 */
export { vertexShaderSource };
