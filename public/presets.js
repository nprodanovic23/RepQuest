// Ready-made challenges to start from. Everything in them can be changed before they're added.
// group, icon, color, name, one line about it, and the settings that aren't the normal ones. length is in days, 0 runs forever.
const strict = JSON.stringify({ on: 0 }), all = JSON.stringify({ sab: 1, hits: 3, bet: 10, when: ["week", "miss", "bet"], long: 3 });
export const GROUPS = { top: "Popular", strength: "Strength", cardio: "Cardio", calm: "Feel good", friends: "With friends" };
export const PRESETS = {
  pushups: ["top", "pushup", "green", "Daily Push-ups", "30 reps, every day", { base: 30 }],
  plank30: ["top", "plank", "teal", "30-Day Plank", "30 seconds, 5 more each day", { base: 30, unit: "sec", step: 5, length: 30 }],
  squats: ["top", "legs", "violet", "Squat Month", "From 50 to 160, every 4th day off", { base: 50, step: 5, rest_every: 3, length: 30 }],
  run5k: ["top", "run", "orange", "Road to 5K", "3 runs a week for 8 weeks", { base: 1, unit: "km", step: 0.25, cap: 5, rest_days: "0246", length: 56 }],
  steps: ["top", "steps", "pink", "10,000 Steps", "Every single day", { base: 10000, unit: "steps" }],
  surprise: ["top", "star", "lime", "Daily Surprise", "A different exercise every day", { random: 2 }],

  hundred: ["strength", "flame", "orange", "Hundred Club", "100 push-ups a day for 30 days", { title: "Hundred Club Push-ups", base: 100, length: 30 }],
  pullups: ["strength", "bar", "violet", "Pull-up Ladder", "Start at 2, one more every 3 workouts", { base: 2, step: 1, step_every: 3, rest_every: 2, length: 60 }],
  burpees: ["strength", "bolt", "pink", "Burpee Fortnight", "5 burpees, 2 more each day", { base: 5, step: 2, length: 14 }],
  core: ["strength", "yoga", "teal", "Core Month", "20 sit-ups, 2 more each day", { title: "Core Month Sit-ups", base: 20, step: 2, length: 30 }],
  wallsit: ["strength", "timer", "green", "Wall Sit", "30 seconds, 5 more every 2 days", { base: 30, unit: "sec", step: 5, step_every: 2, cap: 180 }],
  hang: ["strength", "bar", "lime", "Dead Hang", "Work up to 2 minutes", { base: 20, unit: "sec", step: 5, step_every: 2, cap: 120 }],
  waves: ["strength", "dumbbell", "orange", "Hard and Light", "Hard Monday and Friday, easy Wednesday", { title: "Hard and Light Push-ups", base: 40, rest_days: "0", week_mix: "100,150,100,50,100,150,100" }],

  mile: ["cardio", "shoe", "teal", "Run Streak", "One short run, every single day", { base: 1.6, unit: "km" }],
  rope: ["cardio", "rope", "pink", "Jump Rope", "5 minutes, one more every 3 days", { base: 5, unit: "min", step: 1, step_every: 3, cap: 20 }],
  bike: ["cardio", "bike", "lime", "Ride On", "Three rides a week", { title: "Ride On Bike", base: 10, unit: "km", rest_days: "0135" }],
  stairs: ["cardio", "steps", "violet", "Take the Stairs", "10 floors a day", { base: 10, unit: "floors" }],
  swim: ["cardio", "swim", "green", "Swim Twice", "Tuesdays and Saturdays", { base: 500, unit: "m", rest_days: "01345" }],

  stretch: ["calm", "yoga", "teal", "Stretch", "10 minutes a day", { base: 10, unit: "min" }],
  water: ["calm", "target", "green", "Drink Water", "8 glasses a day", { base: 8, unit: "glasses" }],
  read: ["calm", "star", "violet", "Read", "10 pages a day", { base: 10, unit: "pages" }],
  walk: ["calm", "shoe", "orange", "Evening Walk", "20 minutes, for 30 days", { base: 20, unit: "min", length: 30 }],

  duel: ["friends", "trophy", "orange", "Weekly Duel", "40 reps a day, a new winner every Monday", { title: "Weekly Push-up Duel", base: 40, h2h: 1, stake: "Loser buys the coffee" }],
  teams: ["friends", "barbell", "lime", "Team Battle", "Two teams, 40 reps a day each", { title: "Push-up Team Battle", base: 40, h2h: 1, teams: 1 }],
  chaos: ["friends", "bolt", "pink", "Chaos Week", "7 surprise days, sabotage allowed", { random: 2, length: 7, h2h: 1, play: all }],
  excuses: ["friends", "glove", "violet", "No Excuses", "50 reps, 30 days, no days off", { title: "No Excuses Push-ups", base: 50, length: 30, breaks: strict }],
  sprint: ["friends", "flame", "teal", "One-Day Showdown", "100 reps, today only", { title: "One-Day Push-up Showdown", base: 100, length: 1 }],
};
// A preset the way the setup screen wants it: like an old challenge that's being copied.
export function presetOf(id) {
  if (!Object.hasOwn(PRESETS, id)) return null;
  const [, face, color, name, line, set] = PRESETS[id];
  return { daily: 1, tokens: "", play: "", unit: "reps", length: 0, title: name, face, color, line, ...set };
}
