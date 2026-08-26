# Slack: Org Protocol Capture

Adds a button to each slack message hover menu that sends the message contents and some metadata to org capture protocol.

More details in the blog post: https://srijan.ch/capturing-slack-messages-directly-into-emacs-orgmode-inbox

![Screenshot showing the capture button in the popup menu for a slack message](screenshot1.png)

# Configuration

Both settings live in the userscript manager's own storage, so you configure
them without editing the script and they survive an update. Open the
Violentmonkey (or Tampermonkey) popup on a Slack tab and pick the command:

| Command | Sets | Default |
|---------|------|---------|
| Set org-protocol template key… | The `template` parameter sent to org-protocol, e.g. `p` | empty — Emacs falls back on `org-protocol-default-template-key` |
| Set capture body format… | Layout of the captured body | `{sender}: {message}` |

The body format understands `{sender}`, `{message}` and `{link}`, so

```
{message}

From {sender} at {link}
```

captures the message first and the attribution underneath. Setting a value
back to its default clears it again.

# Changelog

## v2.0 (unreleased)

Pre-release builds carry a `2.0.0-beta.N` version, bumped on each change so
installed copies still auto-update; `2.0.0` goes on the release commit.

Capture from the Today page as well as the message list. Rows in To-dos (both
the AI suggested and the Later tab) and in Highlights get the same button in
their hover toolbar:

- An AI-suggested to-do captures the sender, the to-do text and a permalink to
  the message it came from.
- A Later row captures the preview Slack shows, which is truncated — the
  permalink is the point of capturing one. The row holds no permalink anywhere
  in the DOM, so it is rebuilt from the channel and timestamp in the row's id,
  against the workspace host remembered from any permalink seen earlier.
- A highlight is a summary rather than a message, so it has no sender of its
  own; it captures the summary text and links out through the first of the
  citation chips it was drawn from.

Add a configurable org-protocol template key and body format, stored by the
userscript manager and set from its popup menu — see [Configuration](#configuration).
Declaring grants for that storage turns the sandbox on, so the Slack Desktop
check now reaches `isDesktop` through `unsafeWindow`.

Keep hyperlinks in the captured message. `innerText` dropped every `<a>` href,
so a message like "please complete this survey" arrived in org with the link
gone. Links are now rewritten as org-mode `[[url][text]]`, with square brackets
percent-encoded in the URL and swapped for curly braces in the description so
the link syntax stays valid.

Capture the message types the old selectors could not reach:

- The sender came from a hidden accessibility span that Slack only renders for
  the occasional message, so on most messages the click threw and did nothing.
  It now reads `message_sender_name`, which every message has. As a side
  effect the captured line no longer starts with a doubled `::`.
- Block Kit messages (bots and apps) have no `p-rich_text_section`, and a
  multi-block message has several of them, so bot posts were uncapturable and
  long messages were truncated to their first block. The message body now
  comes from `message-text`.
- Attached photos, videos and documents live outside the message text and were
  dropped. Each file is now appended as an org link to its `files.slack.com`
  URL.
- Deleted-message tombstones have no permalink; the button is now a no-op on
  them instead of throwing.

## v1.2

Fix silent failure in Firefox: guard the `isDesktop` check with `typeof` so the
click handler no longer throws ReferenceError when the userscript sandbox hides
Slack's page globals.

## v1.1

Support running inside Slack Desktop app.

## v1.0

Initial working version
