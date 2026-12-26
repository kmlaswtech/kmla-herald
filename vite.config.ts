import { resolve } from "node:path";
import { cloudflare } from "@cloudflare/vite-plugin";
import { reactRouter } from "@react-router/dev/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [
    cloudflare({
      viteEnvironment: { name: "ssr" },
      // Local votes and files; tests use a throwaway folder.
      persistState: { path: process.env.HERALD_STATE_DIR ?? ".wrangler/state" },
    }),
    reactRouter(),
  ],
  resolve: {
    tsconfigPaths: true,
    alias: {
      "@content": resolve(
        import.meta.dirname,
        process.env.HERALD_CONTENT_DIR ?? "content",
      ),
    },
  },
  server: {
    host: "127.0.0.1",
    port: 5174,
    strictPort: true,
    // The archive PDFs are large and uploads are re-staged on restart; neither needs watching.
    watch: {
      ignored: ["**/public/herald/**", "**/public/media/**", "**/.wrangler/**"],
    },
  },
  preview: { host: "127.0.0.1", port: 4174, strictPort: true },
});
