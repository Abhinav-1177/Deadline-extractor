// dateParser.js
// Finds dates in text and converts them to real calendar dates (YYYY-MM-DD).
// Loaded before content.js, so findDates() is available there as a global.

const MONTH_NAMES =
  "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";

const MONTH_INDEX = {
  jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
  jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
};

// Formats: "20th Sept [2026]", "Sept 20[, 2026]", "15/10/2026" (DD/MM/YYYY), "15/10".
const DATE_REGEX = new RegExp(
  `\\b(?:(?<d1>\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(?<m1>${MONTH_NAMES})\\b\\.?(?:,?\\s+(?<y1>\\d{4})\\b)?` +
    `|(?<m2>${MONTH_NAMES})\\b\\.?\\s+(?<d2>\\d{1,2})(?:st|nd|rd|th)?\\b(?:,?\\s+(?<y2>\\d{4})\\b)?` +
    `|(?<n1>\\d{1,2})[/\\-.](?<n2>\\d{1,2})[/\\-.](?<n3>\\d{4}|\\d{2})` +
    `|(?<k1>\\d{1,2})[/\\-](?<k2>\\d{1,2})(?![/\\-.\\d]))\\b`,
  "gi"
);

function monthFromName(name) {
  return MONTH_INDEX[name.slice(0, 3).toLowerCase()];
}

function pad(n) {
  return String(n).padStart(2, "0");
}

// Returns "YYYY-MM-DD", or null if the date doesn't exist (e.g. 31 Feb).
function buildDate(year, month, day) {
  const d = new Date(year, month, day);
  if (d.getFullYear() !== year || d.getMonth() !== month || d.getDate() !== day) {
    return null;
  }
  return `${year}-${pad(month + 1)}-${pad(day)}`;
}

// No year written -> use this year, but if that date is more than 30 days
// in the past, assume the deadline is next year.
function guessYear(month, day, today) {
  const candidate = new Date(today.getFullYear(), month, day);
  const cutoff = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 30);
  return candidate < cutoff ? today.getFullYear() + 1 : today.getFullYear();
}

// Returns [{ raw: "20th Sept", iso: "2026-09-20" }, ...]
function findDates(text, today = new Date()) {
  const results = [];
  for (const m of text.matchAll(DATE_REGEX)) {
    const g = m.groups;
    let year, month, day;

    if (g.m1) {
      day = +g.d1;
      month = monthFromName(g.m1);
      year = g.y1 ? +g.y1 : guessYear(month, day, today);
    } else if (g.m2) {
      day = +g.d2;
      month = monthFromName(g.m2);
      year = g.y2 ? +g.y2 : guessYear(month, day, today);
    } else {
      // Numeric: Indian format is DD/MM/YYYY. Swap if only MM/DD makes sense.
      let a = +(g.n1 || g.k1);
      let b = +(g.n2 || g.k2);
      if (b > 12 && a <= 12) [a, b] = [b, a];
      day = a;
      month = b - 1;
      if (g.n3) year = g.n3.length === 2 ? 2000 + +g.n3 : +g.n3;
      else year = guessYear(month, day, today);
    }

    const iso = buildDate(year, month, day);
    if (iso) results.push({ raw: m[0], iso });
  }
  return results;
}

// Lets us test this file in Node; ignored in the browser.
if (typeof module !== "undefined") module.exports = { findDates };
