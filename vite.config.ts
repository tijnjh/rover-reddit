import { spawnSync } from "node:child_process";

import legacy from "@vitejs/plugin-legacy";
import react from "@vitejs/plugin-react";
import { ManifestOptions, VitePWA } from "vite-plugin-pwa";
import svgr from "vite-plugin-svgr";
import { defineConfig } from "vitest/config";

import manifest from "./manifest.json" with { type: "json" };

// Set by the tauri CLI for both `tauri dev` and `tauri build`
const isTauriBuild = !!process.env.TAURI_ENV_PLATFORM;

// Reddit blocks cross origin browser requests and requires a descriptive
// User-Agent, so the web build talks to it through this same-origin proxy
const redditProxy = Object.fromEntries(
  Object.entries({
    "/_reddit/auth": "https://www.reddit.com",
    "/_reddit/api": "https://oauth.reddit.com",
    "/_reddit/upload":
      "https://reddit-uploaded-media.s3-accelerate.amazonaws.com",
  }).map(([path, target]) => [
    path,
    {
      target,
      changeOrigin: true,
      rewrite: (url: string) => url.slice(path.length),
      headers: {
        "User-Agent": "web:rover:v0.1.0 (self-hosted Reddit client)",
      },
      configure: (proxy: {
        on: ((
          event: "proxyReq",
          listener: (req: { removeHeader: (name: string) => void }) => void,
        ) => void) &
          ((
            event: "proxyRes",
            listener: (res: { headers: { location?: string } }) => void,
          ) => void);
      }) => {
        // Browsers can't follow redirects to Reddit itself, e.g. for a
        // subreddit that doesn't exist
        proxy.on("proxyRes", ({ headers }) => {
          if (!headers.location) return;

          const { origin, pathname, search } = new URL(
            headers.location,
            target,
          );
          if (origin === target) headers.location = path + pathname + search;
        });
        proxy.on("proxyReq", (req) => {
          req.removeHeader("origin");
          req.removeHeader("referer");
          req.removeHeader("cookie");
        });
      },
    },
  ]),
);

function buildCommit() {
  const sha = [
    process.env.APP_COMMIT_SHA,
    process.env.CF_PAGES_COMMIT_SHA,
    process.env.GITHUB_SHA,
    process.env.APP_GIT_REF,
  ].find((value) => value && /^[a-f0-9]{7,40}$/i.test(value));
  return (
    sha ??
    spawnSync("git", ["rev-parse", "--verify", "HEAD"], {
      encoding: "utf8",
    }).stdout?.trim()
  );
}

// https://vitejs.dev/config/
export default defineConfig({
  define: {
    "import.meta.env.APP_COMMIT_SHA": JSON.stringify(buildCommit() || ""),
  },
  plugins: [
    react({ compiler: true }),
    svgr(),
    VitePWA({
      // Tauri serves local assets and updates via app releases,
      // so a service worker is useless (registration is skipped,
      // virtual:pwa-register/react resolves to a no-op)
      disable: isTauriBuild,
      devOptions: {
        enabled: true,
        suppressWarnings: true,
      },
      registerType: "prompt",
      manifestFilename: "manifest.json",
      manifest: manifest as ManifestOptions, // https://github.com/microsoft/TypeScript/issues/32063
      workbox: {
        // Ionic 9 pushed the main bundle past 4 MiB
        maximumFileSizeToCacheInBytes: 2097152 * 3,
        navigateFallbackDenylist: [/^\/\.well-known\//, /^\/_reddit\//],
        runtimeCaching: [
          {
            handler: "StaleWhileRevalidate",
            urlPattern: ({ url }) => url.pathname === "/_config",
            method: "GET",
          },
        ],
      },
    }),
    // WebKitGTK doesn't need iOS 15 polyfills
    ...(isTauriBuild
      ? []
      : [
          legacy({
            // es.array.at: Voyager code iOS 15.2
            // es.object.has-own: ReactMarkdown iOS 15.2
            modernPolyfills: ["es.array.at", "es.object.has-own"],
            renderLegacyChunks: false,
          }),
        ]),
  ],
  envPrefix: [
    "VITE_",
    "BUILD_FOSS_ONLY",
    // Keep these explicit. Do not simplify to `APP_`.
    "APP_BUILD",
    "APP_VERSION",
    "APP_GIT_REF",
  ],
  // TODO: Outdated clients trying to access stale codesplit js chucks
  // break. This breaks iOS transitions.
  // Put everything into one chunk for now.
  build: {
    chunkSizeWarningLimit: 5_000,
    rolldownOptions: {
      output: {
        // hls.js stays separate: Apple browsers play HLS natively and skip it
        manualChunks: (id) =>
          id.includes("node_modules/hls.js") ? "hls" : "index.js",

        // ---- Reproducible builds (f-droid) ----
        ...(process.env.CI_PLATFORM === "android" ||
        process.env.CI_PLATFORM === "ios"
          ? {
              entryFileNames: `[name].js`,
              chunkFileNames: `[name].js`,
              assetFileNames: `[name].[ext]`,
            }
          : {}),
      },
    },
  },
  server: {
    // tauri.conf.json devUrl expects a fixed port
    strictPort: true,
    proxy: redditProxy,
  },
  preview: {
    proxy: redditProxy,
  },
  // Don't clear tauri CLI output
  clearScreen: false,
  test: {
    exclude: ["**/e2e/**", "**/node_modules/**"],
    globals: true,
    environment: "jsdom",
    setupFiles: "./src/setupTests.ts",
    // Node >=25 defines a localStorage global that is undefined without
    // --localstorage-file, shadowing jsdom's working implementation
    execArgv: ["--no-experimental-webstorage"],
  },
  optimizeDeps: {
    exclude: ["mdast-util-gfm-autolink-literal-lemmy", "remark-lemmy-spoiler"],
  },
});
