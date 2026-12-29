# ReelArchiver 2.1

Upgrading ReelKeep in place? Open chrome://extensions and click Reload on the existing card. Chrome may ask you to enable the extension and approve access to www.instagram.com. Close old extension pages. Existing Instagram tabs can be detected immediately. Reload Instagram once for the additional login observer. Open ReelArchiver from the Extensions menu on Instagram and pick the same backup folder once. Your existing filenames are recognized.

For a fresh install, unzip ReelArchiver.zip and keep the resulting folder. In chrome://extensions enable Developer mode and choose Load unpacked. Select the folder containing manifest.json. Refresh Instagram before using the extension.

## Backups

Choose a folder and allow read/write access. If Chrome offers persistent access, choose it for unattended runs. Set the quality and optionally a positive number of new videos per run. Leave the number blank for all videos in one run. Each carousel video counts separately. Start backup runs immediately.

Automatic backup is opt-in. Enabling it checks an already open Instagram tab. Loading www.instagram.com or switching back to its tab triggers a background check even with ReelArchiver closed. A page observer also looks for login transitions. A signed-in session is needed to read Saved. The status shows Automatic backup and the time of the last run. It uses the same folder, quality and count as manual backup. It scans the feed each time to catch missing files, including older ones. Simultaneous visits share one run. Keep Instagram open. You may close the settings page. Saving something while staying on the same page is picked up on the next visit.

One destination is shared across Instagram accounts in the same Chrome profile. Use separate profiles to keep archives separate. Switch off automatic backup to cancel an automatic run and disable future checks. Stop cancels only the current run.

Open the extension for progress and the last result. A ! badge means check the result. If Chrome forgets access, reconnect the folder. If Instagram refuses a request, automatic checks pause. Check your account, wait for any limits to clear and run a manual backup to resume. Use automatic collection only where authorized.

Best picks the largest pixel count among direct video links. 720p prefers the largest version whose shorter side is at most 720 pixels and falls back to the smallest available resolution. No transcoding, audio repair or separate adaptive streams. Some posts have only one version or no usable video. A saved post that is no longer accessible cannot be recovered.

Files use IG-<post code>_<slide number>.mp4 with ~ before each uppercase letter to avoid case collisions. Remove those markers and the trailing slide suffix to use the code at https://www.instagram.com/p/CODE/. Some posts use a numeric ID instead.

Stop cancels the current media transfer. A feed read may take up to 30 seconds to finish. An interrupted write may leave a zero-byte file, which is retried next time. Each run scans from the beginning. No automatic retries on access restrictions. If blocked, stop and check Instagram. This unofficial feed can change. Instagram restricts automated collection without express permission. Only use where authorized and respect creators' rights.

The Instagram host and scripting permissions let the extension detect visits and request Saved within the signed-in tab. A local folder handle is kept in IndexedDB. Settings and the last summary stay in the Chrome profile. Host permissions allow video downloads from Instagram and Facebook CDNs. No password entry, cookie export, analytics or third-party server. Local files remain even after unsaving. Removing the extension does not erase backups.

Swansea by Roger White is included for personal use. See fonts/ for license terms including commercial fees.

Developer test with Node 24 and a local MP4 fixture: node test.mjs /path/to/sample.mp4
