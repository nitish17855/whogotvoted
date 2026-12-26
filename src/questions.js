// Replace these entries with the final 15. Each group saves its own snapshot.
// Fields are prompt, award title, caption, and illustration (0–8).
export const questions = [
  [
    "Who falls in love after receiving basic human decency?",
    "Delulu of the Year",
    "Apparently, eye contact was a relationship.",
    1,
  ],
  [
    "Who would pick up your call at 3 AM?",
    "The Midnight Lifeline",
    "One ring. Zero questions. Snacks on the way.",
    6,
  ],
  [
    "Who is most likely to get rich by accident?",
    "Accidental Millionaire",
    "The business plan was literally “what if?”",
    2,
  ],
  [
    "Who takes the longest to reply?",
    "The Human Snooze Button",
    "Currently typing a reply to last January.",
    4,
  ],
  [
    "Who would cancel a trip they planned?",
    "Minister of Cancellations",
    "The itinerary was beautiful while it lasted.",
    5,
  ],
  [
    "Who sends memes instead of emotional support?",
    "Certified Meme Dealer",
    "When words fail, a very specific reel appears.",
    8,
  ],
  [
    "Who would survive a zombie apocalypse?",
    "Last Friend Standing",
    "Already had a bag packed for this.",
    0,
  ],
  [
    "Who has the most dramatic dating stories?",
    "Plot Twist of the Year",
    "Even the group chat needed a recap.",
    1,
  ],
  [
    "Who always knows the best place to eat?",
    "Chief Snack Officer",
    "The menu was memorized before we arrived.",
    7,
  ],
  [
    "Who would be late to their own wedding?",
    "Fashionably Late",
    "Five minutes away since 2025.",
    3,
  ],
  [
    "Who gives advice they never follow?",
    "The Unpaid Therapist",
    "Excellent recommendations. Zero field testing.",
    6,
  ],
  [
    "Who would go viral for the weirdest reason?",
    "Internet Royalty",
    "One blurry clip away from a fan club.",
    2,
  ],
  [
    "Who remembers every tiny detail about you?",
    "Keeper of the Lore",
    "Your coffee order is safe forever.",
    5,
  ],
  [
    "Who would talk their way out of anything?",
    "Smooth Talker",
    "Somehow got an apology and a refund.",
    8,
  ],
  [
    "Who made 2026 unforgettable?",
    "Heart of the Group",
    "A whole year of being everyone’s favorite memory.",
    0,
  ],
].map(([prompt, title, caption, art]) => ({ prompt, title, caption, art }));

export const cutoff = Date.parse("2026-12-31T12:30:00Z");
