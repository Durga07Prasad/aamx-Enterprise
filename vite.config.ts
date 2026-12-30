import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/**
 * Preloads the latin variable fonts so headings and UI text don't wait for
 * the CSS to be parsed first. Build only: the hashed file names come from
 * the finished bundle.
 */
function preloadFonts(patterns: RegExp[]): Plugin {
  let base = '/';
  return {
    name: 'aamx:preload-fonts',
    apply: 'build',
    configResolved(config) {
      base = config.base;
    },
    transformIndexHtml: {
      order: 'post',
      handler(_html, ctx) {
        return Object.keys(ctx.bundle ?? {})
          .filter((file) => patterns.some((p) => p.test(file)))
          .map((file) => ({
            tag: 'link',
            attrs: { rel: 'preload', href: `${base}${file}`, as: 'font', type: 'font/woff2', crossorigin: '' },
            injectTo: 'head' as const,
          }));
      },
    },
  };
}

const vendor = (id: string, names: string[]) =>
  names.some((n) => id.includes(`/node_modules/${n}/`) || id.includes(`\\node_modules\\${n}\\`));

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    preloadFonts([/inter-latin-wght-normal-[\w-]+\.woff2$/, /fraunces-latin-opsz-normal-[\w-]+\.woff2$/]),
  ],
  server: { port: 5173, host: true },
  build: {
    rollupOptions: {
      output: {
        // Long-lived vendor chunks: app deploys don't bust the cached libraries.
        // gsap is only ever dynamically imported, so it stays in its own lazy chunk.
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (vendor(id, ['react', 'react-dom', 'scheduler'])) return 'react';
          if (vendor(id, ['react-router', 'cookie', 'set-cookie-parser'])) return 'router';
          if (vendor(id, ['motion', 'framer-motion', 'motion-dom', 'motion-utils'])) return 'motion';
          if (id.includes('@supabase')) return 'supabase';
          return undefined;
        },
      },
    },
  },
});
