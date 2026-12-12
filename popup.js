// popup.js
// Lists detected deadlines. "Add to Calendar" opens a prefilled Google Calendar
// event (all-day) in a new tab. No OAuth needed; Calendar's own phone sync
// handles notifications.

function pad(n) {
  return String(n).padStart(2, "0");
}

// Calendar's all-day format is YYYYMMDD, and the end date is exclusive (the next day).
function buildCalendarUrl(deadline) {
  const [y, m, d] = deadline.isoDate.split("-").map(Number);
  const start = `${y}${pad(m)}${pad(d)}`;
  const next = new Date(y, m - 1, d + 1);
  const end = `${next.getFullYear()}${pad(next.getMonth() + 1)}${pad(next.getDate())}`;

  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: "Deadline: " + deadline.text.slice(0, 100),
    dates: `${start}/${end}`,
    details: `${deadline.text}\n\nDetected by Deadline Extractor on ${deadline.source}`,
  });
  return "https://calendar.google.com/calendar/render?" + params.toString();
}

function makeEl(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text; // textContent, never innerHTML: page text is untrusted
  return el;
}

document.addEventListener("DOMContentLoaded", () => {
  chrome.storage.local.get(["deadlines"], (result) => {
    const list = document.getElementById("list");
    const deadlines = result.deadlines || [];

    if (deadlines.length === 0) {
      list.appendChild(
        makeEl("div", "empty", "No deadlines detected yet. Browse Gmail or WhatsApp Web.")
      );
      return;
    }

    deadlines
      .slice()
      .reverse()
      .forEach((d) => {
        const item = makeEl("div", "item");
        item.appendChild(makeEl("div", "date", d.isoDate ? `${d.date} (${d.isoDate})` : d.date));
        item.appendChild(makeEl("div", "text", d.text));
        item.appendChild(makeEl("div", "source", d.source));

        const btn = makeEl("button", "", "Add to Calendar");
        if (d.isoDate) {
          btn.addEventListener("click", () => {
            chrome.tabs.create({ url: buildCalendarUrl(d) });
          });
        } else {
          // Saved before the date parser existed: no real date to put in Calendar.
          btn.disabled = true;
          btn.title = "No parsed date for this item";
        }
        item.appendChild(btn);
        list.appendChild(item);
      });
  });
});
