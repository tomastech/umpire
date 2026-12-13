import { normalizeNote } from '@workspace/note-text';

const STORAGE_KEY = 'notes.saved-note';

type SaveNoteResult =
  { kind: 'saved'; note: string } | { kind: 'empty' } | { kind: 'unavailable' };

export function readNote(): string {
  try {
    return normalizeNote(window.localStorage.getItem(STORAGE_KEY) ?? '');
  } catch {
    return '';
  }
}

export function saveNote(value: string): SaveNoteResult {
  const note = normalizeNote(value);
  if (!note) return { kind: 'empty' };

  try {
    window.localStorage.setItem(STORAGE_KEY, note);
    return { kind: 'saved', note };
  } catch {
    return { kind: 'unavailable' };
  }
}
