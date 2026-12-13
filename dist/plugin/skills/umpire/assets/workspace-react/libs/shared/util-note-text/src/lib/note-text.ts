export const NOTE_MAX_LENGTH = 280;

export function normalizeNote(value: string): string {
  return value.trim().slice(0, NOTE_MAX_LENGTH).trimEnd();
}
