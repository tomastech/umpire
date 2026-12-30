# Producing an Umpire video

Start with the sentence a viewer should be able to finish after watching. “I can tell whether this fix works because I saw ___.” Choose a visible result and a second observation that would catch a false positive. For the language picker, an edited field kept “Café 42” after a switch, the untouched field translated, and a fresh visitor got a clean example. That contrast carried the whole film.

## Plan the screen time

Pick a starting shape below and adapt to the brief. Length and aspect ratio are separate choices. A short demo of both panes often works best in landscape. For vertical delivery, design a readable phone-sized action and return to the whole window for context. Keep the requested output formats.

| Film                                 | First beat                                                               | Middle                                                                                                         | Last beat                                                                             |
| ------------------------------------ | ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Walkthrough, 2–5 min                 | Show the outcome briefly, introduce the presenter, then send the prompt. | Follow one task through the work. Linger on a real choice, failing observation or adjustment. Repeat the test. | Show what the user approved, what changed and the strongest check actually completed. |
| Single feature, 20–60 s              | Lead with the specific problem in the first two seconds.                 | Perform one action and point out the result. Add one counterexample if it makes the point clearer.             | Land on the verified state and one useful takeaway.                                   |
| Tip or teaser, 8–20 s                | Start on the control or consequence.                                     | Make one change in the same framing.                                                                           | Hold the change. Use a short brand beat if it fits.                                   |
| Tutorial, comparison or release note | Identify who needs the feature and where to start.                       | Match the page, data, theme and width across comparisons. Show one reproducible workflow per chapter.          | Leave the viewer with the setting, command or next action they can use.               |

Use the [prompt templates](prompts.md) to prepare a private runbook. For each scene record the question, action, exact label to watch, expected result, failure branch, permission boundary and shot to hold. A release-themed video can use already released material. The topic itself grants no authority to deploy.

## Rehearse the fragile part

For a consequential live run, rehearse in a separate chat. Verify the starting revision. Use a disposable local copy with its own Git directory, no push destination, separate tracker and synthetic fixture. Confirm that the CLI, browser server and visible board all use that copy. If the chat widget uses the real tracker, show the isolated board in the pane instead. Stop on uncertain isolation. For a read-only tutorial, rehearse from a clean sample state and reset between attempts.

Run the critical path twice. Include a reset or clean visit and recovery from an expired preview where applicable. Log the true controls, unavoidable human actions, dead time, mismatches and evidence. Rehearsal footage and results stay separate from the real run. Carry forward the method, then verify the actual build, ports, labels, permissions and review policy again.

## Before pressing Record

- [ ] Prepare a fresh chat, quiet desktop, synthetic data and a private destination outside the repository. Close unrelated tabs and mute notifications. Keep credentials, private messages and account menus off screen.
- [ ] Frame the whole ChatGPT window. Give the left conversation enough width for inline task and PR cards. Keep the integrated browser visible on the right. Lock the theme, split, display scale and window position. Test a five-second capture at playback size.
- [ ] Verify a visible click in the intended tab. Reuse it where possible. After opening a tab, select it, verify focus, read the expected heading and confirm the pane actually changed. A background test can provide evidence while the integrated browser shows the action.
- [ ] Stage the prompt, decide where the session must stop and have a cue for resuming. Record a few seconds before sending. Keep recording past the last state change. If splitting at an approval, preserve the window layout and capture the decision and resulting state in the next file.

## Film evidence a viewer can follow

Explain the check, carry it out and let the viewer read the result. Hold useful states for a couple of seconds. Prefer the actual controls and inline cards to terminal output. Check the surrounding labels, empty and reset states, keyboard behavior and narrow layout if they matter. A passing selector can coexist with a broken sidebar.

**Guided verification.** When this is the story, use the installed Umpire Verify workflow. Confirm the guide, original and candidate revisions, role and fixture. Show a checkpoint in **Live preview**. On a real discrepancy, use **Inspect** while the failure is visible. Pin the relevant element, inspect the captured still for private data or missing controls, and describe expected versus observed behavior. Check the captured steps in **Findings**. Promote one finding to a local regression task only within scope. Reuse its ID.

