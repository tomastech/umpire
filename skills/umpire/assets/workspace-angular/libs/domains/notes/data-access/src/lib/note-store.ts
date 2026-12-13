import { Injectable, signal } from '@angular/core';
import { parseNoteText } from '@workspace/shared-note-text';

const STORAGE_KEY = 'notes:current';

export type SaveResult = 'saved' | 'invalid' | 'unavailable';

@Injectable()
export class NoteStore {
  readonly #note = signal(this.#readNote());
  readonly note = this.#note.asReadonly();

  save(value: string): SaveResult {
    const note = parseNoteText(value);

    if (note === null) {
      return 'invalid';
    }

    try {
      const storage = globalThis.localStorage;
      if (!storage) {
        return 'unavailable';
      }

      storage.setItem(STORAGE_KEY, note);
      this.#note.set(note);
      return 'saved';
    } catch {
      return 'unavailable';
    }
  }

  #readNote(): string {
    try {
      const stored = globalThis.localStorage?.getItem(STORAGE_KEY);
      return stored == null ? '' : (parseNoteText(stored) ?? '');
    } catch {
      return '';
    }
  }
}
