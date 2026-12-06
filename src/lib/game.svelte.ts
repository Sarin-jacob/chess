import { Chess, type Move, type Square } from 'chess.js';
import { saveGame, type Clocks, type GameRecord, type Mode, type Result, type Rules } from './db';
import { analyse, bestMove, cancelEngine, LEVEL_NAMES, stopAnalysis } from './engine';
import { play, type Fx } from './fx';
import { EMOTES, forgetRival as forgetSavedRival, LanLink, rememberRival, rivals as savedRivals, type LanMessage, type LinkState, type Rival } from './lan';
import { randomName } from './names';
import { applyRealm, randomRealm, realmById, type Realm } from './realms';
import { settings } from './settings.svelte';

export type Color = 'w' | 'b';

export interface NewGameOptions {
  mode: Mode;
  /** Colour for the player on this device ('random' resolved here). */
  color?: Color | 'random';
  level?: number;
  realm?: string;
  rules?: Rules;
  /** Start from these moves (SAN, space-separated), e.g. to practise an opening. */
  from?: string;
}

const uid = (): string => (crypto.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36));
const other = (c: Color): Color => (c === 'w' ? 'b' : 'w');

class Game {
  private chess = new Chess();

  id = $state(uid());
  mode = $state<Mode>('ai');
  you = $state<Color | null>('w');
  level = $state(settings.level);
  realm = $state<Realm>(realmById('frost'));
  startedAt = $state(Date.now());

  /** False until a match is begun or resumed; the board is just scenery until then. */
  active = $state(false);
  /** Opened from the archive to look at, not to play: nothing moves until it is resumed. */
  study = $state(false);
  fen = $state(this.chess.fen());
  history = $state.raw<Move[]>([]);
  result = $state<Result>('*');
  reason = $state('');
  thinking = $state(false);
  /** A hint is being worked out. */
  hinting = $state(false);
  hint = $state<{ from: string; to: string } | null>(null);
  /** Your move queued while the opponent thinks; played the moment it is your turn, if legal. */
  premove = $state<{ from: string; to: string } | null>(null);
  /** Ply being reviewed in the move list; null = live position. */
  viewPly = $state<number | null>(null);
  orientation = $state<Color>('w');
  rules = $state<Rules>({ ...settings.rules });
  /** Time left for each side when the current turn began. */
  clockLeft = $state<Clocks>({ w: 0, b: 0 });
  /** Wall-clock time the current turn began. */
  private turnStart = Date.now();
  /** Ticks while a clock runs so the display stays live. */
  now = $state(Date.now());

  // LAN
  link: LanLink | null = null;
  linkState = $state<LinkState>('idle');
  isHost = $state(false);
  opponent = $state('');
  drawOffer = $state<'none' | 'sent' | 'received'>('none');
  rematchOffer = $state<'none' | 'sent' | 'received'>('none');
  /** The last salute sent or received in a LAN duel, shown briefly by the sender's name. */
  emote = $state<{ text: string; from: 'you' | 'them'; key: number } | null>(null);
  /** Rivals this device has duelled before; they can join with a single link. */
  rivals = $state<Rival[]>(savedRivals());
  /** The open invite is for a remembered rival, so no reply code is coming. */
  quickInvite = $state(false);
  /** Reply links opened in another tab of this browser are handed over on this channel. */
  private replies = typeof BroadcastChannel === 'function' ? new BroadcastChannel('frost-chess-lan') : null;

  turn = $derived<Color>(this.fen.split(' ')[1] as Color);
  over = $derived(this.result !== '*');
  lastMove = $derived(this.history.at(-1) ?? null);

  constructor() {
    setInterval(() => this.tick(), 100);
    if (this.replies) {
      this.replies.onmessage = async (e) => {
        if (!e.data?.reply || !this.awaitingReply) return;
        try {
          await this.acceptReply(e.data.reply);
          this.replies!.postMessage({ ack: e.data.id });
        } catch { /* meant for another tab's invite */ }
      };
    }
  }

