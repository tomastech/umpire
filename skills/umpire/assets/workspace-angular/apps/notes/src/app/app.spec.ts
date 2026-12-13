import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { App } from './app';

beforeEach(() => {
  const entries = new Map<string, string>();
  const storage: Pick<Storage, 'getItem' | 'setItem'> = {
    getItem: (key) => entries.get(key) ?? null,
    setItem: (key, value) => {
      entries.set(key, value);
    },
  };
  vi.stubGlobal('localStorage', storage);
});

afterEach(() => vi.unstubAllGlobals());

it('saves a trimmed note and restores it in a new app instance', () => {
  const fixture = TestBed.createComponent(App);
  fixture.detectChanges();
  const root: HTMLElement = fixture.nativeElement;
  const note = root.querySelector('textarea');
  const save = root.querySelector('button');

  if (!note || !save) {
    throw new Error('The note field and save button must render.');
  }

  note.value = '  Write the first note.  ';
  save.click();
  fixture.detectChanges();
  expect(root.querySelector('[role="status"]')?.textContent).toContain(
    'Note saved.',
  );
  fixture.destroy();

  const restored = TestBed.createComponent(App);
  restored.detectChanges();
  const restoredRoot: HTMLElement = restored.nativeElement;
  expect(restoredRoot.querySelector('section p')?.textContent).toBe(
    'Write the first note.',
  );
});

it('rejects a blank note', () => {
  const fixture = TestBed.createComponent(App);
  fixture.detectChanges();
  const root: HTMLElement = fixture.nativeElement;
  const save = root.querySelector('button');

  if (!save) {
    throw new Error('The save button must render.');
  }

  save.click();
  fixture.detectChanges();
  expect(root.querySelector('[role="status"]')?.textContent).toContain(
    'Enter a note',
  );
  expect(root.querySelector('section')).toBeNull();
});
