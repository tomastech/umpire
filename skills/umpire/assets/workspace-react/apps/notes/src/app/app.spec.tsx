import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';

import { App } from './app';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

test('a blank note leaves the saved state empty', () => {
  render(<App />);
  const note = screen.getByRole('textbox', { name: 'Note' });
  fireEvent.change(note, { target: { value: '   ' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save note' }));

  expect(screen.getByRole('status').textContent).toBe(
    'Enter a note before saving.',
  );
  expect(screen.getByText('No note saved.')).toBeTruthy();
});
