import { useState } from 'react';
import { readNote, saveNote } from '@workspace/notes-data';
import { NoteForm } from '@workspace/notes-ui';

export function NotesFeature() {
  const [savedNote, setSavedNote] = useState(readNote);
  const [message, setMessage] = useState('');

  function handleSave(value: string): void {
    const result = saveNote(value);
    switch (result.kind) {
      case 'saved':
        setSavedNote(result.note);
        setMessage('Note saved.');
        break;
      case 'empty':
        setMessage('Enter a note before saving.');
        break;
      case 'unavailable':
        setMessage('Browser storage is unavailable. The note was not saved.');
        break;
    }
  }

  return (
    <main>
      <h1>Notes</h1>
      <NoteForm initialNote={savedNote} onSave={handleSave} />
      <p role="status">{message}</p>
      <section aria-labelledby="saved-note">
        <h2 id="saved-note">Saved note</h2>
        <p>{savedNote || 'No note saved.'}</p>
      </section>
    </main>
  );
}
