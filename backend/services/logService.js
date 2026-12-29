/**
 * Lightweight in-memory ring buffer for live backend & data-fetch logs.
 * Mirrors every entry to stdout so logs appear both in the terminal and
 * inside the Live Telemetry Stream UI (GET /api/logs or /api/live-feed).
 */

const MAX_LOGS = 80;
const logs = [];
let nextId = 1;

function addLog(tag, message, level = 'info') {
  const entry = {
    id: nextId++,
    time: new Date().toISOString(),
    tag: String(tag || 'API').toUpperCase(),
    level, // 'info' | 'warn' | 'error'
    message: String(message || ''),
  };
  logs.push(entry);
  if (logs.length > MAX_LOGS) {
    logs.splice(0, logs.length - MAX_LOGS);
  }
  const ts = entry.time.slice(11, 19);
  const line = `[${ts}] [${entry.tag}] ${entry.message}`;
  if (level === 'error') console.error(line);
  else if (level === 'warn') console.warn(line);
  else console.log(line);
  return entry;
}

function getLogs(limit = 30) {
  const n = Math.min(MAX_LOGS, Math.max(1, Number(limit) || 30));
  return logs.slice(-n).reverse();
}

module.exports = { addLog, getLogs };
