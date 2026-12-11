// content.js
// Runs on Gmail / WhatsApp Web. Scans visible text for deadline-like phrases
// and saves matches to chrome.storage.local so the popup can show them.

const DEADLINE_KEYWORDS = /\b(submit by|last date|due|deadline|apply by|closes on|closing date)\b/i;

function getWhitelistedChat() {
  // For WhatsApp Web only: check if the currently open chat is in the user's whitelist.
  return new Promise((resolve) => {
    chrome.storage.local.get(["whatsappWhitelist"], (result) => {
      resolve(result.whatsappWhitelist || []);
    });
  });
}

function getActiveWhatsAppChatName() {
  // WhatsApp Web's header title for the open chat. Selector may need adjusting
  // if WhatsApp changes its DOM structure.
  const header = document.querySelector("header [data-testid='conversation-info-header'] span[title]");
  return header ? header.getAttribute("title") : null;
}

function extractDeadlines(text) {
  const found = [];
  const sentences = text.split(/\n|\.(?=\s)/);
  for (const sentence of sentences) {
    if (DEADLINE_KEYWORDS.test(sentence)) {
      // findDates() comes from dateParser.js (loaded before this file).
      findDates(sentence).forEach(({ raw, iso }) => {
        found.push({
          text: sentence.trim().slice(0, 200),
          date: raw,      // as written, e.g. "20th Sept"
          isoDate: iso,   // real date, e.g. "2026-09-20"
          source: location.hostname,
          detectedAt: new Date().toISOString(),
        });
      });
    }
  }
  return found;
}

function saveDeadlines(newItems) {
  if (newItems.length === 0) return;
  chrome.storage.local.get(["deadlines"], (result) => {
    const existing = result.deadlines || [];
    // Dedupe on text+date so re-scans don't pile up duplicates.
    const seen = new Set(existing.map((d) => d.text + d.isoDate));
    const merged = existing.concat(newItems.filter((d) => !seen.has(d.text + d.isoDate)));
    chrome.storage.local.set({ deadlines: merged });
  });
}

async function scan() {
  const isWhatsApp = location.hostname === "web.whatsapp.com";

  if (isWhatsApp) {
    const whitelist = await getWhitelistedChat();
    if (whitelist.length > 0) {
      const activeChat = getActiveWhatsAppChatName();
      if (!activeChat || !whitelist.includes(activeChat)) {
        return; // Not a monitored chat — skip scanning.
      }
    }
  }

  const bodyText = document.body.innerText || "";
  const results = extractDeadlines(bodyText);
  saveDeadlines(results);
}

// Initial scan, then re-scan on DOM changes (both Gmail and WhatsApp Web load content dynamically).
// Debounced so a burst of DOM mutations triggers one scan, not dozens.
let debounceTimer = null;
function debouncedScan() {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(scan, 800);
}

scan();
const observer = new MutationObserver(debouncedScan);
observer.observe(document.body, { childList: true, subtree: true });
