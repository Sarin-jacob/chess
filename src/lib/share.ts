// Sharing games: a link that carries the whole game (opened straight into the Elder's review),
// a picture of the final position, and importing PGN text into the archive.
import { Chess, type Move } from 'chess.js';
import { saveGame, type GameRecord } from './db';
import { pieceImages } from './pieceSets';
import { REALMS, type Realm } from './realms';

async function pipe(data: Uint8Array, stream: CompressionStream | DecompressionStream) {
  const out = new Blob([data as BlobPart]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(out).arrayBuffer());
}
const b64url = (u: Uint8Array) => {
  let s = '';
  for (const c of u) s += String.fromCharCode(c);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const unb64url = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

/** Only the headers worth carrying, then the moves: keeps the link short enough for any chat app. */
function slim(pgn: string) {
  const c = new Chess();
  c.loadPgn(pgn);
  const h = c.getHeaders();
  const out = new Chess();
  for (const k of ['White', 'Black', 'Date', 'Result', 'Termination']) if (h[k]) out.setHeader(k, h[k]);
  for (const m of c.history()) out.move(m);
  return out.pgn();
}

/** A link that opens this game, ready for review, on any device with the app. */
export async function gameLink(pgn: string): Promise<string> {
  const packed = await pipe(new TextEncoder().encode(slim(pgn)), new CompressionStream('deflate-raw'));
  return `${location.origin}${location.pathname}#pgn=${b64url(packed)}`;
}

export async function readGameLink(code: string): Promise<string> {
  const raw = await pipe(unb64url(code.trim()), new DecompressionStream('deflate-raw'));
  return new TextDecoder().decode(raw);
}

/** Add every game in a PGN text (one or many) to the archive. Returns the records saved. */
export async function importPgnText(text: string, reason = 'imported'): Promise<GameRecord[]> {
  const chunks = text.replace(/\r\n/g, '\n').split(/\n\s*\n(?=\[)/).filter((c) => c.trim());
  const saved: GameRecord[] = [];
  const now = Date.now();
  for (const chunk of chunks) {
    const c = new Chess();
    try {
      c.loadPgn(chunk);
    } catch {
      continue;
    }
    if (!c.history().length) continue;
    const h = c.getHeaders();
    const rec: GameRecord = {
      id: crypto.randomUUID?.() ?? String(now + saved.length) + Math.random().toString(36).slice(2),
      mode: 'local',
      realm: REALMS[Math.floor(Math.random() * REALMS.length)].id,
      white: h.White ?? 'White',
      black: h.Black ?? 'Black',
      you: null,
      pgn: c.pgn(),
      fen: c.fen(),
      moves: c.history().length,
      result: (['1-0', '0-1', '1/2-1/2'].includes(h.Result) ? h.Result : '*') as GameRecord['result'],
      reason,
      startedAt: now,
      updatedAt: now - saved.length,
    };
    await saveGame(rec);
    saved.push(rec);
  }
  return saved;
}

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = reject;
    i.src = src;
  });

/** A picture of a position in the realm's colours, with the last move marked and a caption. */
export async function boardPicture(fen: string, opts: { realm: Realm; pieceSet: string; orientation: 'w' | 'b'; last?: Move | null; caption: string; sub?: string }): Promise<Blob> {
  const S = 96;
  const pad = 24;
  const head = 84;
  const W = S * 8 + pad * 2;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = W + head;
  const g = canvas.getContext('2d')!;
  const v = opts.realm.vars;
  g.fillStyle = v['--bg1'] ?? '#111';
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.fillStyle = v['--ink'] ?? '#fff';
  g.font = '600 30px Cinzel, Georgia, serif';
  g.fillText(opts.caption, pad, 44);
  g.fillStyle = v['--muted'] ?? '#aaa';
  g.font = '18px system-ui, sans-serif';
  g.fillText(opts.sub ?? `${opts.realm.name} · Chess of the Nine Peaks`, pad, 70);

  const board = new Chess(fen).board();
  const images = pieceImages(opts.pieceSet);
  const flip = opts.orientation === 'b';
  for (let r = 0; r < 8; r++)
    for (let f = 0; f < 8; f++) {
      const rr = flip ? 7 - r : r;
      const ff = flip ? 7 - f : f;
      const x = pad + f * S;
      const y = head + r * S;
      const sq = 'abcdefgh'[ff] + (8 - rr);
      g.fillStyle = (rr + ff) % 2 === 0 ? (v['--light'] ?? '#eee') : (v['--dark'] ?? '#777');
      g.fillRect(x, y, S, S);
      if (opts.last && (opts.last.from === sq || opts.last.to === sq)) {
        g.fillStyle = 'rgba(255, 210, 60, 0.38)';
        g.fillRect(x, y, S, S);
      }
      const p = board[rr][ff];
      if (p) {
        try {
          g.drawImage(await loadImage(images[p.color + p.type]), x + 4, y + 4, S - 8, S - 8);
        } catch { /* a piece that won't draw is left out rather than failing the picture */ }
      }
    }
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('no image'))), 'image/png'));
}

/** Hand a file to the phone's share sheet, or download it where there is none. */
export async function shareFile(file: File, title: string): Promise<'shared' | 'saved'> {
  if (navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file], title });
    return 'shared';
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return 'saved';
}

/** Share a link through the share sheet, or copy it. */
export async function shareLink(url: string, title: string): Promise<'shared' | 'copied'> {
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    await navigator.share({ url, title });
    return 'shared';
  }
  await navigator.clipboard.writeText(url);
  return 'copied';
}
