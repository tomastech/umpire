export const stageLabels = {
	backlog: "Backlog",
	blocked: "Blocked",
	done: "Done",
	"in-progress": "In progress",
	"in-review": "Needs Review",
	ready: "Ready",
};

type MetadataField = [label: string, value: string | Node | null | undefined];

export function metadataCaption(value: string) {
	const caption = document.createElement("span");
	caption.className = "widget-metadata-caption";
	caption.textContent = value;
	return caption;
}

export function metadataRow(label: string, value: string | Node) {
	const row = document.createElement("div");
	row.className = "widget-metadata-row";
	const term = document.createElement("dt");
	term.textContent = label;
	const detail = document.createElement("dd");
	detail.append(value);
	row.append(term, detail);
	return row;
}

export function metadataList(fields: MetadataField[]) {
	const list = document.createElement("dl");
	list.className = "widget-metadata";
	for (const [label, value] of fields) {
		if (value) list.append(metadataRow(label, value));
	}
	return list;
}
