import { NOTE_MAX_LENGTH } from '@workspace/note-text';

type NoteFormProps = {
  initialNote: string;
  onSave: (note: string) => void;
};

export function NoteForm({ initialNote, onSave }: NoteFormProps) {
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const note = new FormData(event.currentTarget).get('note');
        if (typeof note === 'string') onSave(note);
      }}
    >
      <label>
        Note
        <textarea
          name="note"
          defaultValue={initialNote}
          maxLength={NOTE_MAX_LENGTH}
          required
        />
      </label>
      <button type="submit">Save note</button>
    </form>
  );
}
