import { defineConfig } from "vite";
import { resolve } from "path";

export default defineConfig(({ mode }) => {
  const isAppBuild = process.env.BUILD_APP === "true";

  if (isAppBuild) {
    return {
      // App Build Configuration
      build: {
        outDir: "dist",
        emptyOutDir: true,
        chunkSizeWarningLimit: 1500,
        rollupOptions: {
          output: {
            manualChunks: {
              p5: ["p5"],
            },
          },
        },
      },
    };
  }

  return {
    // Library Build Configuration
    build: {
      lib: {
        entry: resolve(__dirname, "src/index.js"),
        name: "p5PaperShaders",
        fileName: "p5-paper-shaders",
      },
      rollupOptions: {
        // Make sure to externalize deps that shouldn't be bundled
        // into your library
        external: ["p5"],
        output: {
          // Provide global variables to use in the UMD build
          // for externalized deps
          globals: {
            p5: "p5",
          },
        },
      },
    },
  };
});
