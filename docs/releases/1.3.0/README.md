# Umpire 1.3.0 · From a missed detail to a regression test

Search for **colour** in Print Studio, open the proof and press **Escape**. The task closes. So far, so good. But where did the search go?

Umpire 1.3.0 lets you catch that moment, show someone else what happened and turn it into a Playwright test.

## Stay in the app

Start a check from a dashboard task. In **Live preview**, the guide points to the next control. Interact with the app to take over. When you finish the expected step, Playwright picks up where you left off in the same browser session.

![A yellow pointer connects the highlighted Prepare the colour proof card to step two in Live preview.](live-preview.png)

## Pin what went wrong

Choose **Inspect** and pin the empty search field. Review the steps, add what you expected and create a regression task with the annotated screenshot. Found something unrelated? Save it separately or **Keep exploring** after the last check.

![An Inspect pin marks the empty search field next to the expected behaviour and three steps to reproduce it.](inspect.png)

## Prove the fix

Open the new task and choose **Reproduce & generate test**. For a supported single-page guide, Umpire runs the approved steps twice on the original build. You can download the Playwright test and replay the failure right from the task.

With a fixed build connected, choose **Verify fix**. Here the same test failed twice before the fix and passed twice afterwards. The search now keeps **colour** when the task closes.

![The regression task shows Reproduced and Fix verified, with separate replays of the original and fixed builds.](verify-fix.png)

## Check the whole release

Open the **Verification library** from the dashboard. Run the latest guides together, narrow the list to pre-release work or look back through earlier versions. In Print Studio, two guides passed and one caught the missing search.

![The Verification library shows three Print Studio guides, two passing results and a failed search check.](library.png)

Choose **Replay failure** to see the first failed check. **Verify fix in Live preview** can run the preceding steps for you. You still decide what to approve.

![Replay highlights the empty filter after Escape and offers Verify fix in Live preview.](replay-failure.png)

---

**Upgrading from 1.2?** Replace `umpire web-guide` with `umpire verify` in your scripts. Start with `umpire verify --help` or follow the [guided verification walkthrough](../../../skills/verify/references/guided-web.md).
