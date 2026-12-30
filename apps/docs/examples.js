window.setupExamples = (text) => {
	const format = (message, values) =>
		message.replace(/\{(\w+)\}/g, (_, key) => values[key]);
	const result = document.querySelector("output");
	function report(message, state = "pending") {
		if (result.textContent === message) return;
		result.textContent = message;
		result.dataset.state = state;
		if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
			result.animate(
				[
					{ opacity: 0.6, transform: "translateX(-4px)" },
					{ opacity: 1, transform: "none" },
				],
				{ duration: 180, easing: "ease-out" },
			);
		}
	}

	function renderDraft(form, prompt, checklist) {
		const draft = form.querySelector("pre");
		draft.textContent = prompt || text.required;
		draft.nextElementSibling.disabled = !prompt;
		draft.nextElementSibling.textContent = text.copy;
		const download = form.querySelector("[data-download]");
		if (!download) return;
		download.disabled = !prompt;
		download.onclick = () => {
			const link = document.createElement("a");
			link.download = download.dataset.download;
			link.href = URL.createObjectURL(
				new Blob([`${checklist}\n`], { type: "text/markdown;charset=utf-8" }),
			);
			link.click();
			setTimeout(() => URL.revokeObjectURL(link.href), 1000);
		};
	}

	const taskForm = document.getElementById("plan");
	if (taskForm) {
		function updatePrompt() {
			const { task, result } = taskForm.elements;
			const goal = task.value.trim();
			const expected = result.value.trim();
			renderDraft(
				taskForm,
				goal && expected
					? `$umpire ${text.planInstruction}\n\n${text.task}: ${goal}\n${text.expected}: ${expected}`
					: "",
			);
		}
		taskForm.oninput = updatePrompt;
		taskForm.onreset = () => requestAnimationFrame(updatePrompt);
		updatePrompt();
	}
	const regression = document.getElementById("regression");
	if (regression) {
		function composeCheck() {
			const { start, steps, failure, expected } = regression.elements;
			const actions = steps.value
				.split("\n")
				.map((line) => line.trim())
				.filter(Boolean);
			if (
				!start.value.trim() ||
				!actions.length ||
				!failure.value.trim() ||
				!expected.value.trim()
			) {
				renderDraft(regression, "");
				return;
			}
			const journey = `${text.startLabel}: ${start.value.trim()}

${actions.map((step, i) => `${i + 1}. ${step}`).join("\n")}

${text.originalFailure}: ${failure.value.trim()}
${text.expected}: ${expected.value.trim()}`;
			renderDraft(
				regression,
				`$umpire verify ${text.prepare}\n\n${journey}\n\n${text.compare}`,
				`# ${text.regressionList}\n\n${journey}\n\n${text.evidenceList}`,
			);
		}
		regression.oninput = composeCheck;
		regression.onreset = () => requestAnimationFrame(composeCheck);
		composeCheck();
	}
	const verify = document.getElementById("verify");
	if (verify) {
		const { build, owner } = verify.elements;
		const tasks = verify.querySelectorAll("[data-owner]");
		const detail = document.getElementById("task-detail");

		function filterBoard() {
			for (const task of tasks)
				task.hidden =
					owner.selectedIndex !== 0 && task.dataset.owner !== owner.value;
			report(owner.selectedIndex === 0 ? text.chooseOwner : text.openOne);
		}
		if (owner.selectedIndex !== 0) filterBoard();
		verify.onchange = filterBoard;
		verify.onreset = () => requestAnimationFrame(filterBoard);
		for (const task of tasks) {
			task.onclick = () => {
				document.getElementById("task-title").textContent =
					task.firstChild.textContent;
				document.getElementById("assigned").textContent = format(
					text.assigned,
					{ owner: task.dataset.owner },
				);
				detail.showModal();
			};
		}
		detail.onclose = () => {
			const before = owner.value;
			if (owner.selectedIndex === 0) return;
			if (build.selectedIndex === 0) owner.selectedIndex = 0;
			filterBoard();
			if (before === owner.value)
				report(format(text.stayed, { owner: before }), "pass");
			else
				report(
					format(text.changed, { all: owner.value, owner: before }),
					"fail",
				);
		};
	}
	const review = document.getElementById("review");
	if (review) {
		function composeReview() {
			const { target, focusArea, notes, check, accepted, merge } =
				review.elements;
			if (check.selectedIndex === 0) report(text.runCheck);
			else if (check.selectedIndex === 1) report(text.blocked, "fail");
			else if (!accepted.checked) report(text.waiting);
			else if (!merge.checked) report(text.stopMerge);
			else report(text.ready, "pass");
			if (!target.value.trim() || !focusArea.value.trim()) {
				renderDraft(review, "");
				return;
			}
			const brief = format(text.brief, {
				acceptance: accepted.checked ? text.reported : text.pending,
				check: check.value,
				focus: focusArea.value.trim(),
				notes: notes.value.trim() || text.none,
				permission: merge.checked ? text.reported : text.pending,
				target: target.value.trim(),
			});
			const next = result.textContent;
			const mark = (ready) => (ready ? "x" : " ");
			renderDraft(
				review,
				`$umpire review ${text.reviewInstruction}\n\n${brief}\n\n${text.next}: ${next}\n${text.reviewStop}`,
				`# ${text.reviewList}

${brief}

## ${text.next}

${next}

- [ ] ${text.revisions}
- [${mark(check.selectedIndex === 2)}] ${text.browserPass}
- [${mark(accepted.checked)}] ${text.accepted}.
- [${mark(merge.checked)}] ${text.authorized}.

${text.verifyReported}`,
			);
		}
		review.oninput = composeReview;
		review.onreset = () => requestAnimationFrame(composeReview);
		composeReview();
	}
};
