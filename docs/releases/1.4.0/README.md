# Umpire 1.4.0 · Who can leave a comment?

Open **A lake before the last light** in Fieldnotes. Anyone can read it. At the end of the article, a guest sees **Sign in to comment**. After signing in, should everyone see a **Post** button?

Umpire 1.4.0 lets you check the same page as a guest, an Editor and a Reader without sharing credentials in chat.

![The public Fieldnotes article ends with Sign in to comment.](guest.png)

## Come back to the same article

Choose **Sign in to comment** as an Editor. Fieldnotes asks for an email on one screen and a password on the next. Playwright follows the saved steps, checks the role and returns to the article. **Post sample comment** is available. Signing in hasn't posted anything.

[Set up a private test profile](../../../skills/verify/references/authentication.md) in your terminal. Umpire saves the reviewed steps and credentials in the system credential store, including Apple Keychain on macOS. Each profile belongs to one project directory, site, environment and role. Use separate accounts for development and pilot.

![The Editor returns to the same article and can now post a sample comment.](../../umpire-secrets.png)

## Try the same check as a Reader

Start a fresh session as a Reader. This time one form takes you straight to the admin dashboard. Choose **Show client details**. You can inspect Juniper Studio, but **Edit client** stays disabled. Follow **Read article** and the comment button is gone. The sandbox also rejects attempts to write either change on the server.

In a guided review, open **Live preview** in the integrated browser. Playwright signs in before the first step and checks the page in the background. You decide whether each result passes.

![The Reader can expand Juniper Studio details. Change preference and Edit client are both disabled.](reader.png)

## Stop before saving

In Fieldnotes’ simulated production environment, sign in yourself and approve the simulated MFA prompt. Try changing your reading preference from **Comfortable** to **Compact**. Choose **Cancel** to keep the original setting. Even if you confirm, editing Juniper Studio needs a separate decision.

Umpire rejects production profiles. On a real production site, you handle sign-in, MFA and every change yourself.

![Fieldnotes asks for confirmation of one reading preference change and offers Cancel.](approval.png)

---

**Try it locally.** Follow the [Fieldnotes sandbox walkthrough](../../../apps/sandbox/README.md) in the Umpire repository. No real account is required. For your own project, run `umpire verify auth --help` to get started.
