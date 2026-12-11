// Talks to the AI judge for the "Acrosticize THIS!" daily challenge.

const JUDGE_URL = "https://judge.acrosticism.com/judge";
const PLAYER_ID_KEY = "acr_player_id";

export type JudgeRank = {
  total: number;
  higher: number;
  top_percent: number;
};

export type JudgeResult = {
  score: number;
  badge: string;
  verdict: string;
  provider: string;
  rank: JudgeRank | null;
  saved: boolean;
  alreadyPlayed: boolean;
};

const makeId = (): string =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;

// A random ID kept on this device so the judge can tell one player from another.
const getPlayerId = (): string => {
  try {
    const saved = localStorage.getItem(PLAYER_ID_KEY);
    if (saved && /^[A-Za-z0-9_-]{8,64}$/.test(saved)) return saved;
    const fresh = makeId();
    localStorage.setItem(PLAYER_ID_KEY, fresh);
    return fresh;
  } catch {
    return makeId();
  }
};

// Testing on localhost uses challenge numbers 9000 and up, so test plays never
// touch the real leaderboard.
const isLocalhost = (): boolean => {
  try {
    return window.location.hostname === "localhost";
  } catch {
    return false;
  }
};

// Returns null if the judge could not be reached or did not save the result.
export const requestJudgment = async (args: {
  challengeNumber: number;
  word: string;
  theme: string;
  lines: string[];
}): Promise<JudgeResult | null> => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const response = await fetch(JUDGE_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        challengeNumber: isLocalhost() ? args.challengeNumber + 9000 : args.challengeNumber,
        playerId: getPlayerId(),
        word: args.word,
        theme: args.theme,
        lines: args.lines,
      }),
      signal: controller.signal,
    });
    if (!response.ok) return null;
    const data = await response.json();
    if (
      typeof data.score !== "number" ||
      typeof data.badge !== "string" ||
      typeof data.verdict !== "string"
    ) {
      return null;
    }
    const rank =
      data.rank && typeof data.rank.top_percent === "number" && typeof data.rank.total === "number"
        ? (data.rank as JudgeRank)
        : null;
    return {
      score: data.score,
      badge: data.badge,
      verdict: data.verdict,
      provider: typeof data.provider === "string" ? data.provider : "",
      rank,
      saved: data.saved === true,
      alreadyPlayed: data.alreadyPlayed === true,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
};

// The "Top X%" number, or null until enough players have played for it to mean something.
export const MIN_RANK_PLAYERS = 5;

export const getTopPercent = (judgment: JudgeResult | undefined): number | null =>
  judgment && judgment.rank && judgment.rank.total >= MIN_RANK_PLAYERS
    ? judgment.rank.top_percent
    : null;