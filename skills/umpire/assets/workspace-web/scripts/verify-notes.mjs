import { runPlaywrightRecipe } from './playwright-recipe.mjs';

if (process.argv[2] !== 'delivery') throw new Error('Unsupported scenario');
const result = await runPlaywrightRecipe({
  args: [
    '--config',
    'apps/notes-e2e',
    '--project',
    'chromium',
    '--grep',
    '@umpire-delivery',
  ],
});
console.log(JSON.stringify({ actual: result.actual, environment: 'chromium' }));
