import { expect, test } from '@playwright/test';

test(
  'saves a note and displays it after reload',
  { tag: '@umpire-delivery' },
  async ({ page }) => {
    const text = 'Plan a small first release.';

    await page.goto('/');
    await expect(
      page.getByRole('heading', { name: 'Notes', exact: true }),
    ).toBeVisible();
    await page.getByRole('textbox', { name: 'Note', exact: true }).fill(text);
    await page.getByRole('button', { name: 'Save note' }).click();
    await expect(page.getByRole('status')).toHaveText('Note saved.');

    await page.reload();
    await expect(
      page.getByRole('region', { name: 'Saved note' }),
    ).toContainText(text);
    await expect(
      page.getByRole('textbox', { name: 'Note', exact: true }),
    ).toHaveValue(text);
  },
);
