# Review the contribution board locally

From web/ with Node 24, run `npm ci`, then `node scripts/contribution-preview.mjs`.
Open [the invitation](http://127.0.0.1:5194/#contribute) and choose **Explore bugs and ideas**.
Opening the root signs this browser into a sample account on loopback. This
preview uses the normal Effect UI, Worker handlers and migrations against an
in-memory SQLite database. Stopping the process discards all changes.
No mail, GitHub credentials, remote D1 or deployment is needed.

1. Open the bug and compare #201 (unknown), #202 (manual only) and #203
   (manual approval and a negative signal). All three are fixtures. Their
   code links illustrate the URL format and do not point to verified work.
2. Choose **Build on this attempt** under #203. Look for its exact revision
   in the text. Deny clipboard access to try manual copying.
3. Return to the board, suggest an idea and publish it locally. Reload the
   item URL. Paste the sample links ending in /pull/101 and /pull/102, then
   repeat the second. Two attempts should remain. The sample numbers can
   each belong to only one item. Restart the preview for a clean board.
4. In another browser without the sample cookie, open the item URL directly.
   You can read and copy. Posting requires sign-in.

The regular Worker checks public PR metadata when a link is submitted or
resubmitted, without credentials, against the public repository
(theMTset/simply-curious); a request whose base isn't effect-ui-port fails
closed. Each member may post 5 entries and ask for 20 GitHub lookups an hour
(migration 0020). There is no background sync. Test summaries, preview URLs,
manual decisions and released signals are optional per-revision records.
There is no reviewer editor or live calibration integration in this version.
The demo seeds these records locally. Never store pending targets in them.