  // ---------- setup ----------

  /** Show a fresh board in a (random or fixed) realm without starting a match. */
  idle() {
    cancelEngine();
    this.chess = new Chess();
    this.active = false;
    this.study = false;
    this.thinking = false;
    this.result = '*';
    this.reason = '';
    this.dropHint();
    this.viewPly = null;
    this.orientation = 'w';
    this.pickRealm();
    this.sync();
  }

  newGame(opts: NewGameOptions) {
    cancelEngine();
    this.thinking = false;
    this.chess = new Chess();
    this.active = true;
    this.study = false;
    this.id = uid();
    this.mode = opts.mode;
    this.level = opts.level ?? settings.level;
    this.rules = $state.snapshot(opts.rules ?? settings.rules);
    this.resetClocks();
    const color = opts.color === 'random' || !opts.color ? (Math.random() < 0.5 ? 'w' : 'b') : opts.color;
    this.you = opts.mode === 'local' ? null : color;
    this.orientation = this.you ?? 'w';
    this.startedAt = Date.now();
    this.result = '*';
    this.reason = '';
    this.dropHint();
    this.viewPly = null;
    this.drawOffer = 'none';
    this.rematchOffer = 'none';
    this.pickRealm(opts.realm);
    this.writeHeaders();
    for (const san of opts.from?.split(' ').filter(Boolean) ?? []) {
      try { this.chess.move(san); } catch { break; }
    }
    this.sync();
    this.fx('start');
    this.persist();
    this.maybeEngine();
  }

  /** Choose the realm for a fresh match: the fixed one, or a random one that differs from the last. */
  private pickRealm(forced?: string) {
    const id = forced ?? (settings.realm === 'random' ? randomRealm(this.realm.id).id : settings.realm);
    this.setRealm(id);
  }

  setRealm(id: string) {
    this.realm = realmById(id);
    applyRealm(this.realm);
  }

  /** Pick a saved game back up; with `study`, only to look at it until `play()` is called. */
  resume(rec: GameRecord, study = false) {
    cancelEngine();
    // The engine may have been mid-thought in the game being left; that thought is gone.
    this.thinking = false;
    this.chess = new Chess();
    try {
      this.chess.loadPgn(rec.pgn);
    } catch {
      this.chess.load(rec.fen);
    }
    this.active = true;
    this.study = study;
    this.id = rec.id;
    this.mode = rec.mode;
    this.you = rec.you;
    this.level = rec.level ?? settings.level;
    this.rules = { ...settings.rules, flip: false, ...rec.rules };
    this.orientation = rec.you ?? (this.rules.flip ? (this.chess.turn() as Color) : 'w');
    this.resetClocks();
    if (rec.clock) this.clockLeft = { ...rec.clock };
    this.startedAt = rec.startedAt;
    this.result = rec.result;
    this.reason = rec.reason ?? '';
    this.viewPly = null;
    this.dropHint();
    this.setRealm(settings.realm === 'random' ? rec.realm : settings.realm);
    this.sync();
    this.maybeEngine();
  }

  /** Carry on a match that was opened for study. */
  play() {
    if (!this.study) return;
    this.study = false;
    this.viewPly = null;
    this.dropHint();
    this.turnStart = Date.now();
    this.maybeEngine();
  }

  private names(): { white: string; black: string } {
    const me = settings.name || 'You';
    if (this.mode === 'local') return { white: 'White', black: 'Black' };
    const them = this.mode === 'ai' ? LEVEL_NAMES[this.level - 1] : this.opponent || 'Rival';
    return this.you === 'w' ? { white: me, black: them } : { white: them, black: me };
  }

  private writeHeaders() {
    const { white, black } = this.names();
    this.chess.setHeader('Event', this.mode === 'ai' ? 'Duel with the sect' : this.mode === 'lan' ? 'LAN duel' : 'Courtyard match');
    this.chess.setHeader('Site', this.realm.name);
    const d = new Date(this.startedAt);
    this.chess.setHeader('Date', `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`);
    this.chess.setHeader('White', white);
    this.chess.setHeader('Black', black);
    this.chess.setHeader('Result', this.result);
  }

