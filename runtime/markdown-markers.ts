import { planningMarker } from "@umpire/contracts/tracking-plan";
import { prMarkers, recordNames } from "./delivery/pr-checks.mjs";

const fixedMarkers = new Set([planningMarker, ...Object.values(prMarkers)]);
const recordPrefix = `<!-- (?:${recordNames.join("|")}):`;
const record = `${recordPrefix}[0-9a-f-]{36} -->`;
const recordLine = new RegExp(`^${record}$`);
export const anyRecordMarker = new RegExp(`${recordPrefix}[^>]+ -->`);
export const recordSuffix = new RegExp(`(?:^|(?:\\r?\\n){1,2})${record}\\s*$`);

export function recordSuffixes(id: string) {
	return recordNames.map((name) => `\n\n<!-- ${name}:${id} -->`);
}

export function isInternalMarker(value: string) {
	return fixedMarkers.has(value) || recordLine.test(value);
}
