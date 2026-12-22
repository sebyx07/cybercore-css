import { resolve } from 'node:path';

import { normalizePath } from 'vite';

import type { Plugin } from 'vite';

/**
 * Serves every page template on its own, outside the docs app, at
 * /templates/<slug>/page.html: the file from examples/templates with its
 * stylesheet link pointed at this site's build of the default bundle, and two
 * lines a copy does not want. The templates pages frame it and link to it.
 */

interface TemplateFiles {
  /** The exact stylesheet link every template file carries. */
  stylesheet: string;
  files: { slug: string; source: string }[];
}

const BUNDLE = 'src/scss/cybercore.scss';

export function templatePages(repoRoot: string, load: () => Promise<TemplateFiles>): Plugin {
  let base = '/';

  // The docs page is the one search engines should list, and there is no server here for a
  // sign-in form to post to.
  const standalone = (source: string, stylesheet: string, href: string) =>
    source.replace(
      stylesheet,
      `<meta name="robots" content="noindex">\n  <meta http-equiv="Content-Security-Policy" content="form-action 'none'">\n  <link rel="stylesheet" href="${href}">`
    );

  return {
    name: 'cybercore-template-pages',
    configResolved(config) {
      base = config.base;
    },
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const { pathname } = new URL(request.url ?? '/', 'http://localhost');
        const slug = /\/templates\/([\w-]+)\/page\.html$/.exec(pathname)?.[1];
        if (!slug) {
          next();
          return;
        }
        load().then(({ stylesheet, files }) => {
          const file = files.find((candidate) => candidate.slug === slug);
          if (!file) {
            next();
            return;
          }
          // On Windows the path starts with a drive letter, elsewhere with the slash already.
          const path = normalizePath(resolve(repoRoot, BUNDLE)).replace(/^\//, '');
          const href = `${base}@fs/${path}?direct`;
          response.setHeader('content-type', 'text/html; charset=utf-8');
          response.end(standalone(file.source, stylesheet, href));
        }, next);
      });
    },
    async generateBundle(_options, bundle) {
      // Emitted because src/lib/stylesheets.ts imports the bundle with `?url`.
      const css = Object.values(bundle).find(
        (output) =>
          output.type === 'asset' &&
          output.originalFileNames.some((name) => name.endsWith('scss/cybercore.scss'))
      );
      if (!css) {
        this.error(`${BUNDLE} was not emitted as a stylesheet: the template pages need its URL`);
      }
      const { stylesheet, files } = await load();
      for (const { slug, source } of files) {
        this.emitFile({
          type: 'asset',
          fileName: `templates/${slug}/page.html`,
          source: standalone(source, stylesheet, `${base}${css.fileName}`),
        });
      }
    },
  };
}
