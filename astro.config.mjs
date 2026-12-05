import mdx from '@astrojs/mdx';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';

export default defineConfig({
  output: 'static',
  site: 'https://ruchir321.github.io',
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
    react(),
    mdx(),
    sitemap({
      filter: (page) => !page.endsWith('/design-system/'),
    }),
  ],
  redirects: {
    '/cv': '/resume/',
    '/blog': '/writing/',
    '/books': '/reading/',
  },
  vite: {
    plugins: [tailwindcss()],
    build: {
      // Prevent Vite from inlining tiny font subsets as data: URIs under strict font-src 'self'.
      assetsInlineLimit: 0,
    },
  },
});
