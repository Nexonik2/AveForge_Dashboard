import { defineConfig } from 'vite';
import handlebars from 'vite-plugin-handlebars';
import { resolve } from 'path';

export default defineConfig({
  plugins: [
    handlebars({
      // Tell Handlebars where our HTML snippets are stored
      partialDirectory: resolve(__dirname, 'src/components'),
    }),
  ],
});