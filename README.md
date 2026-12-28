# RepQuest: how to put it online

Only one of you does this, once. You need a free GitHub account and a free Cloudflare account.

1. Unzip `RepQuest.zip` and open the folder until you see `package.json`, `wrangler.jsonc`, `src` and `public`.
2. On GitHub, open your repository and choose **Add file > Upload files** (or "uploading an existing file" if it is empty).
3. Select everything in the folder (Ctrl+A), drag it onto the page, wait for the files to load, and click **Commit changes**.
4. In Cloudflare, create an app from that repository. Name it `repquest`, leave the build command empty,
   keep `npx wrangler deploy` as the deploy command, turn preview builds off, and press **Deploy**.
5. You get an address like `https://repquest.yourname.workers.dev`. **That is your app.**
   A brand new address can take a few minutes to start working.

## Updating from an earlier version

The database upgrades itself the first time someone opens the new version.
**Coming from a version before XP and levels, everyone starts from zero, once:** logged workouts, streaks, tokens, achievements,
weekly results and chats are deleted for good. Accounts, friends and challenges are kept.

1. On GitHub, open your repository and choose **Add file > Upload files**.
2. Open this folder, press Ctrl+A, drag everything onto the page and click **Commit changes**.
   If you see folders called `node_modules` or `.wrangler`, leave them out.
3. Wait a minute or two, then close RepQuest on your phone and open it again.
4. Open a chat and enter your password once, so your messages can be locked. Ask your friends to do the same.

If something looks wrong, Cloudflare can restore the database to any moment of the last 7 days (D1 > repquest > Time Travel).

## On your phones

1. Open the address in **Chrome** (or **Safari** on an iPhone), choose a username and password, and tap Create account.
2. Tap **Add to home screen**. If you don't see it, use Chrome's ⋮ menu, or Share > Add to Home Screen in Safari.
   On an iPhone, you may need to log in once more in the home screen app. After that, the phone stays logged in until you log out.
3. Open RepQuest from the home screen and tap **Turn on** for notifications. Under **⋮ > Settings**, tap **Send a test**.
4. Under **⋮ > Invite a friend**, send the link to your friend. They send you a request, and you accept it on the Friends page.
5. When you make a challenge, pick which friends to ask, or Everyone. They join once they tap **I'm in**. For anyone else, open the dots on the card, tap **Invite people** and share a link. You choose whether they get in at once or need a yes, and under **Permissions** you choose who else may invite, change or remove.
6. Tap the pin on a card to keep it on top, or drag a card by the three lines in its corner to move it.
7. The dots on a card have its notifications, suggesting a change, and ending it. Ended challenges wait under **Old quests** on your profile.

8. **Take a break** is under the same dots: just for you while the others keep going, or for everyone. Whoever makes the challenge picks if days off are allowed, who has to agree and how close together they can be.
9. In a chat, hold a message to react, swipe it to the right to reply, or tap it twice for a heart. On a computer, point at it.
10. Units (metric or imperial) and the clock (24 or 12 hours) are under **⋮ > Settings**, and so is the tour from the first login.

## Passwords

- There is no reset email. If you forget your password, change it under **⋮ > Settings** on a phone that is still logged in.
- If you forgot it and aren't logged in anywhere, the account can't be recovered. Save it in your phone's password manager.
- Changing your password logs out your other phones.
- Your password also locks your chats. They can only be read on phones that know it, so a forgotten password means old messages stay locked.

If notifications arrive late on Android, set Chrome's battery use to "Unrestricted".
iPhones don't let web apps vibrate, so they get the confetti without the buzz.

## Changing the app later

Change a file on GitHub and Cloudflare publishes the new version by itself.

- `public/rules.js` has token prices, XP, levels, what each level unlocks, achievements, flame prices, permissions, units, breaks, sabotage and the surprise exercises.
- `public/units.js` shows every challenge in metric or imperial, whichever each person picked.
- `public/secret.js` locks and unlocks messages.
- `public/style.css` has the colors at the top.
- `public/app.js` is the screens, and has the bragging under `bragLines`. `public/art.js` draws the gauges, banners and icons, `public/people.js` the characters, `public/flames.js` the flames. `public/timers.js` is the stopwatch and tap counter.
- `src/worker.js` is the server: friends, challenges, messages, weekly results and reminders.
