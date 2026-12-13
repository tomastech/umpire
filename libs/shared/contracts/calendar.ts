export function dateKey(date: Date) {
	return [
		date.getFullYear(),
		String(date.getMonth() + 1).padStart(2, "0"),
		String(date.getDate()).padStart(2, "0"),
	].join("-");
}

export function dayAfter(date: Date, days: number) {
	const result = new Date(date);
	result.setDate(result.getDate() + days);
	return result;
}

export function nextFriday(today = new Date()) {
	return dateKey(dayAfter(today, (5 - today.getDay() + 7) % 7 || 7));
}
