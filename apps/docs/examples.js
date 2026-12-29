window.setupExamples = () => {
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
		draft.textContent =
			prompt || "Complete the required fields to create your prompt.";
		draft.nextElementSibling.disabled = !prompt;
		draft.nextElementSibling.textContent = "Copy";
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
					? `$umpire Plan this task locally and stop before editing code.\n\nTask: ${goal}\nExpected result: ${expected}`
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
			const journey = `Start: ${start.value.trim()}

${actions.map((step, i) => `${i + 1}. ${step}`).join("\n")}

Original failure: ${failure.value.trim()}
Expected result: ${expected.value.trim()}`;
			renderDraft(
				regression,
				`$umpire verify Prepare a guided browser check. Confirm the original and fixed revisions, role and test data with me first.

${journey}

Use the same steps on both builds. Record what you observe on each, including any blocker. Leave the acceptance decision to me.`,
				`# Regression check

${journey}

## Evidence

- [ ] Confirm the environment, browser, role and test data.
- [ ] Reproduce the original failure. Record revision and observed result.
- [ ] Repeat on the fixed revision with the same data.
- [ ] Compare the actual result with the expected result.
- [ ] Attach the evidence and request a reviewer decision.

Original revision and result:

Fixed revision and result:

Reviewer and decision:`,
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
			report(
				owner.selectedIndex === 0
					? "Select an owner to start the check."
					: "Open a task, then close it.",
			);
		}
		verify.onchange = filterBoard;
		verify.onreset = () => requestAnimationFrame(filterBoard);
		for (const task of tasks) {
			task.onclick = () => {
				document.getElementById("task-title").textContent =
					task.firstChild.textContent;
				document.getElementById("assigned").textContent =
					`Assigned to ${task.dataset.owner}`;
				detail.showModal();
			};
		}
		detail.onclose = () => {
			const before = owner.value;
			if (owner.selectedIndex === 0) return;
			if (build.value === "Original") owner.selectedIndex = 0;
			filterBoard();
			if (before === owner.value)
				report(
					`Passed. The filter stayed on ${before}. Only ${before}’s task is visible.`,
					"pass",
				);
			else
				report(
					`Failed. The filter changed from ${before} to ${owner.value}. Choose Fixed and try again.`,
					"fail",
				);
		};
	}
	const review = document.getElementById("review");
	if (review) {
		function composeReview() {
			const { target, focusArea, notes, check, accepted, merge } =
				review.elements;
			if (check.value === "Not run")
				report("Run the browser check on this revision.");
			else if (check.value === "Failed")
				report("Blocked. Fix the regression and rerun the check.", "fail");
			else if (!accepted.checked)
				report("Waiting for the reviewer to accept this revision.");
			else if (!merge.checked)
				report(
					"Accepted. Stop before merging until the owner gives permission.",
				);
			else
				report(
					"Ready to merge in this example. A release still needs separate approval.",
					"pass",
				);
			if (!target.value.trim() || !focusArea.value.trim()) {
				renderDraft(review, "");
				return;
			}
			const brief = `Change: ${target.value.trim()}
Review focus: ${focusArea.value.trim()}
Browser check: ${check.value}
Evidence: ${notes.value.trim() || "No evidence attached"}
Reviewer acceptance: ${accepted.checked ? "Reported" : "Pending"}
Merge permission: ${merge.checked ? "Reported" : "Pending"}`;
			const next = result.textContent;
			const mark = (ready) => (ready ? "x" : " ");
			renderDraft(
				review,
				`$umpire review Check the change against its base. Confirm the current head and check these reported details independently.

${brief}

Next step: ${next}
Report findings, remaining checks and who needs to decide. Stop before making changes, posting a review or merging.`,
				`# Review checklist

${brief}

## Next step

${next}

- [ ] Confirm the base and head revision.
- [${mark(check.value === "Passed")}] Browser check passed on this revision.
- [${mark(accepted.checked)}] Reviewer accepted this revision.
- [${mark(merge.checked)}] Owner authorized the merge.

These are reported states. Verify evidence and permissions before acting.`,
			);
		}
		review.oninput = composeReview;
		review.onreset = () => requestAnimationFrame(composeReview);
		composeReview();
	}
};