  private sync() {
    this.fen = this.chess.fen();
    this.history = this.chess.history({ verbose: true });
  }

  private record(): GameRecord {
    const { white, black } = this.names();
    return {
      id: this.id,
      mode: this.mode,
      realm: this.realm.id,
      white,
      black,
      you: this.you,
      level: this.mode === 'ai' ? this.level : undefined,
      pgn: this.chess.pgn(),
      fen: this.fen,
      moves: this.history.length,
      result: this.result,
      reason: this.reason || undefined,
      startedAt: this.startedAt,
      updatedAt: Date.now(),
      // Plain copies: IndexedDB can't store Svelte's reactive proxies.
      rules: $state.snapshot(this.rules),
      clock: this.rules.clock ? this.liveClocks() : undefined,
    };
  }

  persist() {
    // Skip empty games so the archive doesn't fill up with abandoned boards.
    if (this.history.length === 0 && this.result === '*') return;
    saveGame(this.record());
  }

  private fx(f: Fx) {
    play(f, settings);
  }

  // ---------- moves ----------

  /** Whose pieces the person on this device may move right now. */
  get movable(): Color | null {
    if (!this.active || this.study || this.over || this.thinking || this.viewPly !== null) return null;
    if (this.mode === 'local') return this.turn;
    if (this.mode === 'lan' && this.linkState !== 'open') return null;
    return this.turn === this.you ? this.you : null;
  }

  /** Whose move may be queued now: yours, while the opponent is to move. */
  get premovable(): Color | null {
    if (!settings.premoves || !this.active || this.study || this.over || this.viewPly !== null || this.mode === 'local' || !this.you) return null;
    if (this.mode === 'lan' && this.linkState !== 'open') return null;
    return this.turn !== this.you ? this.you : null;
  }

  setPremove(m: { from: string; to: string } | null) {
    this.premove = m && this.premovable ? m : null;
  }

  /** Play the queued move if the position allows it; drop it either way. */
  private playPremove() {
    const p = this.premove;
    this.premove = null;
    if (!p || !this.movable) return;
    const ok = this.chess.moves({ square: p.from as Square, verbose: true }).some((m) => m.to === p.to);
    if (ok) this.tryMove(p.from, p.to);
  }

