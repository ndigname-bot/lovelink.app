/**
 * Isolated Seasonal Template Registry.
 * Automatically surfaces the right seasonal template based on the current date,
 * while keeping every seasonal gift permanently playable even after the season ends.
 */

export const SEASONAL_TEMPLATES = [
  {
    id: "christmas",
    name: "Christmas",
    emoji: "🎄",
    badge: "Holiday Special",
    monthsDays: { start: [12, 1], end: [12, 27] },
    accentText: "text-emerald-400",
    accentGradient: "from-emerald-500 via-rose-500 to-amber-400",
    introTitle: "A Holiday Keepsake, Wrapped in Warmth",
    introSubtitle: "Snowflakes, candlelight, and memories sealed just for you.",
    reasonsHeading: "My Christmas Wishes for You...",
    letterHeading: "Christmas Keepsake Letter",
    ogTag: "CHRISTMAS KEEPSAKE",
    ogHeading: (name) => `Merry Christmas, ${name}`,
  },
  {
    id: "new-year",
    name: "New Year 2027",
    emoji: "🎆",
    badge: "2027 Edition",
    // Spans Dec 28 -> Jan 7
    crossYear: { start: [12, 28], end: [1, 7] },
    accentText: "text-amber-400",
    accentGradient: "from-amber-400 via-yellow-500 to-pink-500",
    introTitle: "Stepping Into 2027 Together",
    introSubtitle: "Leaving 2026 with gratitude — here is to everything waiting in 2027.",
    reasonsHeading: "My 2027 Wishes for You...",
    letterHeading: "2027 New Year Toast",
    ogTag: "NEW YEAR 2027 TOAST",
    ogHeading: (name) => `Happy New Year 2027, ${name}`,
  },
  {
    id: "valentines",
    name: "Valentine's",
    emoji: "💘",
    badge: "Valentine's Special",
    monthsDays: { start: [2, 1], end: [2, 16] },
    accentText: "text-rose-400",
    accentGradient: "from-rose-500 via-pink-500 to-red-500",
    introTitle: "Sealed With All My Heart",
    introSubtitle: "A private Valentine's keepsake crafted just for you.",
    reasonsHeading: "Why You're My Valentine...",
    letterHeading: "Valentine's Love Letter",
    ogTag: "VALENTINE'S EDITION",
    ogHeading: (name) => `Happy Valentine's Day, ${name}`,
  },
  {
    id: "mothers-day",
    name: "Mother's Day",
    emoji: "💐",
    badge: "Mother's Day",
    monthsDays: { start: [5, 1], end: [5, 15] },
    accentText: "text-pink-400",
    accentGradient: "from-pink-400 via-rose-400 to-purple-500",
    introTitle: "For Everything You Are & Everything You Do",
    introSubtitle: "A heartfelt Mother's Day tribute filled with gratitude and love.",
    reasonsHeading: "Why We Appreciate You, Mom...",
    letterHeading: "Mother's Day Tribute Letter",
    ogTag: "MOTHER'S DAY TRIBUTE",
    ogHeading: (name) => `Happy Mother's Day, ${name}`,
  },
  {
    id: "fathers-day",
    name: "Father's Day",
    emoji: "👔",
    badge: "Father's Day",
    monthsDays: { start: [6, 8], end: [6, 22] },
    accentText: "text-sky-400",
    accentGradient: "from-sky-500 via-indigo-500 to-amber-400",
    introTitle: "To Our Pillar, Mentor & Hero",
    introSubtitle: "A Father's Day keepsake celebrating your strength and guidance.",
    reasonsHeading: "What We Admire Most About You...",
    letterHeading: "Father's Day Tribute Letter",
    ogTag: "FATHER'S DAY TRIBUTE",
    ogHeading: (name) => `Happy Father's Day, ${name}`,
  },
  {
    id: "halloween",
    name: "Spooky Love",
    emoji: "🎃",
    badge: "Halloween Special",
    // Spans Oct 20 -> Nov 2
    crossMonth: { start: [10, 20], end: [11, 2] },
    accentText: "text-orange-400",
    accentGradient: "from-orange-500 via-amber-500 to-purple-600",
    introTitle: "No Tricks, Just Pure Magic",
    introSubtitle: "A cozy autumn keepsake made under the October moon.",
    reasonsHeading: "Why You're My Favorite Treat...",
    letterHeading: "Spooky Season Letter",
    ogTag: "SPOOKY SEASON KEEPSAKE",
    ogHeading: (name) => `A Spooky Sweet Surprise for ${name}`,
  },
];

function isDateInRange(month, day, start, end) {
  const cur = month * 100 + day;
  const s = start[0] * 100 + start[1];
  const e = end[0] * 100 + end[1];
  if (s <= e) return cur >= s && cur <= e;
  return cur >= s || cur <= e;
}

/**
 * Returns the active seasonal template for the given date (defaults to today).
 */
export function getActiveSeasonalTemplate(date = new Date()) {
  const month = date.getMonth() + 1;
  const day = date.getDate();

  return (
    SEASONAL_TEMPLATES.find((tpl) => {
      if (tpl.monthsDays) {
        return isDateInRange(month, day, tpl.monthsDays.start, tpl.monthsDays.end);
      }
      if (tpl.crossYear) {
        return isDateInRange(month, day, tpl.crossYear.start, tpl.crossYear.end);
      }
      if (tpl.crossMonth) {
        return isDateInRange(month, day, tpl.crossMonth.start, tpl.crossMonth.end);
      }
      return false;
    }) || null
  );
}

/**
 * Looks up any seasonal template by occasion ID so archived seasonal gifts always render.
 */
export function getSeasonalTemplateById(id) {
  return SEASONAL_TEMPLATES.find((tpl) => tpl.id === id) || null;
}
