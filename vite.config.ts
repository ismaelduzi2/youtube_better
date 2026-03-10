import { defineConfig, type Plugin } from "vite";
import { resolve } from "path";
import {
  copyFileSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  existsSync,
} from "fs";

function extensionPlugin(): Plugin {
  return {
    name: "extension-builder",
    closeBundle() {
      // Icons
      mkdirSync("dist/icons", { recursive: true });
      for (const sz of [16, 48, 128]) {
        const src = `icons/icon${sz}.png`;
        if (existsSync(src)) {
          copyFileSync(src, `dist/icons/icon${sz}.png`);
        }
      }

      // Content styles CSS
      mkdirSync("dist/content", { recursive: true });
      copyFileSync("src/content/styles.css", "dist/content/styles.css");

      // Fix HTML files: move from dist/src/* to dist/ root and fix absolute paths
      fixAndCopyHtml("dist/src/popup/popup.html", "dist/popup.html");
      fixAndCopyHtml("dist/src/options/options.html", "dist/options.html");

      // Manifest
      writeManifest();
    },
  };
}

function fixAndCopyHtml(srcPath: string, destPath: string): void {
  if (!existsSync(srcPath)) return;
  let html = readFileSync(srcPath, "utf-8");
  // Remove leading slash from absolute asset paths so they work at the dist root
  html = html.replace(/\s(src|href)="\/([^"]+)"/g, ' $1="$2"');
  writeFileSync(destPath, html);
}

function writeManifest(): void {
  const raw = readFileSync("manifest.json", "utf-8");
  const manifest = JSON.parse(raw) as Record<string, unknown>;

  type CS = { matches: string[]; css?: string[]; js?: string[]; run_at?: string };
  const scripts = manifest["content_scripts"] as CS[];
  manifest["content_scripts"] = scripts.map((cs) => ({
    ...cs,
    css: cs.css?.map((p) => p.replace("src/content/styles.css", "content/styles.css")),
    js: cs.js?.map((p) =>
      p
        .replace("src/content/content.ts", "content.js")
        .replace("src/background/service-worker.ts", "background.js")
    ),
  }));

  type Action = { default_popup?: string; default_icon?: Record<string, string> };
  (manifest["action"] as Action).default_popup = "popup.html";

  type OptionsUi = { page?: string; open_in_tab?: boolean };
  (manifest["options_ui"] as OptionsUi).page = "options.html";

  type Background = { service_worker?: string; type?: string };
  (manifest["background"] as Background).service_worker = "background.js";

  writeFileSync("dist/manifest.json", JSON.stringify(manifest, null, 2));
  console.log("✓ manifest.json written to dist/");
}

export default defineConfig({
  build: {
    outDir: "dist",
    emptyOutDir: true,
    minify: false,
    sourcemap: true,
    rollupOptions: {
      input: {
        background: resolve(__dirname, "src/background/service-worker.ts"),
        popup: resolve(__dirname, "src/popup/popup.html"),
        options: resolve(__dirname, "src/options/options.html"),
      },
      output: {
        entryFileNames: (chunk) => {
          if (chunk.name === "popup") return "popup.js";
          if (chunk.name === "options") return "options.js";
          if (chunk.name === "background") return "background.js";
          return "[name].js";
        },
        chunkFileNames: "chunks/[name]-[hash].js",
        assetFileNames: (assetInfo) => {
          const name = assetInfo.names?.[0] ?? assetInfo.name ?? "";
          if (name.endsWith(".css")) return "[name][extname]";
          return "assets/[name][extname]";
        },
      },
    },
  },
  resolve: {
    alias: {
      "@shared": resolve(__dirname, "src/shared"),
    },
  },
  plugins: [extensionPlugin()],
});
