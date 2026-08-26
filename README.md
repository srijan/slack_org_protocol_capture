# Slack: Org Protocol Capture

Adds a button to each slack message hover menu that sends the message contents and some metadata to org capture protocol.

More details in the blog post: https://srijan.ch/capturing-slack-messages-directly-into-emacs-orgmode-inbox

![Screenshot showing the capture button in the popup menu for a slack message](screenshot1.png)

# Changelog

## v1.2

Fix silent failure in Firefox: guard the `isDesktop` check with `typeof` so the
click handler no longer throws ReferenceError when the userscript sandbox hides
Slack's page globals.

## v1.1

Support running inside Slack Desktop app.

## v1.0

Initial working version
