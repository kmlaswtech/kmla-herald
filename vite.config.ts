import { cloudflare } from "@cloudflare/vite-plugin";
import { reactRouter } from "@react-router/dev/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [
    cloudflare({
      viteEnvironment: { name: "ssr" },
      // Local database and files; tests use their own folder.
      persistState: { path: process.env.HERALD_STATE_DIR ?? ".wrangler/state" },
    }),
    reactRouter(),
  ],
  resolve: {
    tsconfigPaths: true,
  },
  server: {
    host: "127.0.0.1",
    port: 5174,
    strictPort: true,
    // The archive PDFs are large and never change while the server runs.
    watch: {
      ignored: ["**/public/herald/**", "**/.wrangler/**"],
    },
  },
  preview: { host: "127.0.0.1", port: 4174, strictPort: true },
});
