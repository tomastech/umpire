export const MAX_NOTE_LENGTH = 280;

export function parseNoteText(value: string): string | null {
  const text = value.trim();
  return text.length > 0 && text.length <= MAX_NOTE_LENGTH ? text : null;
}
