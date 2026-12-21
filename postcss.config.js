/**
 * PostCSS Configuration for Cybercore CSS
 *
 * This configuration processes CSS output from Sass compilation.
 * - autoprefixer: Adds vendor prefixes for browser compatibility
 * - cssnano: Minifies CSS in production builds
 */

import autoprefixer from 'autoprefixer';
import cssnano from 'cssnano';

const isProduction = process.env.NODE_ENV === 'production';

export default {
  plugins: [
    // Add vendor prefixes automatically based on browserslist
    autoprefixer({
      // Use flexbox: 'no-2009' to avoid generating old flexbox syntax
      flexbox: 'no-2009',
    }),

    // Minify CSS only in production
    isProduction &&
      cssnano({
        // Keep the cssnano 9 targets rather than the newer cssnano 10 default.
        browserslist: { query: 'defaults' },
        disable: ['normalizeCharset'],
        options: {
          discardComments: {
            removeAll: true,
          },
          convertValues: {
            length: false,
          },
        },
      }),
  ].filter(Boolean),
};
