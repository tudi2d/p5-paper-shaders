import { defineConfig } from "vite";
import { resolve } from "path";

export default defineConfig({
  clearScreen: false,
  resolve: {
    alias: {
      "p5-paper-shaders": resolve(__dirname, "../src/index.js"),
    },
  },
  server: {
    fs: {
      allow: [".."],
    },
  },
});
