// The one rule of eslint.config.js that `bun lint` cannot run: it needs a type lookup that bun does
// not offer. ESLint runs it alone (`bun run lint:leaks`), on the files that have JSX.
import eslintReact from '@eslint-react/eslint-plugin';
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';

export default defineConfig([
  {
    files: ['demo/src/**/*.tsx'],
    plugins: { '@eslint-react': eslintReact },
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: { project: './demo/tsconfig.json', tsconfigRootDir: import.meta.dirname },
    },
    // The disable comments in these files name rules this run does not have.
    linterOptions: { noInlineConfig: true },
    rules: { '@eslint-react/no-leaked-conditional-rendering': 'error' },
  },
]);
