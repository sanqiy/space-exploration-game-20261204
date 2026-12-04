// log.js — the ship's log: every discovery the mission records.
//
// The log is the game's memory: scans, surveys, dockings and warnings all
// land here, newest last, and the HUD shows the tail of it. Entries are
// plain text so the panel, the tests and the screenshots all read the same
// words.

/** How many entries the log keeps before old ones fall off. */
export const LOG_CAP = 40;

/** A fresh, empty log. */
export function createLog() {
  return { entries: [] };
}

/** Append a line to the log, dropping the oldest when it grows past the cap. */
export function addLog(log, text) {
  log.entries.push(text);
  while (log.entries.length > LOG_CAP) log.entries.shift();
}

/** The most recent `count` entries, oldest first. */
export function recentLog(log, count) {
  return log.entries.slice(-count);
}
