import { mkdtemp, realpath } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

class ConditionTimeoutError extends Error {}

export async function createCanonicalTempRoot(
	prefix = "browser-",
	parent = tmpdir(),
) {
	return mkdtemp(join(await realpath(parent), prefix));
}

/** Bounds the wait, including a pending predicate; it cannot cancel a caller's transport. */
export async function waitForCondition(
	check,
	{ timeoutMs = 10000, intervalMs = 50, description = "condition" } = {},
) {
	if (
		!Number.isFinite(timeoutMs) ||
		timeoutMs <= 0 ||
		!Number.isFinite(intervalMs) ||
		intervalMs < 0
	) {
		throw new RangeError(
			"Use a positive finite timeout and a nonnegative finite polling interval.",
		);
	}
	let stopped = false;
	let deadline;
	let pause;
	let wake;
	const timeout = new Promise((_, reject) => {
		deadline = setTimeout(
			() =>
				reject(
					new ConditionTimeoutError(`Timed out waiting for ${description}.`),
				),
			timeoutMs,
		);
	});
	const work = (async () => {
		while (!stopped) {
			const ready = await check();
			if (stopped) return false;
			if (ready) return true;
			await new Promise((resolve) => {
				wake = resolve;
				pause = setTimeout(resolve, intervalMs);
			});
		}
		return false;
	})();
	try {
		return await Promise.race([work, timeout]);
	} finally {
		stopped = true;
		clearTimeout(deadline);
		clearTimeout(pause);
		wake?.();
	}
}

async function readyAndVisible(send, sessionId, readyExpression = "true") {
	const value = await send(
		"Runtime.evaluate",
		{
			awaitPromise: true,
			expression: `(async () => document.visibilityState === 'visible' && Boolean(await (${readyExpression})) && document.visibilityState === 'visible')()`,
			returnByValue: true,
		},
		sessionId,
	);
	if (value.exceptionDetails)
		throw new Error("The browser readiness condition could not be evaluated.");
	return value.result?.value === true;
}

/** send(method, params, sessionId?) is supplied and bounded by the caller. */
export async function activateTargetAndWaitVisible(
	send,
	{ targetId, sessionId },
	waitOptions = {},
) {
	let activation;
	return waitForCondition(async () => {
		activation ??= Promise.resolve().then(() =>
			send("Target.activateTarget", { targetId }),
		);
		await activation;
		return readyAndVisible(send, sessionId);
	}, waitOptions);
}

export async function navigateAndWaitVisible(
	send,
	{
		url,
		targetId,
		sessionId,
		expectedURL = url,
		readyExpression = "document.readyState === 'complete'",
	},
	waitOptions = {},
) {
	let navigation;
	const destination = new URL(url).href;
	const expected = new URL(expectedURL).href;
	return waitForCondition(async () => {
		navigation ??= (async () => {
			const result = await send(
				"Page.navigate",
				{ url: destination },
				sessionId,
			);
			if (result.errorText)
				throw new Error(`Browser navigation failed: ${result.errorText}`);
			if (result.isDownload)
				throw new Error(
					"Browser navigation started a download instead of a document.",
				);
			if (!result.frameId)
				throw new Error("Browser navigation did not identify its frame.");
			await send("Target.activateTarget", { targetId });
			return result;
		})();
		const identity = await navigation;
		const { frameTree } = await send("Page.getFrameTree", {}, sessionId);
		const frame = frameTree?.frame;
		if (!frame || frame.id !== identity.frameId || !frame.url) return false;
		if (identity.loaderId && frame.loaderId !== identity.loaderId) return false;
		// Missing loaderId denotes same-document navigation; it still needs the committed frame/URL.
		const committed = new URL(frame.url);
		if (frame.urlFragment !== undefined) committed.hash = frame.urlFragment;
		if (committed.href !== expected) return false;
		const ready = `encodeURIComponent(location.href) === "${encodeURIComponent(expected)}" && (${readyExpression})`;
		return readyAndVisible(send, sessionId, ready);
	}, waitOptions);
}

export async function pressEnter(send, sessionId) {
	const key = {
		code: "Enter",
		key: "Enter",
		nativeVirtualKeyCode: 13,
		windowsVirtualKeyCode: 13,
	};
	try {
		await send(
			"Input.dispatchKeyEvent",
			{ ...key, text: "\r", type: "keyDown", unmodifiedText: "\r" },
			sessionId,
		);
	} finally {
		await send("Input.dispatchKeyEvent", { ...key, type: "keyUp" }, sessionId);
	}
}

/** Only pass a ChildProcess owned by this invocation; no PID lookup or descendant discovery occurs. */
export async function stopOwnedChild(
	child,
	{ graceMs = 3000, killMs = 1000 } = {},
) {
	if (
		![graceMs, killMs].every((value) => Number.isFinite(value) && value > 0)
	) {
		throw new RangeError("Use positive finite child cleanup timeouts.");
	}
	const exited = () => child.exitCode !== null || child.signalCode !== null;
	if (exited()) return;
	child.kill("SIGTERM");
	try {
		await waitForCondition(exited, {
			description: "owned child exit after SIGTERM",
			intervalMs: 10,
			timeoutMs: graceMs,
		});
	} catch (error) {
		if (!(error instanceof ConditionTimeoutError)) throw error;
		if (exited()) return;
		child.kill("SIGKILL");
		await waitForCondition(exited, {
			description: "owned child exit after SIGKILL",
			intervalMs: 10,
			timeoutMs: killMs,
		});
	}
}
