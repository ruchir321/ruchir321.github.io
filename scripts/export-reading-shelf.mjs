import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const ALLOWED_SHELVES = new Set(['public', 'portfolio']);

function parseArgs(argv) {
  let dbPath = null;
  let outPath = null;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--db') {
      const next = argv[i + 1];
      if (!next || next.startsWith('-')) {
        console.error('Missing SQLite path after --db');
        process.exit(1);
      }
      dbPath = resolve(process.cwd(), next);
      i += 1;
    } else if (arg === '--out') {
      const next = argv[i + 1];
      if (!next || next.startsWith('-')) {
        console.error('Missing output path after --out');
        process.exit(1);
      }
      outPath = resolve(process.cwd(), next);
      i += 1;
    } else if (arg === '--help' || arg === '-h') {
      console.log(
        'Usage: node scripts/export-reading-shelf.mjs --db <path/to/library.db> [--out <output.json>]',
      );
      console.log(
        'Opt-in exporter: reads only non-archived books tagged "public" or "portfolio" and emits only title, author, year, rating, and status.',
      );
      process.exit(0);
    } else {
      console.error(`Unrecognized argument: ${arg}`);
      process.exit(1);
    }
  }

  if (!dbPath) {
    console.error('Required flag missing: --db <path/to/library.db>');
    process.exit(1);
  }

  return { dbPath, outPath };
}

function parseShelfTokens(rawShelves) {
  if (rawShelves === null || rawShelves === undefined) {
    return [];
  }
  const text = String(rawShelves).trim();
  if (!text) {
    return [];
  }
  if (text.startsWith('[')) {
    try {
      const parsed = JSON.parse(text);
      if (Array.isArray(parsed)) {
        return parsed.map((token) => String(token).trim().toLowerCase()).filter(Boolean);
      }
    } catch {
      // Fall through to delimiter parsing
    }
  }
  return text
    .split(/[,;|]/)
    .map((token) =>
      token
        .trim()
        .replace(/^['"]|['"]$/g, '')
        .toLowerCase(),
    )
    .filter(Boolean);
}

function isPublicShelfRow(rawShelves) {
  const tokens = parseShelfTokens(rawShelves);
  return tokens.some((token) => ALLOWED_SHELVES.has(token));
}

function main() {
  const { dbPath, outPath } = parseArgs(process.argv.slice(2));
  if (!existsSync(dbPath)) {
    console.error(`SQLite database not found: ${dbPath}`);
    process.exit(1);
  }

  const db = new DatabaseSync(dbPath, { open: true, readOnly: true });
  let rows;
  try {
    // Strictly select only public-safe columns; never query notes, review, or original.
    const stmt = db.prepare(`
      SELECT title, author, year, rating, status, shelves
      FROM books
      WHERE COALESCE(archived, 0) = 0
        AND shelves IS NOT NULL
      ORDER BY year DESC, title ASC
    `);
    rows = stmt.all();
  } finally {
    db.close();
  }

  const items = rows
    .filter((row) => isPublicShelfRow(row.shelves))
    .map((row) => ({
      title: String(row.title ?? '').trim(),
      author: String(row.author ?? '').trim(),
      year: row.year === null || row.year === undefined ? null : Number(row.year),
      rating: row.rating === null || row.rating === undefined ? null : Number(row.rating),
      status: String(row.status ?? '').trim(),
      note: '',
    }))
    .filter((item) => item.title.length > 0);

  const payload = {
    updatedAt: new Date().toISOString().slice(0, 10),
    shelves: [
      {
        id: 'public',
        title: 'Public shelf',
        items,
      },
    ],
  };

  const json = `${JSON.stringify(payload, null, 2)}\n`;
  if (outPath) {
    mkdirSync(dirname(outPath), { recursive: true });
    writeFileSync(outPath, json, 'utf8');
    console.log(`Exported ${items.length} public reading item(s) to ${outPath}.`);
  } else {
    process.stdout.write(json);
  }
}

main();
