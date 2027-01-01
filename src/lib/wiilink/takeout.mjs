// Reads the "Time Played" export of WiiLink Check Out (WiiLink24/checkout).
// A user downloads it there under Takeout: a ZIP holding time_played.csv, what the
// Wii's Nintendo Channel has reported about the games on their linked Wiis.

export const EXPORT_FILE_NAME = "time_played.csv";

// The Wii was released on this day, so nothing was played before it.
const WII_RELEASE = Date.UTC(2006, 10, 19);

/** Splits CSV text into rows of fields. Fields in quotes may hold commas and newlines. */
export function parseCsv(text) {
  const rows = [];
  let row = [];

  // Each match is one field and what ends it
  const fields = /("[^"]*(?:""[^"]*)*"|[^\n\r,]*)(,|\r\n|\r|\n|$)/g;
  for (const [match, value, end] of text.matchAll(fields)) {
    // Nothing is left after the last line break
    if (match !== "" || row.length > 0) {
      row.push(
        value.startsWith('"') ? value.slice(1, -1).replaceAll('""', '"') : value
      );
      if (end !== ",") {
        rows.push(row);
        row = [];
      }
    }
  }

  return rows;
}

/** Reads GameTDB's titles file ("ID = Name" per line) into a map. */
export function parseTitles(text) {
  const titles = new Map();
  for (const line of text.split(/\r?\n/)) {
    const [id, name] = line.split(" = ");
    // The first line describes the file itself ("TITLES = https://...").
    if (name && id !== "TITLES") titles.set(id, name);
  }
  return titles;
}

// The export often has only the four letters that name a game, without the
// publisher, but covers and names need the full ID.
function findGameId(gameId, titles) {
  if (gameId.length !== 4) return titles.has(gameId) ? gameId : null;
  // Nintendo's own disc games are listed with and without "01"
  if (titles.has(`${gameId}01`)) return `${gameId}01`;
  // Channels and Virtual Console games only have the four letters
  if (titles.has(gameId)) return gameId;
  return [...titles.keys()].find((id) => id.startsWith(gameId)) ?? null;
}

/**
 * Returns the Wii games in the export, one entry per game, and how many rows
 * were left out. Throws if the text is not a Time Played export.
 */
export function readTimePlayed(text, titles, now = new Date()) {
  const [header, ...rows] = parseCsv(text.replace(/^\uFEFF/, ""));
  const column = (name) => header?.indexOf(name) ?? -1;
  const idColumn = column("game_id");
  const dateColumn = column("latest_date");
  const typeColumn = column("game_type");

  if (idColumn === -1 || dateColumn === -1) {
    throw new Error("Not a Time Played export");
  }

  const games = new Map();
  let skipped = 0;

  for (const row of rows) {
    const type = row[typeColumn] ?? "";
    const gameId = findGameId((row[idColumn] ?? "").toUpperCase(), titles);
    const day = /^\d{4}-\d{2}-\d{2}/.exec(row[dateColumn] ?? "")?.[0];
    let playedOn = new Date(`${day}T12:00:00Z`);

    // DS and 3DS rows have no place on a RiiTag under these IDs.
    const usable =
      type !== "DS" &&
      type !== "3DS" &&
      gameId !== null &&
      playedOn.getTime() >= WII_RELEASE;

    if (usable) {
      // A Wii with its clock set ahead must not stay the newest game for ever.
      if (playedOn > now) playedOn = now;

      const known = games.get(gameId);
      if (!known || known.playedOn < playedOn) {
        games.set(gameId, { gameId, name: titles.get(gameId), playedOn });
      }
    } else {
      skipped += 1;
    }
  }

  return { games: [...games.values()], skipped };
}
