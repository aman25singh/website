// @ts-check
import { defineConfig, fontProviders } from "astro/config";
import { unified } from "@astrojs/markdown-remark";
import sitemap from "@astrojs/sitemap";
import rehypeSlug from "rehype-slug";
import rehypeAutolinkHeadings from "rehype-autolink-headings";
import { createHash } from "node:crypto";
import { site } from "./src/lib/site.ts";
import { THEME_INIT } from "./src/lib/theme-init.mjs";

// The canonical production origin. Used for canonical URLs, sitemap, RSS, and
// OpenGraph absolute URLs. Change this single value if the domain ever moves.
const SITE = site.url;

// The inline theme script isn't processed by Astro, so hash it here for the CSP.
const THEME_INIT_HASH = `sha256-${createHash("sha256").update(THEME_INIT).digest("base64")}`;

/**
 * Wrap every Markdown <table> in a horizontally-scrollable container so wide
 * tables never break the layout on small screens. Written inline to avoid
 * pulling in a dependency for a dozen lines of tree-walking.
 */
function rehypeResponsiveTables() {
  /** @param {any} tree */
  return (tree) => {
    /** @param {any} node */
    const walk = (node) => {
      if (!node.children) return;
      node.children = node.children.map((/** @type {any} */ child) => {
        walk(child);
        if (child.type === "element" && child.tagName === "table") {
          return {
            type: "element",
            tagName: "div",
            properties: { className: ["table-scroll"] },
            children: [child],
          };
        }
        return child;
      });
    };
    walk(tree);
  };
}

// https://astro.build/config
export default defineConfig({
  compressHTML: true,
  site: SITE,
  // Optional output directory for isolated local verification.
  outDir: process.env.ASTRO_OUT_DIR || undefined,
  trailingSlash: "ignore",
  // The notebook is a single list now; keep the old filter URLs working.
  redirects: {
    "/writing": "/notebook",
    "/projects": "/notebook",
  },
  // Fonts are downloaded from Google at build time and served from this site,
  // so visitors' browsers never contact Google.
  fonts: [
    {
      provider: fontProviders.google(),
      name: "Inter",
      cssVariable: "--font-inter",
      weights: [400, 500, 600],
      styles: ["normal"],
      subsets: ["latin"],
      fallbacks: ["system-ui", "sans-serif"],
    },
    {
      provider: fontProviders.google(),
      name: "Fraunces",
      cssVariable: "--font-fraunces",
      weights: [600],
      styles: ["normal"],
      subsets: ["latin"],
      fallbacks: ["Georgia", "serif"],
      // Keep the optical-size axis, so large headings get the display cut.
      options: { experimental: { variableAxis: { opsz: [["9", "144"]] } } },
    },
    {
      provider: fontProviders.google(),
      name: "IBM Plex Mono",
      cssVariable: "--font-plex-mono",
      weights: [400, 500],
      styles: ["normal"],
      subsets: ["latin"],
      fallbacks: ["ui-monospace", "monospace"],
    },
  ],
  // Content Security Policy, as a <meta> tag (GitHub Pages can't set headers).
  // Astro hashes its own inline scripts; anything else must be listed here.
  security: {
    csp: {
      directives: [
        "default-src 'self'",
        "img-src 'self' data:",
        "font-src 'self'",
        // Cloudflare Web Analytics sends its beacon here.
        "connect-src 'self' https://cloudflareinsights.com",
        "base-uri 'self'",
        "form-action 'none'",
        "object-src 'none'",
      ],
      scriptDirective: {
        resources: ["'self'", "https://static.cloudflareinsights.com"],
        hashes: [/** @type {any} */ (THEME_INIT_HASH)],
      },
      // Shiki colours code blocks with inline style attributes, which hashes
      // can't cover, so inline styles stay allowed. Scripts remain strict.
      styleDirective: {
        resources: ["'self'", "'unsafe-inline'"],
      },
    },
  },
  integrations: [sitemap({ filter: (page) => !page.endsWith("/404/") && !page.endsWith("/404") })],
  markdown: {
    // Shiki ships with Astro, so no client JS is needed; highlighting happens at build time.
    shikiConfig: {
      themes: {
        light: "solarized-light",
        dark: "github-dark",
      },
      wrap: false,
    },
    // Slugged heading ids + a quiet anchor link on each heading (for deep links
    // and the table of contents).
    processor: unified({
      rehypePlugins: [
        rehypeSlug,
        [
          rehypeAutolinkHeadings,
          {
            behavior: "wrap",
            properties: { className: ["heading-anchor"] },
          },
        ],
        rehypeResponsiveTables,
      ],
    }),
  },
});
