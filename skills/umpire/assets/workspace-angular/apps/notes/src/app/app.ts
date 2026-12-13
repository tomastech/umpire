import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NotesPage } from '@workspace/notes-feature';

@Component({
  selector: 'note-root',
  imports: [NotesPage],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '<note-notes-page />',
})
export class App {}
