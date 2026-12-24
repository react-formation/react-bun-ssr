import { defineConfig } from "./framework/runtime/helpers";

export default defineConfig({
  appDir: "app",
  port: 3000,
  compression: { paths: ["/docs"] },
  host: "0.0.0.0",
  headers: [
    {
      source: "/sitemap.xml",
      headers: {
        "cache-control": null,
      },
    },
  ],
});