  /** Play a move typed as SAN ("Nf3", "exd5", "O-O") or coordinates ("g1f3"). */
  typeMove(text: string): boolean {
    const t = text.trim().replace(/[+#!?]+$/, '').replace(/^0-0-0$/, 'O-O-O').replace(/^0-0$/, 'O-O');
    if (!t || !this.movable) return false;
    const coords = t.toLowerCase().replace(/[-x]/g, '');
    const all = this.chess.moves({ verbose: true });
    const plain = (x: Move) => x.san.replace(/[+#]/g, '');
    // Exact SAN first; on a phone keyboard "nf3" means Nf3 when nothing else reads that way.
    const loose = all.filter((x) => plain(x).toLowerCase() === t.toLowerCase());
    const m = all.find((x) => plain(x) === t || x.lan === coords) ?? (loose.length === 1 ? loose[0] : undefined);
    return m ? this.tryMove(m.from, m.to, m.promotion) : false;
  }

  legalFrom(square: string): Move[] {
    return this.chess.moves({ square: square as Square, verbose: true });
  }

  tryMove(from: string, to: string, promotion?: string): boolean {
    if (!this.movable) return false;
    let m: Move;
    try {
      m = this.chess.move({ from, to, promotion: promotion ?? 'q' });
    } catch {
      this.fx('error');
      return false;
    }
    this.after(m);
    if (this.mode === 'lan') this.link?.send({ t: 'move', uci: m.lan, ply: this.history.length, clock: this.rules.clock ? { ...this.clockLeft } : undefined });
    this.maybeEngine();
    return true;
  }

  private after(m: Move) {
    // A queued premove survives the opponent's move; it is what this is for.
    this.hint = null;
    if (this.hinting) stopAnalysis('hint');
    this.hinting = false;
    this.drawOffer = 'none';
    this.punchClock(m.color as Color);
    this.sync();
    this.checkEnd();
    if (this.over) this.fx(this.result === '1/2-1/2' ? 'draw' : this.youWon() === false ? 'lose' : 'win');
    else if (this.chess.isCheck()) this.fx('check');
    else if (m.isKingsideCastle() || m.isQueensideCastle()) this.fx('castle');
    else this.fx(m.captured ? 'capture' : 'move');
    if (this.mode === 'local' && this.rules.flip && !this.over) this.orientation = this.turn;
    this.persist();
    if (this.over) this.premove = null;
    else if (this.premove && this.turn === this.you) queueMicrotask(() => this.playPremove());
  }

  /** true/false for the local player, null when it's not their game (pass-and-play) or undecided. */
  youWon(): boolean | null {
    if (this.result === '*' || this.result === '1/2-1/2' || !this.you) return null;
    return (this.result === '1-0') === (this.you === 'w');
  }

  private checkEnd() {
    const c = this.chess;
    if (c.isCheckmate()) this.finish(this.turn === 'w' ? '0-1' : '1-0', 'checkmate');
    else if (c.isStalemate()) this.finish('1/2-1/2', 'stalemate');
    else if (c.isInsufficientMaterial()) this.finish('1/2-1/2', 'insufficient material');
    else if (c.isThreefoldRepetition()) this.finish('1/2-1/2', 'threefold repetition');
    else if (c.isDrawByFiftyMoves()) this.finish('1/2-1/2', 'fifty-move rule');
  }

  private finish(result: Result, reason: string) {
    this.result = result;
    this.reason = reason;
    this.chess.setHeader('Result', result);
    this.chess.setHeader('Termination', reason);
    this.thinking = false;
    this.viewPly = null;
  }

  private async maybeEngine() {
    if (this.mode !== 'ai' || this.study || this.over || this.turn === this.you) return;
    this.thinking = true;
    const id = this.id;
    const ply = this.history.length;
    const started = performance.now();
    const res = await bestMove(this.fen, this.level);
    // Give fast replies a moment so the move doesn't feel instantaneous.
    const wait = 350 - (performance.now() - started);
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    if (id !== this.id || ply !== this.history.length || this.over) return;
    this.thinking = false;
    const m = this.chess.move({ from: res.from, to: res.to, promotion: res.promotion });
    this.after(m);
  }

  /** Hints think on their own worker, so an unused one never holds up the opponent's reply. */
  async askHint() {
    if (!this.movable || this.mode === 'lan' || !this.rules.hints) return;
    const fen = this.fen;
    this.hinting = true;
    const res = await analyse(fen, { depth: 6, ms: 1500 }, 'hint');
    if (fen !== this.fen) return;
    this.hinting = false;
    if (res.from) this.hint = { from: res.from, to: res.to };
  }

  private dropHint() {
    this.premove = null;
    this.hint = null;
    if (this.hinting) stopAnalysis('hint');
    this.hinting = false;
  }

  undo() {
    if (!this.active || this.mode === 'lan' || !this.rules.undo || this.history.length === 0) return;
    cancelEngine();
    this.thinking = false;
    this.dropHint();
    this.chess.undo();
    // Against the sect, take back the reply too so it is your move again.
    if (this.mode === 'ai' && this.chess.turn() !== this.you && this.chess.history().length > 0) this.chess.undo();
    this.result = '*';
    this.reason = '';
    this.chess.setHeader('Result', '*');
    this.chess.removeHeader('Termination');
    this.dropHint();
    this.viewPly = null;
    this.turnStart = Date.now();
    this.sync();
    if (this.mode === 'local' && this.rules.flip) this.orientation = this.turn;
    this.persist();
    this.maybeEngine();
  }

  resign() {
    if (!this.active || this.over) return;
    const loser = this.mode === 'local' ? this.turn : this.you!;
    this.finish(loser === 'w' ? '0-1' : '1-0', `${loser === 'w' ? 'White' : 'Black'} resigned`);
    if (this.mode === 'lan') this.link?.send({ t: 'resign' });
    this.fx(this.mode === 'local' ? 'draw' : 'lose');
    this.persist();
  }

  offerDraw() {
    // Draws by agreement need a rival to agree, so they only exist in LAN duels.
    if (!this.active || this.over || this.mode !== 'lan') return;
    if (this.drawOffer === 'received') return this.answerDraw(true);
    this.drawOffer = 'sent';
    this.link?.send({ t: 'draw', action: 'offer' });
  }

  answerDraw(accept: boolean) {
    this.link?.send({ t: 'draw', action: accept ? 'accept' : 'decline' });
    this.drawOffer = 'none';
    if (accept) {
      this.finish('1/2-1/2', 'agreement');
      this.fx('draw');
      this.persist();
    }
  }

  /** LAN players always sit at the bottom; elsewhere the board can be turned freely. */
  get canFlip(): boolean {
    return !(this.mode === 'lan' && this.active);
  }

  flip() {
    if (this.canFlip) this.orientation = other(this.orientation);
  }

  // ---------- clocks ----------

  /** Clocks start once White has moved, and stop while a LAN link is down. */
  get clockRunning(): boolean {
    return !!this.rules.clock && this.active && !this.study && !this.over && this.history.length > 0 && (this.mode !== 'lan' || this.linkState === 'open');
  }

  private resetClocks() {
    const base = (this.rules.clock?.base ?? 0) * 60_000;
    this.clockLeft = { w: base, b: base };
    this.turnStart = Date.now();
  }

  /** Time left for a side right now, counting the turn in progress. */
  remaining(c: Color): number {
    const left = this.clockLeft[c];
    return this.clockRunning && this.turn === c ? Math.max(0, left - (this.now - this.turnStart)) : left;
  }

  private liveClocks(): Clocks {
    const now = Date.now();
    const run = this.clockRunning;
    const spent = (c: Color) => (run && this.turn === c ? now - this.turnStart : 0);
    return { w: Math.max(0, this.clockLeft.w - spent('w')), b: Math.max(0, this.clockLeft.b - spent('b')) };
  }

  /** Charge the mover for the turn just played and add the increment. */
  private punchClock(mover: Color) {
    const now = Date.now();
    if (this.rules.clock && this.clockRunning) {
      const left = Math.max(0, this.clockLeft[mover] - (now - this.turnStart));
      this.clockLeft = { ...this.clockLeft, [mover]: left + this.rules.clock.inc * 1000 };
    }
    this.turnStart = now;
    this.now = now;
  }

  private tick() {
    if (!this.clockRunning) return;
    this.now = Date.now();
    const side = this.turn;
    if (this.remaining(side) > 0) return;
    // In LAN the flagged player's own device calls it; the other side waits a moment for that word.
    if (this.mode === 'lan' && side !== this.you && this.now - this.turnStart < this.clockLeft[side] + 1500) return;
    this.flagFall(side);
    if (this.mode === 'lan') this.link?.send({ t: 'flag', color: side });
  }

  private flagFall(side: Color) {
    if (this.over) return;
    this.clockLeft = { ...this.clockLeft, [side]: 0 };
    cancelEngine();
    // Running out of time only loses if the opponent could still deliver mate.
    const winner = other(side);
    const mating = this.chess.board().flat().some((p) => p && p.color === winner && p.type !== 'k');
    if (mating) this.finish(side === 'w' ? '0-1' : '1-0', `${side === 'w' ? 'White' : 'Black'} ran out of time`);
    else this.finish('1/2-1/2', 'timeout vs insufficient material');
    this.fx(this.result === '1/2-1/2' ? 'draw' : this.youWon() === false ? 'lose' : 'win');
    this.persist();
  }

  /** FEN of the position currently on screen (live or under review). */
  get shownFen(): string {
    if (this.viewPly === null) return this.fen;
    return this.viewPly === 0 ? new Chess().fen() : this.history[this.viewPly - 1].after;
  }

  get shownMove(): Move | null {
    if (this.viewPly === null) return this.lastMove;
    return this.viewPly === 0 ? null : this.history[this.viewPly - 1];
  }

  step(delta: number | 'start' | 'end') {
    const n = this.history.length;
    const cur = this.viewPly ?? n;
    const next = delta === 'start' ? 0 : delta === 'end' ? n : Math.max(0, Math.min(n, cur + delta));
    this.viewPly = next === n ? null : next;
  }

  inCheckSquare(): string | null {
    const fen = this.shownFen;
    const c = fen === this.fen ? this.chess : new Chess(fen);
    if (!c.isCheck()) return null;
    const t = c.turn();
    for (const row of c.board()) for (const p of row) if (p && p.type === 'k' && p.color === t) return p.square;
    return null;
  }

  pgn() {
    return this.chess.pgn();
  }

  // ---------- LAN ----------

  private async makeLink() {
    this.link?.close();
    this.quickInvite = false;
    const link = await LanLink.create(settings.useStun);
    link.onState = (s) => {
      this.linkState = s;
      if (s === 'open' && this.isHost) this.sendHello();
      if (s === 'open' && !this.isHost) link.send({ t: 'hi', name: settings.name, auto: settings.nameAuto });
    };
    link.onMessage = (m) => this.onLan(m);
    this.link = link;
    return link;
  }

  /** Host a duel. With a remembered rival, the invite needs no reply code. */
  async hostLan(color: Color | 'random', rival?: Rival): Promise<string> {
    this.isHost = true;
    this.opponent = '';
    const resolved = color === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : color;
    this.newGame({ mode: 'lan', color: resolved, rules: { ...settings.rules, flip: false } });
    const link = await this.makeLink();
    const code = await link.host(rival?.fp);
    this.quickInvite = link.quick;
    return code;
  }

  /** Waiting on a reply code for an ordinary invite. */
  get awaitingReply() {
    return this.isHost && this.linkState === 'waiting' && !this.quickInvite;
  }

  async acceptReply(code: string) {
    if (!this.link) throw new Error('Create an invite first.');
    await this.link.accept(code);
  }

  /** Join from an invite. Returns the reply code to send back, or null if the host doesn't need one. */
  async joinLan(invite: string): Promise<string | null> {
    this.isHost = false;
    this.opponent = '';
    return (await this.makeLink()).join(invite);
  }

  /** Hand a reply link opened in this tab to the tab that made the invite. True if one took it. */
  passReply(reply: string): Promise<boolean> {
    if (this.awaitingReply) return this.acceptReply(reply).then(() => true, () => false);
    const ch = this.replies;
    if (!ch) return Promise.resolve(false);
    const id = Math.random().toString(36).slice(2);
    return new Promise((resolve) => {
      const done = (ok: boolean) => { ch.removeEventListener('message', onAck); resolve(ok); };
      const onAck = (e: MessageEvent) => { if (e.data?.ack === id) done(true); };
      ch.addEventListener('message', onAck);
      ch.postMessage({ reply, id });
      setTimeout(() => done(false), 1500);
    });
  }

  private noteRival(name: string) {
    const fp = this.link?.remoteFingerprint;
    if (!fp) return;
    rememberRival(fp, name);
    this.rivals = savedRivals();
  }

  forgetRival(fp: string) {
    forgetSavedRival(fp);
    this.rivals = savedRivals();
  }

  leaveLan() {
    this.link?.close();
    this.link = null;
    this.linkState = 'idle';
  }

  private sendHello() {
    this.link?.send({
      t: 'hello', v: 1, name: settings.name, hostColor: this.you!, realm: this.realm.id, pgn: this.chess.pgn(), gameId: this.id,
      rules: { ...this.rules }, clock: this.liveClocks(), auto: settings.nameAuto,
    });
  }

  private onLan(m: LanMessage) {
    switch (m.t) {
      case 'hello': {
        // Guest adopts the host's game and realm.
        cancelEngine();
        this.thinking = false;
        this.chess = new Chess();
        try { if (m.pgn) this.chess.loadPgn(m.pgn); } catch { /* fresh board */ }
        this.active = true;
        this.study = false;
        this.id = m.gameId;
        this.mode = 'lan';
        this.you = other(m.hostColor);
        this.orientation = this.you;
        this.opponent = m.name;
        this.dedupeName(m.name, m.auto);
        this.noteRival(m.name);
        this.startedAt = Date.now();
        this.result = '*';
        this.reason = '';
        this.viewPly = null;
        this.drawOffer = 'none';
        this.rematchOffer = 'none';
        this.rules = { ...settings.rules, ...m.rules, flip: false };
        this.resetClocks();
        if (m.clock) this.clockLeft = { ...m.clock };
        this.setRealm(m.realm);
        this.writeHeaders();
        this.sync();
        this.fx('start');
        break;
      }
      case 'hi':
        this.opponent = m.name;
        this.dedupeName(m.name, m.auto);
        this.noteRival(m.name);
        this.writeHeaders();
        this.persist();
        break;
      case 'move': {
        if (this.turn === this.you) return;
        try {
          const mv = this.chess.move(m.uci);
          this.after(mv);
          // The mover's own clock is the authority on how long they took.
          if (m.clock && this.rules.clock && !this.over) {
            this.clockLeft = { ...m.clock };
            this.persist();
          }
        } catch {
          this.link?.send({ t: 'sync-req' });
        }
        break;
      }
      case 'flag':
        if (this.active) this.flagFall(m.color);
        break;
      case 'sync-req':
        if (this.isHost) this.sendHello();
        break;
      case 'resign':
        this.finish(this.you === 'w' ? '1-0' : '0-1', `${this.opponent || 'Rival'} resigned`);
        this.fx('win');
        this.persist();
        break;
      case 'draw':
        if (m.action === 'offer') this.drawOffer = 'received';
        else if (m.action === 'decline') this.drawOffer = 'none';
        else {
          this.drawOffer = 'none';
          this.finish('1/2-1/2', 'agreement');
          this.fx('draw');
          this.persist();
        }
        break;
      case 'rematch':
        if (m.action === 'offer') this.rematchOffer = 'received';
        else if (this.isHost) this.startRematch();
        break;
      case 'emote':
        if (EMOTES.includes(m.text)) this.showEmote(m.text, 'them');
        break;
    }
  }

  /**
   * Two duellists shouldn't share a name. Only generated names give way: the guest's first,
   * otherwise the host's. Names someone typed themselves are left alone.
   */
  private dedupeName(theirs: string, theirsAuto = false) {
    if (theirs !== settings.name || !settings.nameAuto) return;
    if (this.isHost && theirsAuto) return; // the guest will re-roll instead
    settings.name = randomName(theirs);
    this.link?.send({ t: 'hi', name: settings.name, auto: true });
    this.writeHeaders();
    this.persist();
  }

  sendEmote(text: string) {
    if (this.mode !== 'lan' || this.linkState !== 'open' || !EMOTES.includes(text)) return;
    this.link?.send({ t: 'emote', text });
    this.showEmote(text, 'you');
  }

  private showEmote(text: string, from: 'you' | 'them') {
    const key = Date.now();
    this.emote = { text, from, key };
    setTimeout(() => { if (this.emote?.key === key) this.emote = null; }, 3000);
  }

  offerRematch() {
    if (this.rematchOffer === 'received') {
      if (this.isHost) this.startRematch();
      else this.link?.send({ t: 'rematch', action: 'accept' });
      return;
    }
    this.rematchOffer = 'sent';
    this.link?.send({ t: 'rematch', action: 'offer' });
  }

  private startRematch() {
    const color = other(this.you!);
    this.newGame({ mode: 'lan', color, rules: this.rules });
    this.sendHello();
  }
}

export const game = new Game();
