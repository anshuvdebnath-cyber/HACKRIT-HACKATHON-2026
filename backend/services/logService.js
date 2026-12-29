/**
 * Terminal-only live logger for backend & Open-Meteo data fetching.
 * Never exposes internal server logs to the frontend API.
 */

function addLog(tag, message, level = 'info') {
  const ts = new Date().toISOString().slice(11, 19);
  const line = `[${ts}] [${String(tag || 'API').toUpperCase()}] ${String(message || '')}`;
  if (level === 'error') console.error(line);
  else if (level === 'warn') console.warn(line);
  else console.log(line);
}

module.exports = { addLog };
