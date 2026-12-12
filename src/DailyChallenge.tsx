import React, { useEffect, useRef, useState } from "react";
import Header from "./Header";
import { getLiveStreak, readStreak, recordDailyPlay } from "./dailyStreak";
import {
  DAILY_THEMES_CACHE_KEY,
  DAILY_THEMES_CSV,
  DAILY_WORDS_CACHE_KEY,
  DAILY_WORDS_CSV,
  loadDailyList,
} from "./dailyLists";
import { containsProfanity } from "./profanity";
import { getTopPercent, requestJudgment, type JudgeResult } from "./dailyJudge";
import {
  buildShareText,
  isEmbedded,
  getDailyDateString,
  getDailyNumber,
  getDailyTheme,
  getDailyWord,
} from "./dailyUtils";
import {
  canShareImageFiles,
  cardFileName,
  downloadBlob,
  renderShareCard,
} from "./shareCard";

const TIMER_SECONDS = 120;
const STORAGE_PREFIX = "acr_daily_";

type DailyRecord = {
  word: string;
  theme: string;
  startedAt: number;
  lines: string[];
  submitted: boolean;
  filtered?: boolean;
  judgment?: JudgeResult;
};

type DailyChallengeProps = {
  onBack: () => void;
  onPlayMore: () => void;
};

const pinkToBlue = "#f673b5";
const blueToPink = "#ffffff";
const rainbow = "linear-gradient(90deg, #ff6b6b, #ffa94d, #ffe066, #69db7c, #4dabf7, #b197fc)";

const pageStyle: React.CSSProperties = {
  padding: "20px",
  maxWidth: "600px",
  margin: "0 auto",
  textAlign: "center",
  fontFamily: "Nunito, sans-serif",
  color: "#fff3d6",
  minHeight: "100vh",
};

const headingStyle: React.CSSProperties = {
  fontFamily: "Bangers, sans-serif",
  fontWeight: 400,
  fontSize: "clamp(48px, 10vw, 80px)",
  letterSpacing: "0.03em",
  lineHeight: 1.1,
  marginBottom: "20px",
  color: "#fff3d6",
  textShadow: `
    4px 0 0 #192045,
    3.5px 2px 0 #192045,
    2px 3.5px 0 #192045,
    0 4px 0 #192045,
    -2px 3.5px 0 #192045,
    -3.5px 2px 0 #192045,
    -4px 0 0 #192045,
    -3.5px -2px 0 #192045,
    -2px -3.5px 0 #192045,
    0 -4px 0 #192045,
    2px -3.5px 0 #192045,
    3.5px -2px 0 #192045
  `,
};

const smallOutline = `
  2px 0 0 #192045,
  1.4px 1.4px 0 #192045,
  0 2px 0 #192045,
  -1.4px 1.4px 0 #192045,
  -2px 0 0 #192045,
  -1.4px -1.4px 0 #192045,
  0 -2px 0 #192045,
  1.4px -1.4px 0 #192045
`;

const bigButtonStyle: React.CSSProperties = {
  display: "block",
  width: "100%",
  boxSizing: "border-box",
  padding: "16px",
  marginBottom: "16px",
  borderRadius: "8px",
  fontWeight: "bold",
  fontSize: "1.1rem",
  cursor: "pointer",
  border: "none",
  color: "#000000",
  textShadow: "none",
  fontFamily: "Nunito, sans-serif",
};

const subtitleStyle: React.CSSProperties = {
  display: "block",
  fontSize: "0.85rem",
  fontWeight: "normal",
  marginTop: "4px",
};

const themeBannerStyle: React.CSSProperties = {
  marginBottom: "20px",
  fontSize: "1.2rem",
  padding: "10px",
  borderRadius: "8px",
  background: blueToPink,
  fontWeight: "bold",
  color: "#000000",
  textAlign: "center",
  textShadow: "none",
};

const readRecord = (key: string): DailyRecord | null => {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed.word === "string" &&
      typeof parsed.theme === "string" &&
      typeof parsed.startedAt === "number" &&
      Array.isArray(parsed.lines) &&
      typeof parsed.submitted === "boolean"
    ) {
      return parsed as DailyRecord;
    }
    return null;
  } catch {
    return null;
  }
};

