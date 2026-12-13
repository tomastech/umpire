import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
} from '@angular/core';

@Component({
  selector: 'note-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form (submit)="submit($event, draft.value)">
      <label for="note">Note</label>
      <textarea
        id="note"
        #draft
        rows="4"
        [value]="note()"
        [maxLength]="limit()"
      ></textarea>
      <button type="submit">Save note</button>
    </form>
  `,
  styles: `
    form {
      display: grid;
      gap: 0.75rem;
    }

    label {
      font-weight: 600;
    }

    textarea,
    button {
      border-radius: 0.35rem;
      font: inherit;
      padding: 0.65rem 0.85rem;
    }

    textarea {
      border: 1px solid #69758d;
      resize: vertical;
    }

    button {
      justify-self: start;
      border: 1px solid #244086;
      background: #244086;
      color: #fff;
      cursor: pointer;
    }
  `,
})
export class NoteForm {
  readonly note = input.required<string>();
  readonly limit = input.required<number>();
  readonly saveNote = output<string>();

  protected submit(event: Event, value: string): void {
    event.preventDefault();
    this.saveNote.emit(value);
  }
}
