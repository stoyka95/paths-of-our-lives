/** Čas jde do serveru jen tudy, aby testy nemusely čekat doopravdy. */
export interface Clock {
  now(): number;
  /** Vrací funkci, která čekání zruší. */
  after(ms: number, run: () => void): () => void;
}

export const realClock: Clock = {
  now: Date.now,
  after(ms, run) {
    const timer = setTimeout(run, ms);
    return () => clearTimeout(timer);
  },
};
