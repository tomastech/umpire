import { ESLint } from 'eslint';
import tseslint from 'typescript-eslint';
import noCodeComments from './no-code-comments.mjs';

const sources = '**/*.{js,jsx,cjs,mjs,ts,tsx,cts,mts}';
const eslint = new ESLint({
  allowInlineConfig: false,
  overrideConfigFile: true,
  overrideConfig: [
    {
      ignores: [
        '**/{.angular,.nx,.vitest,coverage,dist,out-tsc,playwright-report,test-output,test-results}/**',
        '**/{vite,vitest}.config.*.timestamp*',
      ],
    },
    {
      files: [sources],
      languageOptions: {
        parser: tseslint.parser,
        parserOptions: { ecmaFeatures: { jsx: true } },
      },
      plugins: { umpire: { rules: { 'no-code-comments': noCodeComments } } },
      rules: { 'umpire/no-code-comments': 'error' },
    },
  ],
});

const results = await eslint.lintFiles([sources]);
const errors = ESLint.getErrorResults(results);
if (errors.length > 0) {
  const formatter = await eslint.loadFormatter('stylish');
  process.stderr.write(formatter.format(errors));
  process.exitCode = 1;
}
