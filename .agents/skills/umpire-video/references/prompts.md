# Fresh-chat prompts

Replace bracketed text before pasting. Give the user just the prompt for the next step. Keep only the permissions the user chose. A template, rehearsal or recording plan cannot grant authority. The filming prompts use `$umpire` for the real work. The producer prompts use `$umpire-video` for planning and editing.

## Plan before recording

```text
$umpire-video Plan a [runtime] video for [audience] about [feature or idea].
The viewer should leave knowing how to [outcome]. The proof is [observable
change] and the counterexample is [control]. Use [source project or fixture].

Keep planning local. Inspect the actual workflow and available assets.
Give me a scene list with a visible action, evidence, narration idea and
estimated length for each beat. Flag what still needs rehearsal. Prepare a
recording checklist and one short prompt I can paste in a fresh chat.
Stop before implementing, recording, generating speech or publishing.
```

Save a private shot list. Use one row per result. Keep the assigned proof and the observed proof separate.

| Beat    | Action and result to hold      | Source file and in/out | Narration cue      | Decision or fallback  |
| ------- | ------------------------------ | ---------------------- | ------------------ | --------------------- |
| Opening | [preview the payoff]           | [file, seconds]        | [why it matters]   | [safe teaser]         |
| Test    | [change one input and observe] | [file, seconds]        | [where to look]    | [unexpected result]   |
| Close   | [repeat the original test]     | [file, seconds]        | [what is now true] | [last verified state] |

## Rehearse in a separate chat

```text
$umpire Rehearse [workflow] using [private runbook] as planning material.
Use a disposable local copy of [project] at [verified base], an isolated
tracker and [synthetic data]. Confirm isolation before starting. You may
[specific local actions] in that copy only. Keep the original checkout and
tracker untouched. No external writes, recording, uploads or voice generation.

Keep this chat visible beside the integrated browser. Run [critical path]
twice from a clean start and recover from [failure or reset]. Show [target]
and [control]. Practise stopping at [gate] without taking the gated action.
Report a go/no-go, timings, evidence, blockers and exact operator cues.
End the rehearsal here.
```

## Film a feature walkthrough

```text
$umpire [Implement the feature in one concrete sentence.] When I [action],
I should see [result]. If I [counterexample], I should see [control].
Use [project and scope]. Keep explanations in [language].

I’m recording the whole ChatGPT window. Show the real task, first pass,
any adjustment and retest in this chat’s visible integrated browser. Reuse
the current tab. If a new tab is needed, focus it and verify its heading
before continuing. Let each important result settle long enough to read.

Use [guide and fixture]. If a real check fails, use Inspect on the visible
failure, check the target, and show the original and fixed replays where
supported. Leave human decisions to me. Finish by repeating the first check.

You may [authorized local work]. Stop at [explicit boundary] and report
the result, evidence and what still needs my decision. Keep all work local.
```

For an explicitly authorized PR run, replace the final paragraph with a scoped grant. A draft can make files and screenshots public. Confirm the intended destination and allowed actions before including them.

```text
For this run only, you may [exact allowed actions] on [scope] in [repository]
targeting [base]. Use [tracking route]. Pause for required publication and
review decisions. Show the checks, PR number, reviewed head and base, and
what merging will trigger. Stop before merge. No queueing, auto-merge,
deployment or release is authorized.
```

When filming an approved deployment, start a second capture before the user answers. Record the actual reply, revision recheck, merge, deployment and live verification. Skip the delivery sequence entirely for local-only videos.

## Film a tip or comparison

```text
$umpire Show me how to [one operation] with [disposable example].
Keep the chat and integrated browser together. Start with [before state].
Use [real control], let me read [result], then [reset or counterexample].
Explain the one decision I need to understand. Use only [allowed actions].
Stop with [proof] visible. No source edits or external changes.
```

## Cut an existing recording

```text
$umpire-video Edit [recording files in order] into a [runtime and format]
video for [audience]. The key question is [question]. Preserve [essential
evidence]. Use [approved take or draft narration for my review]. Keep the
whole ChatGPT window as the main view, use short zooms on the decisive
details and return to both panes for the finish. Remove waits and inspect
the footage just past the apparent end. Keep the voice conversational.

Use the Umpire artwork and review player. Include chapters, synchronized
captions, available audio and script, and an offline ZIP. Keep the source
files and previous cuts intact. Work locally. Ask before spending any new
speech quota. Do not publish.
```

For a short cut from an existing walkthrough, replace the first paragraph with the following.

```text
$umpire-video Make a [duration] highlight from [approved master or source].
Open on [payoff], show [single action], and finish on [proof]. Keep the
original meaning and who made each decision. Reuse [approved audio].
Remove duplicate bookends, rebase captions and chapter times to this cut,
and keep [specific target] legible at [intended viewing size].
```

## Revise without starting over

```text
$umpire-video Revise [existing cut and edit plan]. Keep [approved beats].
At [time] change [specific timing, pronunciation, emphasis or framing].
Preserve the accepted voice elsewhere. Show me the exact wording of any
needed pickup before generating it. Save a new version, recheck the joins,
caption offsets, closing shot and offline player, and link the finished cut.
```