const enforceFirstLetter = (targetLetter: string, text: string) => {
  if (!text) return targetLetter.toUpperCase();
  return targetLetter.toUpperCase() + text.slice(1);
};

const formatTime = (seconds: number) => {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
};

// "2026-11-09" -> "Monday, November 9"
const formatDateLabel = (dateString: string) => {
  const [y, m, d] = dateString.split("-").map(Number);
  return new Date(y, m - 1, d, 12).toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
};

export default function DailyChallenge({ onBack, onPlayMore }: DailyChallengeProps) {
  const [today] = useState(() => getDailyDateString());
  const storageKey = `${STORAGE_PREFIX}${today}`;
  const number = getDailyNumber(today);

  const [record, setRecord] = useState<DailyRecord | null>(() => readRecord(storageKey));
  const [now, setNow] = useState(() => Date.now());
  const [message, setMessage] = useState("");
  const [words, setWords] = useState<string[]>([]);
  const [themes, setThemes] = useState<string[]>([]);
  const [listsLoaded, setListsLoaded] = useState(false);
  const [judging, setJudging] = useState(false);
  const [judgeError, setJudgeError] = useState(false);

  // Load today's word and theme lists from the daily challenge sheet
  useEffect(() => {
    let cancelled = false;
    Promise.all([
      loadDailyList(DAILY_WORDS_CSV, DAILY_WORDS_CACHE_KEY),
      loadDailyList(DAILY_THEMES_CSV, DAILY_THEMES_CACHE_KEY),
    ]).then(([loadedWords, loadedThemes]) => {
      if (cancelled) return;
      setWords(loadedWords);
      setThemes(loadedThemes);
      setListsLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);
  const [copyStatus, setCopyStatus] = useState("");
  const [showTextBox, setShowTextBox] = useState(false);
  const [cardBlob, setCardBlob] = useState<Blob | null>(null);
  const [cardUrl, setCardUrl] = useState("");
  const [cardFailed, setCardFailed] = useState(false);
  const [imageStatus, setImageStatus] = useState("");
  const [canShareImage] = useState(() => canShareImageFiles());
  // Same tab on the full site, new tab when shown inside an embed
  const linkTarget = isEmbedded() ? "_blank" : "_top";

  // Day streak, kept on this device. Reopening a challenge already finished today counts it too.
  const [streak, setStreak] = useState(() =>
    record && record.submitted ? recordDailyPlay(today) : readStreak()
  );
  const streakCount = getLiveStreak(streak, today);
  const shareBoxRef = useRef<HTMLTextAreaElement>(null);

  // Save progress on this device so a refresh cannot reset the clock or lose lines
  useEffect(() => {
    if (!record) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify(record));
    } catch { }
  }, [record, storageKey]);

  // If the app was left open past midnight Eastern, reload so it shows the new day
  useEffect(() => {
    const checkForNewDay = () => {
      if (document.visibilityState !== "visible") return;
      if (record && !record.submitted) return;
      if (getDailyDateString() !== today) window.location.reload();
    };
    document.addEventListener("visibilitychange", checkForNewDay);
    window.addEventListener("focus", checkForNewDay);
    return () => {
      document.removeEventListener("visibilitychange", checkForNewDay);
      window.removeEventListener("focus", checkForNewDay);
    };
  }, [today, record]);

  // Tick the clock while the player is writing
  const writing = !!record && !record.submitted;
  useEffect(() => {
    if (!writing) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [writing]);

  // Once the challenge is submitted, make the share image
  const submittedRecord = record && record.submitted ? record : null;
  useEffect(() => {
    if (!submittedRecord) return;
    if (judging) {
      // Wait for the judge so the score and badge can go on the image
      setCardBlob(null);
      setCardUrl("");
      setCardFailed(false);
      return;
    }
    let cancelled = false;
    let url = "";
    renderShareCard({
      number,
      theme: submittedRecord.theme,
      word: submittedRecord.word,
      lines: submittedRecord.lines,
      judgment: submittedRecord.judgment
        ? {
          score: submittedRecord.judgment.score,
          badge: submittedRecord.judgment.badge,
          verdict: submittedRecord.judgment.verdict,
          topPercent: getTopPercent(submittedRecord.judgment),
        }
        : undefined,
      streak: streakCount,
    })
      .then((blob) => {
        if (cancelled) return;
        url = URL.createObjectURL(blob);
        setCardBlob(blob);
        setCardUrl(url);
      })
      .catch(() => {
        if (!cancelled) setCardFailed(true);
      });
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [submittedRecord, number, streakCount, judging]);

  const secondsLeft = record
    ? Math.max(
      0,
      Math.min(TIMER_SECONDS, TIMER_SECONDS - Math.floor((now - record.startedAt) / 1000))
    )
    : TIMER_SECONDS;
  const timeIsUp = secondsLeft === 0;

  const listsReady = words.length > 0 && themes.length > 0;

  const startChallenge = () => {
    if (!listsReady) return;
    // The word and theme are picked now and then locked in for the day
    const word = getDailyWord(words, today);
    const theme = getDailyTheme(themes, today);
    if (!word) return;
    const startedAt = Date.now();
    setNow(startedAt);
    setRecord({ word, theme, startedAt, lines: [], submitted: false });
  };

  const updateLine = (index: number, value: string) => {
    setRecord((prev) => {
      if (!prev || prev.submitted) return prev;
      if (Date.now() - prev.startedAt >= TIMER_SECONDS * 1000) return prev;
      const lines = prev.word.split("").map((_, i) => prev.lines[i] || "");
      lines[index] = enforceFirstLetter(prev.word[index] || "", value);
      return { ...prev, lines };
    });
  };

  // Asks the AI judge for a verdict and keeps it with today's record
  const getJudgment = async (target: DailyRecord) => {
    setJudging(true);
    setJudgeError(false);
    const result = await requestJudgment({
      challengeNumber: number,
      word: target.word,
      theme: target.theme,
      lines: target.lines,
    });
    if (result && result.saved) {
      setRecord((prev) => (prev && prev.submitted ? { ...prev, judgment: result } : prev));
    } else {
      setJudgeError(true);
    }
    setJudging(false);
  };

  const submit = () => {
    if (!record || record.submitted) return;
    const timedOut = Date.now() - record.startedAt >= TIMER_SECONDS * 1000;
    let lines = record.word.split("").map((_, i) => record.lines[i] || "");

    const flagged = lines.map((line) => containsProfanity(line));
    const anyFlagged = flagged.some(Boolean);
    if (anyFlagged && !timedOut) {
      setMessage("A line tripped the word filter. Please reword it and submit again.");
      return;
    }
    if (anyFlagged) {
      // Time is up, so flagged lines are simply left out
      lines = lines.map((line, i) => (flagged[i] ? "" : line));
    }

    // A line that is only the auto-filled first letter counts as blank
    lines = lines.map((line) => (line.trim().length <= 1 ? "" : line.trim()));

    setMessage("");
    setStreak(recordDailyPlay(today));
    const finished = { ...record, lines, submitted: true, filtered: anyFlagged };
    setRecord(finished);
    void getJudgment(finished);
  };

  const hasAnyLine = !!record && record.lines.some((line) => (line || "").trim().length > 1);

  const shareText = record
    ? buildShareText({
      number,
      theme: record.theme,
      word: record.word,
      lines: record.lines,
      judgment: record.judgment
        ? {
          score: record.judgment.score,
          badge: record.judgment.badge,
          verdict: record.judgment.verdict,
          topPercent: getTopPercent(record.judgment),
        }
        : undefined,
      streak: streakCount,
    })
    : "";

  const copyShare = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopyStatus("Copied! Now paste it anywhere you like.");
    } catch {
      setShowTextBox(true);
      setCopyStatus("Could not copy automatically. Select the text below and copy it manually.");
    }
  };

  // Shares the image and the full words together. If this device cannot share a file,
  // the image is saved and the words are copied so they can be pasted with it.
  const shareImageAndWords = async () => {
    if (!cardBlob) return;
    const fileName = cardFileName(number);
    if (canShareImage) {
      try {
        const file = new File([cardBlob], fileName, { type: "image/png" });
        await navigator.share({ files: [file], text: shareText });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    downloadBlob(cardBlob, fileName);
    try {
      await navigator.clipboard.writeText(shareText);
      setImageStatus("Image saved and words copied. Attach the image and paste the words into your post!");
    } catch {
      setImageStatus("Image saved. Use the Copy button above to get the words.");
    }
  };

  // Screen 1: ready
  if (!record) {
    return (
      <div style={pageStyle}>
        <Header />
        <h1 style={headingStyle}>Get Ready!</h1>
        <p
          style={{
            fontSize: "1.5rem",
            fontWeight: "bold",
            marginBottom: "8px",
            textShadow: `
      2px 0 0 #192045,
      1.4px 1.4px 0 #192045,
      0 2px 0 #192045,
      -1.4px 1.4px 0 #192045,
      -2px 0 0 #192045,
      -1.4px -1.4px 0 #192045,
      0 -2px 0 #192045,
      1.4px -1.4px 0 #192045
    `,
          }}
        >
          {`Daily Challenge No. ${number}`}
        </p>
        <p
          style={{
            fontSize: "1.2rem",
            marginBottom: "32px",
            textShadow: `
      2px 0 0 #192045,
      1.4px 1.4px 0 #192045,
      0 2px 0 #192045,
      -1.4px 1.4px 0 #192045,
      -2px 0 0 #192045,
      -1.4px -1.4px 0 #192045,
      0 -2px 0 #192045,
      1.4px -1.4px 0 #192045
    `,
          }}
        >
          {formatDateLabel(today)}
        </p>
        {streakCount > 0 && (
          <p
            style={{
              fontSize: "1.1rem",
              marginBottom: "12px",
              fontWeight: "bold",
              textShadow: `
        2px 0 0 #192045,
        1.4px 1.4px 0 #192045,
        0 2px 0 #192045,
        -1.4px 1.4px 0 #192045,
        -2px 0 0 #192045,
        -1.4px -1.4px 0 #192045,
        0 -2px 0 #192045,
        1.4px -1.4px 0 #192045
      `,
            }}
          >
            {`Day streak: ${streakCount}. Play today to keep it going!`}
          </p>
        )}
        <p
          style={{
            fontSize: "1.2rem",
            marginBottom: "4px",
            fontWeight: "bold",
            textShadow: `
      2px 0 0 #192045,
      1.4px 1.4px 0 #192045,
      0 2px 0 #192045,
      -1.4px 1.4px 0 #192045,
      -2px 0 0 #192045,
      -1.4px -1.4px 0 #192045,
      0 -2px 0 #192045,
      1.4px -1.4px 0 #192045
    `,
          }}
        >
          The theme is hidden until you are ready to acrosticize.
        </p>
        <p
          style={{
            fontSize: "1rem",
            marginBottom: "28px",
            textShadow: `
      2px 0 0 #192045,
      1.4px 1.4px 0 #192045,
      0 2px 0 #192045,
      -1.4px 1.4px 0 #192045,
      -2px 0 0 #192045,
      -1.4px -1.4px 0 #192045,
      0 -2px 0 #192045,
      1.4px -1.4px 0 #192045
    `,
          }}
        >
          Click the button below. You will have 2 minutes to write your backronym.
        </p>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: "16px",
            marginTop: "20px",
          }}
        > <button
          onClick={startChallenge}
          disabled={!listsReady}
          style={{
            ...bigButtonStyle,
            background: rainbow,
            opacity: listsReady ? 1 : 0.5,
            cursor: listsReady ? "pointer" : "not-allowed",
            marginBottom: 0,
          }}
        >
            {listsReady
              ? "Acrosticize THIS!"
              : listsLoaded
                ? "Could not load. Check your connection and refresh."
                : "Loading..."}
          </button>

          <button
            onClick={onBack}
            style={{
              ...bigButtonStyle, background: blueToPink, marginBottom: 0,
            }}
          >
            Back
          </button>
        </div>

      </div>
    );
  }

  // Screen 2: writing
  if (!record.submitted) {
    const timerColor = secondsLeft <= 30 ? "#ff4444" : secondsLeft <= 60 ? "#ffaa00" : "#44cc44";

    return (
      <div style={pageStyle}>
        <Header />
        <h2
          style={{
            fontFamily: "Bangers, sans-serif",
            fontWeight: 400,
            fontSize: "clamp(28px, 6vw, 40px)",
            letterSpacing: "0.03em",
            lineHeight: 1.1,
            marginTop: "0",
            marginBottom: "16px",
            color: "#fff3d6",
            textShadow: `
      2px 0 0 #192045,
      1.4px 1.4px 0 #192045,
      0 2px 0 #192045,
      -1.4px 1.4px 0 #192045,
      -2px 0 0 #192045,
      -1.4px -1.4px 0 #192045,
      0 -2px 0 #192045,
      1.4px -1.4px 0 #192045
    `,
          }}
        >
          {`Daily Challenge No. ${number}`}
        </h2>

        <div
          style={{
            fontSize: "2.5rem",
            fontWeight: "bold",
            color: timerColor,
            fontFamily: "Bangers, sans-serif",
            letterSpacing: "0.03em",
            textShadow: smallOutline,
            marginBottom: "16px",
          }}
        >
          {formatTime(secondsLeft)}
        </div>

        {timeIsUp && (
          <div
            style={{
              color: "#ff4444",
              textShadow: smallOutline,
              fontWeight: "bold",
              marginBottom: "12px",
              fontSize: "1.2rem",
            }}
          >
            Time is up! Submit your backronym.
          </div>
        )}

        <div style={themeBannerStyle}>{record.theme}</div>

        {record.word.split("").map((letter, i) => (
          <div key={i} style={{ display: "flex", alignItems: "center", marginBottom: "12px" }}>
            <div
              style={{
                width: "40px",
                height: "40px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontWeight: "bold",
                fontSize: "1.2rem",
                color: "#000000",
                background: pinkToBlue,
                borderRadius: "6px",
                marginRight: "10px",
                flexShrink: 0,
                textShadow: "none",
              }}
            >
              {letter.toUpperCase()}
            </div>

            <input
              type="text"
              value={record.lines[i] || ""}
              onChange={(e) => updateLine(i, e.target.value)}
              disabled={timeIsUp}
              maxLength={100}
              placeholder="Type your line..."
              style={{
                flex: 1,
                minWidth: 0,
                padding: "10px",
                fontSize: "1rem",
                borderRadius: "6px",
                border: "1px solid #ccc",
                textShadow: "none",
              }}
            />
          </div>
        ))}

        {message && (
          <div style={{ color: "#ff9999", fontWeight: "bold", marginTop: "12px", textShadow: smallOutline }}>{message}</div>
        )}

        <button
          onClick={submit}
          disabled={!hasAnyLine}
          style={{
            ...bigButtonStyle,
            marginTop: "20px",
            background: pinkToBlue,
            opacity: hasAnyLine ? 1 : 0.5,
            cursor: hasAnyLine ? "pointer" : "not-allowed",
          }}
        >
          Submit Backronym
        </button>
      </div>
    );
  }

    // Screen 3: done and share
  const topPercent = getTopPercent(record.judgment);

  return (
    <div style={pageStyle}>
      <Header compact />
      <h1 style={headingStyle}>Nice work!</h1>
      <p style={{ fontSize: "1.1rem", marginBottom: "20px", textShadow: smallOutline }}>
        Share your backronym with your friends. Come back tomorrow for a new challenge.
      </p>

      {streakCount > 0 && (
        <p style={{ fontSize: "1.2rem", fontWeight: "bold", marginBottom: "20px", textShadow: smallOutline }}>
          {`Day streak: ${streakCount}`}
          {streak.best > streakCount ? ` (best: ${streak.best})` : ""}
        </p>
      )}

      {!cardFailed && (
        <button
          onClick={shareImageAndWords}
          disabled={!cardBlob}
          style={{
            ...bigButtonStyle,
            background: rainbow,
            boxShadow: "0 0 0 3px #fff2cc, 0 0 24px rgba(122, 252, 255, 0.8)",
            opacity: cardBlob ? 1 : 0.5,
            cursor: cardBlob ? "pointer" : "not-allowed",
          }}
        >
          {canShareImage ? "Share Your Backronym" : "Save Image + Copy Text"}
          <span style={subtitleStyle}>Image, Text and Tags</span>
        </button>
      )}

      {imageStatus && <p style={{ marginBottom: "16px", textShadow: smallOutline }}>{imageStatus}</p>}

      <button
        onClick={copyShare}
        style={{
          ...bigButtonStyle,
          background: blueToPink,
          width: "40%",
          marginLeft: "auto",
          marginRight: "auto",
          padding: "10px",
          fontSize: "0.95rem",
        }}
      >
        Copy Text
      </button>

      {copyStatus && <p style={{ marginBottom: "16px", textShadow: smallOutline }}>{copyStatus}</p>}

      {(cardFailed || showTextBox) && (
        <textarea
          ref={shareBoxRef}
          readOnly
          value={shareText}
          rows={shareText.split("\n").length + 1}
          style={{
            display: "block",
            width: "100%",
            boxSizing: "border-box",
            padding: "12px",
            marginBottom: "16px",
            fontSize: "1rem",
            fontFamily: "Nunito, sans-serif",
            textAlign: "left",
            borderRadius: "8px",
            border: "1px solid #ccc",
            resize: "none",
            color: "#000000",
            background: "#ffffff",
            textShadow: "none",
          }}
        />
      )}

      {judging && (
        <p style={{ fontSize: "1.1rem", marginBottom: "20px", textShadow: smallOutline }}>
          The judge is reading your backronym...
        </p>
      )}

      {record.judgment && (
        <div style={{ marginBottom: "20px" }}>
          <div
            style={{
              fontFamily: "Bangers, sans-serif",
              fontWeight: 400,
              fontSize: "1.35rem",
              letterSpacing: "0.03em",
              lineHeight: 1.3,
              marginBottom: "12px",
              textShadow: smallOutline,
            }}
          >
            {record.judgment.verdict}
          </div>
          <div
            style={{
              display: "inline-block",
              maxWidth: "100%",
              boxSizing: "border-box",
              background: pinkToBlue,
              color: "#000000",
              fontWeight: "bold",
              fontSize: "1.3rem",
              padding: "8px 22px",
              borderRadius: "30px",
              textShadow: "none",
            }}
          >
            {`${record.judgment.score}/100 · ${record.judgment.badge}`}
          </div>
          {topPercent !== null && (
            <div
              style={{
                fontSize: "0.95rem",
                fontWeight: "bold",
                marginTop: "8px",
                textShadow: smallOutline,
              }}
            >
              {`Top ${topPercent}% of players today`}
            </div>
          )}
        </div>
      )}

      {!record.judgment && !judging && (
        <button
          onClick={() => void getJudgment(record)}
          style={{ ...bigButtonStyle, background: blueToPink }}
        >
          {judgeError ? "The judge is on a break. Try again" : "Get my AI verdict"}
        </button>
      )}

      {cardUrl ? (
        <img
          src={cardUrl}
          alt={`Your Acrosticize THIS! backronym for challenge No. ${number}`}
          style={{
            display: "block",
            width: "100%",
            height: "auto",
            borderRadius: "12px",
            marginBottom: "16px",
          }}
        />
      ) : (
        !cardFailed && <p style={{ marginBottom: "16px", textShadow: smallOutline }}>Making your share image...</p>
      )}

      {cardFailed && (
        <p style={{ marginBottom: "16px", textShadow: smallOutline }}>
          The share image could not be made, but you can still copy the text above.
        </p>
      )}

      {record.filtered && (
        <p style={{ fontSize: "0.95rem", marginBottom: "16px", textShadow: smallOutline }}>
          A line was left out by the word filter.
        </p>
      )}

      <button onClick={onPlayMore} style={{ ...bigButtonStyle, background: pinkToBlue }}>
        Play More
        <span style={subtitleStyle}>Online or Practice Modes</span>
      </button>

      <a
        href="https://shop.acrosticism.com"
        target={linkTarget}
        rel="noopener noreferrer"
        style={{
          ...bigButtonStyle,
          background: blueToPink,
          textDecoration: "none",
          width: "80%",
          marginLeft: "auto",
          marginRight: "auto",
        }}
      >
        Buy The Game
      </a>

      <a
        href="https://www.acrosticism.com"
        target={linkTarget}
        rel="noopener noreferrer"
        style={{
          ...bigButtonStyle,
          background: pinkToBlue,
          textDecoration: "none",
          width: "60%",
          marginLeft: "auto",
          marginRight: "auto",
          padding: "10px",
          fontSize: "0.95rem",
        }}
      >
        Acrosticism.com
      </a>

      <button
        onClick={onBack}
        style={{
          ...bigButtonStyle,
          background: blueToPink,
          width: "40%",
          marginLeft: "auto",
          marginRight: "auto",
          padding: "10px",
          fontSize: "0.95rem",
        }}
      >
        Back to Home
      </button>
    </div>
  );
}