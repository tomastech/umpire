import { element } from "./dashboard-board.ts";
import { taskDescription } from "./task-description.ts";

type Fields = { title: string; body: string };
type Task = Fields & { id: string; revision: number };

export function taskEditor(
	save: (fields: Fields, task?: Task) => Promise<void>,
) {
	const dialog = element<HTMLDialogElement>("task-editor");
	const title = element<HTMLInputElement>("task-title");
	const description = taskDescription();
	const submit = element<HTMLButtonElement>("save-task");
	const cancel = element<HTMLButtonElement>("cancel-task");
	const status = element("editor-status");
	let editing: Task | undefined;

	function open(task?: Task) {
		editing = task;
		title.value = task?.title ?? "";
		void description.open(task?.body ?? "");
		element("editor-heading").textContent = task ? "Edit task" : "New task";
		status.hidden = true;
		dialog.showModal();
		title.focus();
	}
	element("new-task").addEventListener("click", () => open());
	cancel.addEventListener("click", () => dialog.close());
	dialog.addEventListener("cancel", (event) => {
		if (submit.disabled) event.preventDefault();
	});
	title.addEventListener("keydown", (event) => {
		if (event.key === "Enter" && !event.isComposing) submit.click();
	});
	submit.addEventListener("click", async () => {
		if (submit.disabled) return;
		title.value = title.value.trim();
		if (!title.reportValidity()) return;
		const body = description.value();
		if (body.length > 24_000) {
			status.textContent = "Use 24,000 characters or fewer in the description.";
			status.hidden = false;
			return;
		}
		submit.disabled = true;
		cancel.disabled = true;
		title.readOnly = true;
		description.setBusy(true);
		try {
			await save({ body, title: title.value }, editing);
			dialog.close();
		} catch {
			status.textContent =
				"Save could not be confirmed. Check the board before trying again.";
			status.hidden = false;
		} finally {
			submit.disabled = false;
			cancel.disabled = false;
			title.readOnly = false;
			description.setBusy(false);
		}
	});
	return open;
}
