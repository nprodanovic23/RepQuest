<p align="center"><img src="public/icons/logo.svg" width="96" alt="RepQuest logo"></p>

# RepQuest

A workout challenge app for you and your friends. Set a goal, log it every day, keep your flame alive and see who does the most.

It runs in the browser on Android, iPhone and computers, installs to the home screen like any other app, and is made to fit Cloudflare's free plan.

## What it does

- **Challenges:** one exercise with a goal that can rise over time, or a different surprise exercise every day. You pick the rest days, the length and who joins.
- **Easy to set up:** start from a ready-made challenge or make your own, with rest days, light and hard days, goals that grow, and much more. Every setting says what it does.
- **Shared goals:** one big number you fill together, like 400 km in a month. Everyone who does their part gets XP when you reach it.
- **Logging:** turn the dial, type a number, use the stopwatch or count by tapping, with a countdown for the rest between sets. Without internet, it's saved on the phone and sent later. Missed days can be made up if the challenge allows it.
- **Streaks and levels:** every challenge has its own flame. XP, levels and achievements unlock new looks for your card, character and dials. Some months have their own hat for people who finish a quest on 10 days in them.
- **The global event:** "One More a Day" runs from January 1 to December 31. One push-up on the first day, one more every day, and everyone who wants can join and compete in one ranking. Nobody can change it, do more than the day's number, skip a day or rescue a streak. Tokens only buy flames there.
- **Competition:** rankings, weekly head-to-heads, alone or in two teams, group bets, bragging and sabotage. Each challenge decides which of these it uses.
- **Tokens:** earn them by reaching goals and spend them on lighter days, skipped days, protection and flames. They can be switched off.
- **Days off:** take a break alone or together with your streak frozen. Each challenge sets the limits and who has to agree.
- **Friends and chat:** private one-to-one chats that are locked on your phone, with replies and reactions. Every challenge has a chat too, where only your friends in it can read you.
- **Notifications bell:** every request in one place, and what your friends have been up to.
- **Calendar and weekly recap:** every day you worked out, with a color for each challenge, and a picture of your week to share. You choose what friends see.
- **Peace and quiet:** limits on requests and invitations, a pause after every no, mute, block, and a filter for rude words in names and titles.
- **Your units:** everyone sees metric or imperial and a 24 or 12-hour clock, whichever they picked, even in the same challenge.
- **Notifications:** reminders, streak warnings, friends finishing, bets and requests, each of which can be turned off.

## Put it online

Only one of you does this, once. You need a free GitHub account and a free Cloudflare account.

1. Download this project (**Code > Download ZIP**), unzip it and open the folder until you see `package.json`, `wrangler.jsonc`, `src` and `public`.
2. On GitHub, open your repository and choose **Add file > Upload files** (or "uploading an existing file" if it is empty).
3. Select everything in the folder (Ctrl+A), drag it onto the page, wait for the files to load, and click **Commit changes**.
4. In Cloudflare, create an app from that repository. Name it `repquest`, leave the build command empty,
   keep `npx wrangler deploy` as the deploy command, turn preview builds off, and press **Deploy**.
5. You get an address like `https://repquest.yourname.workers.dev`. **That is your app.**
   A brand new address can take a few minutes to start working.

## Updating from an earlier version

The database upgrades itself the first time someone opens the new version.
**Coming from beta1.0 or older, the app starts empty, once:** every account, friend, challenge, workout and chat is deleted.
Everyone creates a new account. Later updates keep everything.

1. On GitHub, open your repository and choose **Add file > Upload files**.
2. Open this folder, press Ctrl+A, drag everything onto the page and click **Commit changes**.
   If you see folders called `node_modules` or `.wrangler`, leave them out.
3. Wait a minute or two, then close RepQuest on your phone and open it again.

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

## Try it on your computer

You need [Node.js](https://nodejs.org). This uses its own empty database, so nothing you do here touches the real app.

```
npm install
npm start
```

Then open the address it shows, usually `http://localhost:8787`.

## Changing the app later

Change a file on GitHub and Cloudflare publishes the new version by itself. It's plain JavaScript with no build step, on Cloudflare Workers with a D1 database.

- `public/rules.js` has token prices, XP, levels, what each level unlocks, achievements, flame prices, permissions, units, breaks, sabotage and the surprise exercises.
- Secret flames are `SECRET` in `public/rules.js`, and the codes that unlock them are `CODES` in `src/worker.js`. Only a fingerprint of each code is stored, never the code itself.
- The global event is set up in `eventOf` in `public/rules.js`. The server makes a new one each year by itself.
- `public/presets.js` has the ready-made challenges people can start from.
- `public/recap.js` draws the picture of your week.
- `src/words.js` has the words that aren't allowed in names and titles, slightly scrambled so nobody has to read them.
- `public/units.js` shows every challenge in metric or imperial, whichever each person picked.
- `public/secret.js` locks and unlocks messages.
- `public/style.css` has the colors at the top.
- `public/app.js` is the screens, and has the bragging under `bragLines`. `public/art.js` draws the gauges, banners and icons, `public/people.js` the characters, `public/flames.js` the flames. `public/timers.js` is the stopwatch, the tap counter and the rest between sets.
- `src/worker.js` is the server: friends, challenges, messages, weekly results and reminders.
