import en from "./en.json" with { type: "json" };
import fr from "./fr.json" with { type: "json" };
import lt from "./lt.json" with { type: "json" };

export const languages = { en: "English", fr: "Français", lt: "Lietuvių" };
export const messages = { en, fr, lt };
export const prefixFor = (lang) => (lang === "en" ? "" : lang + "/");

export function checkMessages(source, translation) {
	const slots = (text) => (text.match(/\{\w+\}/g) ?? []).sort().join();
	for (const key of new Set([
		...Object.keys(source),
		...Object.keys(translation),
	])) {
		if (
			!source[key]?.trim() ||
			!translation[key]?.trim() ||
			slots(source[key]) !== slots(translation[key])
		)
			throw Error("Invalid translation for " + key);
	}
}
for (const lang of Object.keys(languages)) checkMessages(en, messages[lang]);
