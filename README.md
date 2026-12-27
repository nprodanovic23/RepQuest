# RepQuest: how to put it online

Only one of you does this, once. You need a free GitHub account and a free Cloudflare account.

1. Unzip `RepQuest.zip` and open the folder until you see `package.json`, `wrangler.jsonc`, `src` and `public`.
2. On GitHub, open your repository and choose **Add file > Upload files** (or "uploading an existing file" if it is empty).
3. Select everything in the folder (Ctrl+A), drag it onto the page, wait for the files to load, and click **Commit changes**.
4. In Cloudflare, create an app from that repository. Name it `repquest`, leave the build command empty,
   keep `npx wrangler deploy` as the deploy command, turn preview builds off, and press **Deploy**.
5. You get an address like `https://repquest.yourname.workers.dev`. **That is your app.**
   A brand new address can take a few minutes to start working.

## On your phones

1. Open the address in **Chrome**, type your name, and tap Start.
2. Tap **Add to home screen**. If you don't see it, use Chrome's ⋮ menu.
3. Open RepQuest from the home screen and tap **Turn on** for notifications. Under **Me**, tap **Send a test**.
4. Go to **Friends**, tap **Send invite**, and send the link to your friend.
5. In a group, everyone adds everyone they want to see. You see challenges made by people you added.
6. Under **Me**, save your backup code somewhere. It is the only way back in if you lose your phone.

If notifications arrive late, set Chrome's battery use to "Unrestricted" in Android settings.

## Changing the app later

Change a file on GitHub and Cloudflare publishes the new version by itself. Your friends and streaks are kept.

- `public/` is what you see on the phone. Colours are at the top of `style.css`.
- `src/worker.js` is the server: friends, challenges, streaks and reminders.
