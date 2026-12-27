import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';

const LONG_WASM_PROBE_RE =
  /new WebAssembly\.Instance\(\s*new WebAssembly\.Module\(\s*new Uint8Array\(\[[^\]]+\]\)\s*\)\s*,\s*\{\s*\}\s*\)\.exports/g;

/**
 * Removes long@4.0.0's optional inline WebAssembly probe bundled in TF.js so
 * long uses its pure-JS fallback directly without triggering strict CSP
 * script-src wasm-eval violations.
 */
function stripLongWasmProbe() {
  return {
    name: 'strip-long-wasm-probe',
    transform(code, id) {
      if (!id.includes('@tensorflow/tfjs') && !id.includes('/long/')) {
        return null;
      }
      if (!code.includes('new WebAssembly.Instance')) {
        return null;
      }
      const next = code.replace(LONG_WASM_PROBE_RE, 'null');
      return next === code ? null : { code: next, map: null };
    },
  };
}

export default defineConfig({
  output: 'static',
  site: 'https://tothedata.org',
  build: {
    inlineStylesheets: 'never',
  },
  prefetch: {
    prefetchAll: true,
    defaultStrategy: 'hover',
  },
  security: {
    csp: {
      directives: [
        "default-src 'self'",
        "base-uri 'self'",
        "object-src 'none'",
        "form-action 'self'",
        "img-src 'self' data:",
        "font-src 'self'",
        "connect-src 'self'",
      ],
    },
  },
  markdown: {
    syntaxHighlight: 'prism',
  },
  integrations: [
    mdx(),
    sitemap({
      filter: (page) => !page.endsWith('/design-system/'),
    }),
  ],
  vite: {
    plugins: [tailwindcss(), stripLongWasmProbe()],
    build: {
      // Prevent Vite from inlining tiny font subsets as data: URIs under strict font-src 'self'.
      assetsInlineLimit: 0,
    },
  },
});
