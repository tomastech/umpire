import {
  ChangeDetectionStrategy,
  Component,
  inject,
  signal,
} from '@angular/core';
import { NoteStore, type SaveResult } from '@workspace/notes-data-access';
import { NoteForm } from '@workspace/notes-ui';
import { MAX_NOTE_LENGTH } from '@workspace/shared-note-text';

const messages: Record<SaveResult, string> = {
  saved: 'Note saved.',
  invalid: 'Enter a note within the character limit.',
  unavailable: 'Your browser could not save the note.',
};

@Component({
  selector: 'note-notes-page',
  imports: [NoteForm],
  providers: [NoteStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1>Notes</h1>
      <note-form [note]="note()" [limit]="limit" (saveNote)="save($event)" />
      <p role="status">{{ status() }}</p>
      @if (note(); as savedNote) {
        <section aria-labelledby="saved-note">
          <h2 id="saved-note">Saved note</h2>
          <p>{{ savedNote }}</p>
        </section>
      }
    </main>
  `,
  styles: `
    main {
      margin: 3rem auto;
      width: min(36rem, calc(100% - 2rem));
    }

    h1 {
      margin-block: 0 1.25rem;
    }

    h2 {
      font-size: 1rem;
    }

    section p {
      overflow-wrap: anywhere;
      white-space: pre-wrap;
    }
  `,
})
export class NotesPage {
  readonly #store = inject(NoteStore);
  protected readonly note = this.#store.note;
  protected readonly limit = MAX_NOTE_LENGTH;
  protected readonly status = signal('');

  protected save(value: string): void {
    this.status.set(messages[this.#store.save(value)]);
  }
}