**Replay.** Check the assertion target. The field that accepted a search term and the link the test expects can be different elements. For a supported disposable journey, reproduce twice on the original. Replay the last good action and the first mismatch. Run the same assertion twice on the distinct fix, replay the corrected frame, and return to the live guide. Show automated and human decisions separately. Leave Confirm, Reject and reviewer acceptance to the person responsible. If unsupported, show the manual comparison and name the gap. If everything passes, use a real edge case. Never invent a regression.

**Delivery.** Show only authorized stages. For an actual PR, check the selected screenshots, visible checks, current head and base, destination and merge consequences. Pause at the agreed gate. Recheck the revision and approvals after any interruption. A new revision needs fresh evidence. If approved and actually deployed, open the public URL from chat and repeat the original check on the public build. Finish with the evidence and live result together. If the run stopped earlier, end on that precise state.

## Edit from visible events

1. Keep originals immutable. Probe streams, source frame sizes, actual durations, rotation and audio. For each file mark the prompt submission, first reply, decisive clicks, changed pixels, readable holds, approvals and final state. Inspect the seconds **after** the apparent ending. Save file-specific in/out times separately from movie time.
2. Cut the wait between submission and first reply. Remove blank tab loads, duplicated explanations and long cursor travel. Cut directly to the stable comparison when accelerated scrolling makes screenshots unreadable. Keep cause, decision and consequence in order. A brief result teaser can precede the prompt.
3. Use the full window over subdued Printworks artwork as home framing. Ease into selected details just before they change, hold and return. Good candidates include a pinned field, the replay target and the merged badge. Use an ink wipe for a change of chapter. Keep normal clicks quiet. Preserve screen pixels wherever possible. Treat actual private URL paths, credentials and unrelated private data narrowly. Check every frame of a moving mask. A native “Browser open in side panel” placeholder is part of the recording.
4. Time the edit to the accepted speech. Join at quiet breaths, keep pitch and speaking rate, and move picture cuts to the words that name the action. Remove excess silence before compressing useful evidence. Use the supplied score sparingly around the brand marks, transitions and close. Avoid competing with the closing line.

## Narration and pickups

Draft from the actual cut. Use plain first-person English for Tomas unless requested otherwise. Say where to look and why the change matters. “Watch the third result when the query changes.” Give it a beat. “There it is.” Keep exact technical labels, short contractions and the presenter’s real role. Say “I approved the merge” only if that decision was recorded or independently confirmed.

For a personal opener, write “Hi, I’m Tomas” on screen. For an English HeyGen reading use “Hi, I’m Thomas” in the speech input so the stress falls on the first syllable. Keep **Tomas** in all viewer-facing text. Treat foreign labels, acronyms and numbers as listening checks. Keep separate speech input and display text. Label new copy for a silent recording as scripted narration.

Reuse accepted audio where possible. For requested HeyGen narration, discover the current narration workflow and verify the active private Tomas voice in the current workspace. Resolve ambiguity before using a clone. Present the exact spoken text, pronunciation changes, voice and take count for approval unless already authorized for this script. Send only the approved text and settings. The previous English read used speed 1.07, pitch variance 1.06, full expressiveness, provider-selected model and word timestamps. Listen to the entire returned take. Save the WAV and timing data privately without signed URLs. Recover the same asset after a download failure. For a misread, reuse a clear occurrence or request permission for the smallest replacement phrase. Never spend another take on an uncertain result without checking its status and authorization.

## Final pass

- Watch at normal speed and intended display size. Check the first response, every focus change, zoom edges, blank flashes, screenshot comparisons, final sentence and music tail. Listen on speakers or headphones. Compare the close to the promise made at the start.
- Verify the final movie decodes throughout. Check for audio drift at the opening, middle and last spoken line. Use selectable captions, one or two lines, usually up to 42 characters per line and about 20 characters per second. Preserve names and command spelling. Time both sidecars from movie zero, including any intro.
- Open the extracted offline player in Chromium and WebKit where available. Play, pause, seek using chapters, toggle captions and enter fullscreen. Check a narrow viewport and the download links. Verify the ZIP contains only intended deliverables. Keep raw takes, private evidence, session information, tool responses and credentials outside the package. Report untested environments and any genuine limitations.
