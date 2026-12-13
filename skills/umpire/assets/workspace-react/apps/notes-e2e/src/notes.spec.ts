import { expect, test } from '@playwright/test';

test(
  'saves a note and restores it after reload',
  { tag: '@umpire-delivery' },
  async ({ page }) => {
    await page.goto('/');
    await expect(
      page.getByRole('heading', { name: 'Notes', level: 1 }),
    ).toBeVisible();

    const note = page.getByRole('textbox', { name: 'Note' });
    const savedNote = page.getByRole('region', { name: 'Saved note' });
    await expect(savedNote).toContainText('No note saved.');

    await note.fill('  Remember the umbrella  ');
    await page.getByRole('button', { name: 'Save note' }).click();
    await expect(page.getByRole('status')).toHaveText('Note saved.');
    await expect(savedNote).toContainText('Remember the umbrella');

    await page.reload();
    await expect(note).toHaveValue('Remember the umbrella');
    await expect(savedNote).toContainText('Remember the umbrella');
  },
);
