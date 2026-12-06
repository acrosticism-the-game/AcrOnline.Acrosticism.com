import React, { useEffect, useState, useRef } from "react";
import Header from "./Header";
import { supabase } from "./supabaseClient";
import OnlineLanding from "./OnlineLanding";
import CreateRoom from "./CreateRoom";
import JoinRoom from "./JoinRoom";
import WaitingLobby from "./WaitingLobby";
import { startMatch, closeRoom, leaveRoom, removePlayer } from "./roomUtils";
import { chooseTheme, chooseWinners, advanceToNextRound, isLastTurnOfMatch, startNewMatch, showResults, forceAdvanceToJudging, declareLie } from "./roomUtils";
import ThemeSelect from "./ThemeSelect";
import WritingPhaseOnline from "./WritingPhaseOnline";
import JudgingScreen from "./JudgingScreen";
import RevealScreen from "./RevealScreen";
import MatchComplete from "./MatchComplete";
import PostMatchChoice from "./PostMatchChoice";
import TrueHome from "./TrueHome";
import { saveSession, loadSession, clearSession, Role } from "./session";
import { useSpectatorCount } from "./presence";
import SpectatorWriting from "./SpectatorWriting";
import SpectatorJudging from "./SpectatorJudging";
import DailyChallenge from "./DailyChallenge";
import { pink, white, cream, outlineSmall, headingStyle, subtextStyle, buttonStyle, backButtonStyle, rainbow, rainbowSoft } from "./theme";

// Google Sheets CSV URLs
const WORDS_CSV =
  "https://docs.google.com/spreadsheets/d/e/2PACX-1vQTp4cZ6kcgitCy2LF9tVrIIc3tSGHw7psHIKqR7mJX-FLwFdl2evJlMDsj164KEIITIWOC-7Q9r4L3/pub?gid=0&output=csv";

const THEMES_CSV =
  "https://docs.google.com/spreadsheets/d/e/2PACX-1vQTp4cZ6kcgitCy2LF9tVrIIc3tSGHw7psHIKqR7mJX-FLwFdl2evJlMDsj164KEIITIWOC-7Q9r4L3/pub?gid=750964402&output=csv";

// Utility: parse CSV into array of strings
const parseCSV = (csv: string) => {
  const lines = csv.trim().split("\n");
  const rows = lines.slice(1);
  return rows
    .map((row) => row.trim())
    .filter((row) => row.length > 0);
};

type Phase = "setup" | "start" | "writing" | "reveal";
type ThemeMode = "random" | "custom";

const TIMER_SECONDS = 120;

export default function AcrOnline() {
  // App background
  useEffect(() => {
    document.body.style.background = "#2369a9";
  }, []);

  // Core state
  const [players, setPlayers] = useState<string[]>([]);
  const [words, setWords] = useState<string[]>([]);
  const [themes, setThemes] = useState<string[]>([]);

  const [phase, setPhase] = useState<Phase>("setup");

  const [themeMode, setThemeMode] = useState<ThemeMode>("random");
  const [customTheme, setCustomTheme] = useState<string>("");
  const [selectedTheme, setSelectedTheme] = useState<string>("");
  const [themeRevealed, setThemeRevealed] = useState<boolean>(false);

  const [currentPlayerIndex, setCurrentPlayerIndex] = useState<number>(0);
  const [playerWords, setPlayerWords] = useState<string[]>([]);
  const [currentLines, setCurrentLines] = useState<string[]>([]);
  const [submissions, setSubmissions] = useState<Record<string, string[]>>({});

  // Timer state
  const [timeLeft, setTimeLeft] = useState<number>(TIMER_SECONDS);
  const [timerRunning, setTimerRunning] = useState<boolean>(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Online mode state
  const [mode, setMode] = useState<"trueHome" | "local" | "daily" | "onlineLanding" | "onlineCreate" | "onlineJoin" | "onlineLobby" | "onlineRound">("trueHome");
  const [onlineRoomId, setOnlineRoomId] = useState("");
  const [onlineRoomCode, setOnlineRoomCode] = useState("");
  const [onlinePlayerId, setOnlinePlayerId] = useState("");
  const [onlineIsHost, setOnlineIsHost] = useState(false);
  const [currentRound, setCurrentRound] = useState<{
    id: string;
    phase: string;
    judge_player_id: string;
    theme: string | null;
    winning_submission_id: string | null;
  } | null>(null);
  const [anonymousSubmissions, setAnonymousSubmissions] = useState(true);
  const [wordFilter, setWordFilter] = useState(false);
  const [roomStatus, setRoomStatus] = useState("waiting");
  const [isLastTurn, setIsLastTurn] = useState(false);
  const [matchNumber, setMatchNumber] = useState(1);
  const [showResultsPage, setShowResultsPage] = useState(false);
  const [restoring, setRestoring] = useState(true);
  // Set when the daily results screen sends the player to the mode choice
  const [openModeChoice, setOpenModeChoice] = useState(false);
  useEffect(() => {
    if (mode !== "trueHome") setOpenModeChoice(false);
  }, [mode]);
  const [onlineRole, setOnlineRole] = useState<Role>("player");
  const [hostToken, setHostToken] = useState("");
  const [playerToken, setPlayerToken] = useState("");
  const [initialCode, setInitialCode] = useState("");
  const [notice, setNotice] = useState("");
  const [showPlayerPanel, setShowPlayerPanel] = useState(false);
  const [panelPlayers, setPanelPlayers] = useState<{ id: string; player_name: string }[]>([]);
  const [panelError, setPanelError] = useState("");
  const spectatorCount = useSpectatorCount(onlineRoomId, onlineRole);

  useEffect(() => {
    if (!onlineRoomId) return;

    const fetchCurrentRound = async () => {
      const { data: roomData } = await supabase
        .from("rooms")
        .select("anonymous_submissions, word_filter, status, match_number")
        .eq("id", onlineRoomId)
        .maybeSingle();

      if (!roomData) return;

      setAnonymousSubmissions(roomData.anonymous_submissions);
      setWordFilter(!!roomData.word_filter);
      setRoomStatus(roomData.status);
      setMatchNumber(roomData.match_number);

      const { data } = await supabase
        .from("rounds")
        .select("id, phase, judge_player_id, theme, winning_submission_id")
        .eq("room_id", onlineRoomId)
        .eq("match_number", roomData.match_number)
        .order("round_number", { ascending: false })
        .limit(1)
        .maybeSingle();


      if (data) {
        setCurrentRound(data);
        setMode("onlineRound");
      }
    };

    const channel = supabase
      .channel(`rounds-${onlineRoomId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "rounds", filter: `room_id=eq.${onlineRoomId}` },
        () => {
          fetchCurrentRound();
        }
      )
      .subscribe();

    fetchCurrentRound();


    return () => {
      supabase.removeChannel(channel);
    };
  }, [onlineRoomId]);

  useEffect(() => {
    if (currentRound && currentRound.phase === "reveal") {
      isLastTurnOfMatch(onlineRoomId, currentRound.judge_player_id).then(setIsLastTurn);
    }
  }, [currentRound, onlineRoomId]);
  useEffect(() => {
    if (!currentRound || currentRound.phase !== "writing" || onlineRole !== "player") return;

    const interval = setInterval(async () => {
      const { data: round } = await supabase
        .from("rounds")
        .select("writing_started_at, phase")
        .eq("id", currentRound.id)
        .maybeSingle();

      if (!round || round.phase !== "writing" || !round.writing_started_at) return;

      const elapsedSeconds = (Date.now() - new Date(round.writing_started_at).getTime()) / 1000;

      if (elapsedSeconds >= 125) {
        try {
          await forceAdvanceToJudging(currentRound.id, onlinePlayerId, playerToken);
        } catch (err: any) {
          console.error("Failed to force-advance:", err.message);
        }
      }
    }, 5000);

    return () => clearInterval(interval);
  }, [currentRound, onlineRole, onlinePlayerId, playerToken]);
  useEffect(() => {
    if (!onlineRoomId) return;

    const roomChannel = supabase
      .channel(`room-status-${onlineRoomId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "rooms", filter: `id=eq.${onlineRoomId}` },
        (payload: any) => {
          if (payload.new) {
            setRoomStatus(payload.new.status);
            setAnonymousSubmissions(payload.new.anonymous_submissions);
            setWordFilter(!!payload.new.word_filter);
            setMatchNumber(payload.new.match_number);

            setShowResultsPage(payload.new.viewing_results);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(roomChannel);
    };
  }, [onlineRoomId]);

  useEffect(() => {
    const restore = async () => {
      try {
        // A link ending in ?daily=1 opens straight into the daily challenge
        if (new URLSearchParams(window.location.search).get("daily") === "1") {
          setMode("daily");
          return;
        }

        const saved = loadSession();
        if (!saved) {
          const codeFromUrl = new URLSearchParams(window.location.search).get("room");
          if (codeFromUrl) {
            setInitialCode(codeFromUrl.toUpperCase());
            setMode("onlineJoin");
          }
          return;
        }

        if (
          (saved.role === "player" && !saved.playerToken) ||
          (saved.isHost && !saved.hostToken)
        ) {
          clearSession();
          setNotice("Your game was started on an older version, so please rejoin.");
          setMode("onlineLanding");
          return;
        }

        const { data: room } = await supabase
          .from("rooms").select("id").eq("id", saved.roomId).maybeSingle();
        let playerOk = true;
        if (saved.role === "player") {
          const { data: player } = await supabase
            .from("room_players").select("id").eq("id", saved.playerId).maybeSingle();
          playerOk = !!player;
        }

        if (!room || !playerOk) {
          clearSession();
          return;
        }

        setOnlineRoomId(saved.roomId);
        setOnlineRoomCode(saved.roomCode);
        setOnlinePlayerId(saved.playerId);
        setOnlineIsHost(saved.isHost);
        setOnlineRole(saved.role);
        setHostToken(saved.hostToken);
        setPlayerToken(saved.playerToken);
        setMode("onlineLobby");
      } finally {
        setRestoring(false);
      }
    };
    restore();
  }, []);
  // If the host removes this player mid-game, send them home
  useEffect(() => {
    if (mode !== "onlineRound" || onlineRole !== "player" || !onlinePlayerId) return;

    const id = setInterval(async () => {
      const { data, error } = await supabase
        .from("room_players")
        .select("id")
        .eq("id", onlinePlayerId)
        .maybeSingle();

      if (!error && !data) {
        clearSession();
        setRoomStatus("waiting");
        setOnlineRoomId("");
        setOnlineRoomCode("");
        setOnlinePlayerId("");
        setOnlineRole("player");
        setCurrentRound(null);
        setMode("onlineLanding");
        setNotice("The host removed you from the game.");
      }
    }, 5000);

    return () => clearInterval(id);
  }, [mode, onlineRole, onlinePlayerId]);

  // If the host closes the room while others are waiting, send them home
  useEffect(() => {
    if (roomStatus === "closed" && mode === "onlineLobby" && !onlineIsHost) {
      clearSession();
      setRoomStatus("waiting");
      setOnlineRoomId("");
      setOnlineRoomCode("");
      setOnlinePlayerId("");
      setOnlineRole("player");
      setCurrentRound(null);
      setMode("onlineLanding");
      setNotice("The host closed this room.");
    }
  }, [roomStatus, mode, onlineIsHost]);

  // Fetch words and themes from Google Sheets
  useEffect(() => {
    const WORDS_KEY = "acr_words_cache";
    const THEMES_KEY = "acr_themes_cache";

    const readCache = (key: string): string[] => {
      try {
        const raw = localStorage.getItem(key);
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return [];
      }
    };

    // Use the saved copy right away, then refresh from Google in the background
    const cachedWords = readCache(WORDS_KEY);
    const cachedThemes = readCache(THEMES_KEY);
    if (cachedWords.length > 0) setWords(cachedWords);
    if (cachedThemes.length > 0) setThemes(cachedThemes);

    const load = async (
      url: string,
      key: string,
      apply: (rows: string[]) => void
    ) => {
      try {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const text = await res.text();
        if (/^\s*<(!doctype|html)/i.test(text)) {
          throw new Error("Got a web page instead of the list");
        }
        const rows = parseCSV(text);
        if (rows.length < 5) throw new Error("Too few rows in the list");
        apply(rows);
        try {
          localStorage.setItem(key, JSON.stringify(rows));
        } catch { }
      } catch (err) {
        console.error("Could not refresh from Google Sheets, using the saved copy:", err);
      }
    };

    load(WORDS_CSV, WORDS_KEY, setWords);
    load(THEMES_CSV, THEMES_KEY, setThemes);
  }, []);

  // Timer logic
  useEffect(() => {
    if (timerRunning && timeLeft > 0) {
      timerRef.current = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            clearInterval(timerRef.current!);
            setTimerRunning(false);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [timerRunning, timeLeft]);

  const startTimer = () => {
    setTimeLeft(TIMER_SECONDS);
    setTimerRunning(true);
  };

  const stopTimer = () => {
    setTimerRunning(false);
    if (timerRef.current) clearInterval(timerRef.current);
  };

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, "0")}`;
  };

  // Shuffle helper
  const shuffle = (arr: string[]) => [...arr].sort(() => Math.random() - 0.5);

  // Effective theme
  const effectiveTheme =
    themeMode === "custom" && customTheme.trim().length > 0
      ? customTheme.trim()
      : selectedTheme;

  // Add a player (max 6)
  const addPlayer = () => {
    if (players.length < 6) {
      setPlayers([...players, ""]);
    }
  };

  // Update player name
  const updatePlayerName = (index: number, value: string) => {
    const updated = [...players];
    updated[index] = value;
    setPlayers(updated);
  };

  const canContinueFromSetup =
    players.length > 0 && players.every((p) => p.trim().length > 0) &&
    (themeMode === "random" || customTheme.trim().length > 0);

  // Begin round setup
  const beginStartSetup = () => {
    if (!canContinueFromSetup) return;
    if (words.length < players.length) {
      console.warn("Not enough words loaded for all players.");
      return;
    }

    const shuffledWords = shuffle(words);
    const assigned = shuffledWords.slice(0, players.length);
    setPlayerWords(assigned);

    const randomTheme =
      themes[Math.floor(Math.random() * themes.length)] || "";
    setSelectedTheme(randomTheme);

    setCurrentPlayerIndex(0);
    setSubmissions({});
    setCurrentLines([]);
    setThemeRevealed(false);
    setPhase("start");
  };

  // Reveal theme and move into writing phase
  const startWritingPhase = () => {
    setThemeRevealed(true);
    setPhase("writing");
    setCurrentLines([]);
    startTimer();
  };

  // Auto-correct first letter
  const enforceFirstLetter = (targetLetter: string, text: string) => {
    if (!text) return targetLetter.toUpperCase();
    const rest = text.slice(1);
    return targetLetter.toUpperCase() + rest;
  };

  // Handle typing for a single line
  const updateLine = (index: number, value: string, word: string) => {
    const correctLetter = word[index] || "";
    const corrected = enforceFirstLetter(correctLetter, value);
    const updated = [...currentLines];
    updated[index] = corrected;
    setCurrentLines(updated);
  };

  // Submit lines for current player
  const submitPlayerLines = () => {
    stopTimer();
    const playerName = players[currentPlayerIndex];
    const updatedSubmissions = { ...submissions, [playerName]: currentLines };
    setSubmissions(updatedSubmissions);

    if (currentPlayerIndex < players.length - 1) {
      setCurrentPlayerIndex(currentPlayerIndex + 1);
      setCurrentLines([]);
      startTimer();
    } else {
      setPhase("reveal");
    }
  };

  // Next round
  const nextRound = () => {
    if (players.length === 0) {
      setPhase("setup");
      return;
    }

    if (words.length < players.length) {
      console.warn("Not enough words loaded for all players.");
      setPhase("setup");
      return;
    }

    const shuffledWords = shuffle(words);
    const assigned = shuffledWords.slice(0, players.length);
    setPlayerWords(assigned);

    const randomTheme =
      themes[Math.floor(Math.random() * themes.length)] || "";
    setSelectedTheme(randomTheme);

    setCurrentPlayerIndex(0);
    setSubmissions({});
    setCurrentLines([]);
    setThemeRevealed(false);
    setPhase("start");
  };

  // Render writing phase
  const renderWritingPhase = () => {
    const currentPlayer = players[currentPlayerIndex];
    const currentWord = playerWords[currentPlayerIndex] || "";
    const timerColor = timeLeft <= 30 ? "#ff4444" : timeLeft <= 60 ? "#ffaa00" : "#44cc44";

    return (
      <div style={{ padding: "20px", maxWidth: "560px", margin: "0 auto", fontFamily: "Nunito, sans-serif", color: cream, textShadow: outlineSmall, background: "transparent", minHeight: "100vh" }}>
        <Header />
        <h2 style={subtextStyle}>Acrosticize your Word! You have 2 minutes.</h2>
        <h3 style={{ ...headingStyle, fontSize: "clamp(32px, 8vw, 56px)" }}>Player: {currentPlayer}</h3>

        {/* Timer */}
        <div
          style={{
            fontFamily: "Bangers, sans-serif",
            letterSpacing: "0.03em",
            fontSize: "2.5rem",
            fontWeight: 400,
            color: timerColor,
            marginBottom: "16px",
            textAlign: "center",
          }}
        >
          {formatTime(timeLeft)}
        </div>

        {timeLeft === 0 && (
          <div
            style={{
              color: "#ff4444",
              fontWeight: "bold",
              textAlign: "center",
              marginBottom: "12px",
              fontSize: "1.2rem",
            }}
          >
            Time is up! Submit your backronym.
          </div>
        )}

        {themeRevealed && effectiveTheme && (
          <div
            style={{
              marginBottom: "20px",
              fontSize: "1.2rem",
              padding: "10px",
              borderRadius: "8px",
              background: rainbowSoft,
              fontWeight: "bold",
              color: "#000000",
              textShadow: "none",
              textAlign: "center",
            }}
          >
            {effectiveTheme}
          </div>
        )}

        {currentWord.split("").map((letter, i) => {
          const accent = pink;

          return (
            <div
              key={i}
              style={{
                display: "flex",
                alignItems: "center",
                marginBottom: "12px",
              }}
            >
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
                  background: accent,
                  textShadow: "none",
                  borderRadius: "6px",
                  marginRight: "10px",
                }}
              >
                {letter.toUpperCase()}
              </div>

              <input
                type="text"
                value={currentLines[i] || ""}
                onChange={(e) => updateLine(i, e.target.value, currentWord)}
                placeholder="Type your line..."
                style={{
                  flex: 1,
                  padding: "10px",
                  fontSize: "1rem",
                  borderRadius: "6px",
                  border: "1px solid #ccc",
                }}
              />
            </div>
          );
        })}

        <button
          onClick={submitPlayerLines}
          style={{
            ...buttonStyle,
            background: pink,
            maxWidth: "360px",
            marginTop: "20px",
            marginLeft: "auto",
            marginRight: "auto",
          }}
        >
          Submit Backronym
        </button>
      </div>
    );
  };

  // Render reveal phase
  const renderRevealPhase = () => {
    return (
      <div style={{ padding: "20px", maxWidth: "560px", margin: "0 auto", fontFamily: "Nunito, sans-serif", color: cream, textShadow: outlineSmall, background: "transparent", minHeight: "100vh" }}>
        <Header />
        <h2 style={{ ...headingStyle, fontSize: "clamp(36px, 8vw, 64px)" }}>Time to judge your submissions!</h2>

        {effectiveTheme && (
          <div
            style={{
              marginBottom: "20px",
              fontSize: "1.2rem",
              padding: "10px",
              borderRadius: "8px",
              background: rainbowSoft,
              textShadow: "none",
              fontWeight: "bold",
              color: "#000000",
              textAlign: "center",
            }}
          >
            Theme: {effectiveTheme}
          </div>
        )}

        {players.map((player, idx) => {
          const word = playerWords[idx] || "";
          const lines = submissions[player] || [];
          const accent = pink;

          return (
            <div key={idx} style={{ marginBottom: "24px", padding: "16px", borderRadius: "10px", background: white, color: "#192045", textShadow: "none", textAlign: "left" }}>
              <h3>{player}</h3>
              {word.split("").map((letter, i) => (
                <div
                  key={i}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    marginBottom: "8px",
                  }}
                >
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
                      background: accent,
                      textShadow: "none",
                      borderRadius: "6px",
                      marginRight: "10px",
                    }}
                  >
                    {letter.toUpperCase()}
                  </div>
                  <div style={{ fontSize: "1rem" }}>
                    {lines[i] || ""}
                  </div>
                </div>
              ))}
            </div>
          );
        })}

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", marginTop: "20px" }}>
          <button
            onClick={nextRound}
            style={{
              ...buttonStyle,
              background: rainbow,
              marginBottom: 0,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: "2px",
              lineHeight: 1.1,
            }}
          >
            <span>Next Turn</span>
            <span style={{ fontFamily: "Nunito, sans-serif", fontSize: "0.7rem", fontWeight: "bold" }}>
              Keep Playing
            </span>
          </button>

          <button
            onClick={() => {
              setPlayers([]);
              setPlayerWords([]);
              setSubmissions({});
              setCurrentLines([]);
              setCurrentPlayerIndex(0);
              setPhase("setup");
            }}
            style={{
              ...buttonStyle,
              background: pink,
              marginBottom: 0,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: "2px",
              lineHeight: 1.1,
            }}
          >
            <span>New Game</span>
            <span style={{ fontFamily: "Nunito, sans-serif", fontSize: "0.7rem", fontWeight: "bold" }}>
              Start Over
            </span>
          </button>

          <button
            onClick={() => {
              window.location.href = "https://shop.acrosticism.com";
            }}
            style={{
              ...buttonStyle,
              background: pink,
              marginBottom: 0,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: "2px",
              lineHeight: 1.1,
            }}
          >
            <span>Buy Now</span>
            <span style={{ fontFamily: "Nunito, sans-serif", fontSize: "0.7rem", fontWeight: "bold" }}>
              Get Your Copy
            </span>
          </button>

          <button
            onClick={() => {
              setPlayers([]);
              setPlayerWords([]);
              setSubmissions({});
              setCurrentLines([]);
              setCurrentPlayerIndex(0);
              setPhase("setup");
              setMode("trueHome");
            }}
            style={{
              ...buttonStyle,
              background: white,
              marginBottom: 0,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: "2px",
              lineHeight: 1.1,
            }}
          >
            <span>Home</span>
            <span style={{ fontFamily: "Nunito, sans-serif", fontSize: "0.7rem", fontWeight: "bold" }}>
              Main Menu
            </span>
          </button>
      </div>
</div >
    );
};

const showHostTools =
  onlineIsHost &&
  mode === "onlineRound" &&
  currentRound !== null &&
  roomStatus !== "match_complete" &&
  ["theme_select", "writing", "judging", "reveal"].includes(currentRound.phase);

const skipJudge = async () => {
  if (!currentRound) return;
  if (!window.confirm("Skip the current judge and move to the next turn?")) return;
  try {
    await advanceToNextRound(onlineRoomId, currentRound.id, onlinePlayerId, playerToken, hostToken);
  } catch (err: any) {
    console.error("Failed to skip judge:", err.message);
  }
};

const hostButtonStyle: React.CSSProperties = {
  padding: "8px 14px",
  borderRadius: "8px",
  border: "none",
  background: "rgba(0,0,0,0.55)",
  color: "#fff2cc",
  fontFamily: "Nunito, sans-serif",
  fontWeight: "bold",
  cursor: "pointer",
};

const openPlayerPanel = async () => {
  setPanelError("");
  const { data } = await supabase
    .from("room_players")
    .select("id, player_name")
    .eq("room_id", onlineRoomId)
    .order("joined_at", { ascending: true });
  setPanelPlayers(data || []);
  setShowPlayerPanel(true);
};

const removeFromGame = async (player: { id: string; player_name: string }) => {
  if (!window.confirm(`Remove ${player.player_name} from the game?`)) return;
  setPanelError("");
  try {
    await removePlayer(onlineRoomId, hostToken, player.id);
    setPanelPlayers((prev) => prev.filter((p) => p.id !== player.id));
  } catch (err: any) {
    setPanelError(err.message || "Could not remove that player.");
  }
};

const hostTools = showHostTools ? (
  <div
    style={{
      position: "fixed",
      bottom: "12px",
      right: "12px",
      zIndex: 1000,
      display: "flex",
      flexDirection: "column",
      alignItems: "flex-end",
      gap: "8px",
    }}
  >
    {showPlayerPanel && (
      <div
        style={{
          background: "rgba(0,0,0,0.85)",
          color: "#fff2cc",
          fontFamily: "Nunito, sans-serif",
          padding: "12px",
          borderRadius: "10px",
          minWidth: "210px",
        }}
      >
        <div style={{ fontWeight: "bold", marginBottom: "8px" }}>Players</div>
        {panelPlayers.map((p) => (
          <div
            key={p.id}
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "12px",
              marginBottom: "6px",
            }}
          >
            <span>
              {p.player_name}
              {p.id === onlinePlayerId ? " (you)" : ""}
            </span>
            {p.id !== onlinePlayerId && (
              <button
                onClick={() => removeFromGame(p)}
                title="Remove player"
                style={{
                  padding: "2px 8px",
                  borderRadius: "6px",
                  background: "#ff4444",
                  color: "white",
                  fontWeight: "bold",
                  cursor: "pointer",
                  border: "none",
                }}
              >
                ✕
              </button>
            )}
          </div>
        ))}
        {panelError && (
          <div style={{ color: "#ff8888", marginTop: "8px", fontSize: "0.9rem" }}>
            {panelError}
          </div>
        )}
      </div>
    )}
    <div style={{ display: "flex", gap: "8px" }}>
      <button
        onClick={showPlayerPanel ? () => setShowPlayerPanel(false) : openPlayerPanel}
        style={hostButtonStyle}
      >
        {showPlayerPanel ? "Hide Players" : "Host: Players"}
      </button>
      <button onClick={skipJudge} style={hostButtonStyle}>
        Host: Skip Judge
      </button>
    </div>
  </div>
) : null;

const renderScreen = () => {
  if (restoring) return null;
  if (mode === "trueHome") {
    return (
      <TrueHome
        onSelectPassAndPlay={() => setMode("local")}
        onSelectOnline={() => setMode("onlineLanding")}
        onSelectDaily={() => setMode("daily")}
        startInModeChoice={openModeChoice}
      />
    );
  }

  if (mode === "daily") {
    return (
      <DailyChallenge
        onBack={() => setMode("trueHome")}
        onPlayMore={() => {
          setOpenModeChoice(true);
          setMode("trueHome");
        }}
      />
    );
  }

  // Online mode rendering
  if (mode === "onlineLanding") {
    return (
      <>
        {notice && (
          <div
            style={{
              position: "fixed",
              top: 0,
              left: 0,
              right: 0,
              zIndex: 1000,
              padding: "14px 20px",
              background: "#ff4444",
              color: "#ffffff",
              fontFamily: "Nunito, sans-serif",
              fontWeight: "bold",
              textAlign: "center",
            }}
          >
            {notice}
            <button
              onClick={() => setNotice("")}
              style={{
                marginLeft: "16px",
                padding: "4px 12px",
                borderRadius: "6px",
                border: "none",
                fontWeight: "bold",
                cursor: "pointer",
              }}
            >
              OK
            </button>
          </div>
        )}
        <OnlineLanding
          onSelectCreate={() => {
            setNotice("");
            setMode("onlineCreate");
          }}
          onSelectJoin={() => {
            setNotice("");
            setMode("onlineJoin");
          }}
          onBackToHome={() => {
            setNotice("");
            setMode("trueHome");
          }}
        />
      </>
    );
  }

  if (mode === "onlineCreate") {
    return (
      <CreateRoom
        words={words}
        onRoomCreated={(roomId, roomCode, playerId, playerName, role, token, pToken) => {
          saveSession({ roomId, roomCode, playerId, isHost: true, role, hostToken: token, playerToken: pToken });
          setPlayerToken(pToken);
          setOnlineRoomId(roomId);
          setOnlineRoomCode(roomCode);
          setOnlinePlayerId(playerId);
          setOnlineIsHost(true);
          setOnlineRole(role);
          setHostToken(token);
          setMode("onlineLobby");
        }}
        onBack={() => setMode("onlineLanding")}
      />
    );
  }

  if (mode === "onlineJoin") {
    return (
      <JoinRoom
        initialCode={initialCode}
        onRoomJoined={(roomId, roomCode, playerId, playerName, role, pToken) => {
          saveSession({ roomId, roomCode, playerId, isHost: false, role, playerToken: pToken });
          setPlayerToken(pToken);
          setHostToken("");
          setOnlineRoomId(roomId);
          setOnlineRoomCode(roomCode);
          setOnlinePlayerId(playerId);
          setOnlineIsHost(false);
          setOnlineRole(role);
          setMode("onlineLobby");
        }}
        onBack={() => setMode("onlineLanding")}
      />
    );
  }

  if (mode === "onlineLobby") {
    return (
      <WaitingLobby
        roomId={onlineRoomId}
        roomCode={onlineRoomCode}
        playerId={onlinePlayerId}
        isHost={onlineIsHost}
        role={onlineRole}
        spectatorCount={spectatorCount}
        hostToken={hostToken}
        onStartMatch={async () => {
          try {
            await startMatch(onlineRoomId, hostToken);
          } catch (err: any) {
            console.error("Failed to start match:", err.message);
          }
        }}
        onBack={async () => {
          const wasHost = onlineIsHost;
          try {
            if (wasHost) {
              await closeRoom(onlineRoomId, hostToken);
            } else if (onlineRole === "player") {
              await leaveRoom(onlinePlayerId, playerToken);
            }
          } catch (err: any) {
            console.error("Failed to leave room:", err.message);
          }
          clearSession();
          setRoomStatus("waiting");
          setOnlineRoomId("");
          setOnlineRoomCode("");
          setOnlinePlayerId("");
          setOnlineIsHost(false);
          setOnlineRole("player");
          setHostToken("");
          setCurrentRound(null);
          setMode(wasHost ? "onlineCreate" : "onlineLanding");
        }}
        onRemoved={() => {
          clearSession();
          setRoomStatus("waiting");
          setOnlineRoomId("");
          setOnlineRoomCode("");
          setOnlinePlayerId("");
          setOnlineRole("player");
          setCurrentRound(null);
          setMode("onlineLanding");
          setNotice("The host removed you from the room.");
        }}
      />
    );
  }
  if (mode === "onlineRound" && roomStatus === "match_complete") {
    if (matchNumber >= 3 || showResultsPage) {
      return (
        <MatchComplete
          onBack={() => {
            clearSession();
            setOnlineRole("player");
            setHostToken("");
            setShowResultsPage(false);
            setOnlineRoomId("");
            setOnlineRoomCode("");
            setOnlinePlayerId("");
            setOnlineIsHost(false);
            setMatchNumber(1);
            setNotice("");
            setMode("trueHome");
          }}
          roomId={onlineRoomId}
          onPlayAgain={() => {
            clearSession();
            setOnlineRole("player");
            setHostToken("");
            setMode("onlineLanding");
            setShowResultsPage(false);
            setOnlineRoomId("");
            setOnlineRoomCode("");
            setOnlinePlayerId("");
            setMatchNumber(1);
          }}
          onBuyNow={() => {
            window.location.href = "https://shop.acrosticism.com";
          }}
        />
      );
    }

    return (
      <PostMatchChoice
        isHost={onlineIsHost}
        roomId={onlineRoomId}
        onNewMatch={async () => {
          try {
            await startNewMatch(onlineRoomId, hostToken);
            setShowResultsPage(false);
          } catch (err: any) {
            console.error("Failed to start new match:", err.message);
          }
        }}
        onShowResults={async () => {
          try {
            await showResults(onlineRoomId, hostToken);
          } catch (err: any) {
            console.error("Failed to show results:", err.message);
          }
          setShowResultsPage(true);
        }}
      />
    );
  }
  if (mode === "onlineRound" && currentRound && onlineRole !== "player") {
    if (currentRound.phase === "theme_select") {
      return (
        <ThemeSelect
          isJudge={false}
          themes={themes}
          onThemeChosen={() => { }}
        />
      );
    }

    if (currentRound.phase === "writing") {
      return (
        <SpectatorWriting
          roundId={currentRound.id}
          roomId={onlineRoomId}
          theme={currentRound.theme || ""}
        />
      );
    }

    if (currentRound.phase === "judging") {
      return (
        <SpectatorJudging
          roundId={currentRound.id}
          anonymousSubmissions={anonymousSubmissions}
          theme={currentRound.theme || ""}
        />
      );
    }

    if (currentRound.phase === "reveal") {
      return (
        <RevealScreen
          roomId={onlineRoomId}
          roundId={currentRound.id}
          isJudge={false}
          isLastTurn={isLastTurn}
          onNextRound={() => { }}
        />
      );
    }

    return (
      <div
        style={{
          padding: "20px",
          textAlign: "center",
          fontFamily: "Nunito, sans-serif",
          color: cream,
          textShadow: outlineSmall,
          minHeight: "100vh",
        }}
      >
        <Header />
        <h2 style={subtextStyle}>Acrosticizing in progress... You will see the winner(s) shortly.</h2>
      </div>
    );
  }
  if (mode === "onlineRound" && currentRound) {
    const isJudge = currentRound.judge_player_id === onlinePlayerId;

    if (currentRound.phase === "theme_select") {
      return (
        <ThemeSelect
          isJudge={isJudge}
          themes={themes}
          wordFilter={wordFilter}
          onThemeChosen={async (theme) => {
            try {
              await chooseTheme(currentRound.id, onlinePlayerId, playerToken, theme);
            } catch (err: any) {
              console.error("Failed to choose theme:", err.message);
            }
          }}
        />
      );
    }

    if (currentRound.phase === "writing") {
      return (
        <WritingPhaseOnline
          roundId={currentRound.id}
          playerId={onlinePlayerId}
          isJudge={isJudge}
          theme={currentRound.theme || ""}
          words={words}
          wordFilter={wordFilter}
          playerToken={playerToken}
          onSubmitted={() => { }}
          onForceAdvance={async () => {
            try {
              await forceAdvanceToJudging(currentRound.id, onlinePlayerId, playerToken);
            } catch (err: any) {
              console.error("Failed to force advance:", err.message);
            }
          }}
        />
      );
    }

    if (currentRound.phase === "judging") {
      return (
        <JudgingScreen
          roundId={currentRound.id}
          isJudge={isJudge}
          anonymousSubmissions={anonymousSubmissions}
          theme={currentRound.theme || ""}
          onWinnerChosen={async (submissionId) => {
            try {
              await chooseWinners(currentRound.id, onlinePlayerId, playerToken, [submissionId]);
            } catch (err: any) {
              console.error("Failed to choose winner:", err.message);
            }
          }}
          onTieChosen={async (submissionIds) => {
            try {
              await chooseWinners(currentRound.id, onlinePlayerId, playerToken, submissionIds);
            } catch (err: any) {
              console.error("Failed to choose tie winners:", err.message);
            }
          }}
          onLie={async () => {
            try {
              await declareLie(currentRound.id, onlinePlayerId, playerToken);
            } catch (err: any) {
              console.error("Failed to declare lie:", err.message);
            }
          }}
        />
      );
    }

    if (currentRound.phase === "reveal") {
      return (
        <RevealScreen
          roomId={onlineRoomId}
          roundId={currentRound.id}
          isJudge={isJudge}
          isLastTurn={isLastTurn}
          onNextRound={async () => {
            try {
              await advanceToNextRound(onlineRoomId, currentRound.id, onlinePlayerId, playerToken, hostToken);
            } catch (err: any) {
              console.error("Failed to advance to next round:", err.message);
            }
          }}
        />
      );
    }

    return (
      <div style={{ color: "#fff2cc", padding: "20px", textAlign: "center" }}>
        Turn phase "{currentRound.phase}" not yet built.
      </div>
    );
  }

  // Phase rendering
  if (phase === "setup") {
    return (
      <div style={{ padding: "20px", maxWidth: "600px", margin: "0 auto", textAlign: "center", fontFamily: "Nunito, sans-serif", color: cream, textShadow: outlineSmall }}>
        <Header />
        <h1 style={headingStyle}>
          Play Acrosticism With Friends!
        </h1>

        <h2 style={subtextStyle}>Players</h2>
        {players.map((player, idx) => (
          <div key={idx} style={{ marginBottom: "8px", display: "flex", gap: "8px" }}>
            <input
              type="text"
              value={player}
              onChange={(e) => updatePlayerName(idx, e.target.value)}
              placeholder={`Player ${idx + 1} name`}
              style={{
                flex: 1,
                padding: "8px",
                borderRadius: "6px",
                border: "1px solid #ccc",
              }}
            />
            <button
              onClick={() => setPlayers(players.filter((_, i) => i !== idx))}
              style={{
                padding: "8px 12px",
                borderRadius: "6px",
                background: "#ff4444",
                color: "white",
                fontWeight: "bold",
                cursor: "pointer",
                border: "none",
              }}
            >
              ✕
            </button>
          </div>
        ))}
        <button
          onClick={addPlayer}
          disabled={players.length >= 6}
          style={{
            ...buttonStyle,
            background: pink,
            width: "80%",
            marginTop: "10px",
            marginLeft: "auto",
            marginRight: "auto",
            marginBottom: 0,
            cursor: players.length >= 6 ? "not-allowed" : "pointer",
            opacity: players.length >= 6 ? 0.5 : 1,
          }}
        >
          Add Player
        </button>

        <div style={{ marginTop: "20px", textAlign: "center" }}>
          <h2 style={subtextStyle}>Theme</h2>
          <div
            style={{
              position: "relative",
              display: "flex",
              background: white,
              boxShadow: "0 4px 0 rgba(25, 32, 69, 0.3)",
              borderRadius: "999px",
              padding: "4px",
              marginBottom: "12px",
            }}
          >
            <div
              style={{
                position: "absolute",
                top: "4px",
                bottom: "4px",
                left: "4px",
                width: "calc(50% - 4px)",
                borderRadius: "999px",
                background: pink,
                transform: themeMode === "random" ? "translateX(0)" : "translateX(100%)",
                transition: "transform 0.2s ease",
              }}
            />
            {(["random", "custom"] as const).map((value) => (
              <button
                key={value}
                onClick={() => setThemeMode(value)}
                style={{
                  position: "relative",
                  flex: 1,
                  padding: "12px",
                  background: "transparent",
                  border: "none",
                  fontWeight: "bold",
                  fontSize: "1.05rem",
                  cursor: "pointer",
                  color: "#000000",
                  textShadow: "none",
                }}
              >
                {value === "random" ? "Random Theme" : "Custom Theme"}
              </button>
            ))}
          </div>

          {themeMode === "custom" && (
            <div style={{ marginTop: "10px", textAlign: "center" }}>
              <input
                type="text"
                value={customTheme}
                onChange={(e) => setCustomTheme(e.target.value)}
                placeholder="Enter custom theme..."
                style={{
                  width: "100%",
                  padding: "8px",
                  borderRadius: "6px",
                  border: "1px solid #ccc",
                }}
              />
            </div>
          )}
        </div>

        <button
          onClick={beginStartSetup}
          disabled={!canContinueFromSetup}
          style={{
            ...buttonStyle,
            background: rainbow,
            width: "60%",
            marginTop: "20px",
            marginLeft: "auto",
            marginRight: "auto",
            cursor: canContinueFromSetup ? "pointer" : "not-allowed",
            opacity: canContinueFromSetup ? 1 : 0.5,
          }}
        >
          Start Game
        </button>
        <button
          onClick={() => setMode("trueHome")}
          style={{
            ...backButtonStyle,
          }}
        >
          Go Back
        </button>
      </div>
    );
  }

  if (phase === "start") {
    return (
      <div style={{ padding: "20px", maxWidth: "560px", margin: "0 auto", textAlign: "center", fontFamily: "Nunito, sans-serif", color: cream, textShadow: outlineSmall, background: "transparent", minHeight: "100vh" }}>
        <Header />
        <h2 style={headingStyle}>Get Ready!</h2>
        <p style={{ ...subtextStyle, marginBottom: "20px" }}>
          The theme is hidden until you begin acrosticizing.
        </p>
        <button
          onClick={startWritingPhase}
          style={{
            ...buttonStyle,
            background: pink,
          }}
        >
          Reveal Theme & Start Acrosticizing
        </button>
      </div>
    );
  }

  if (phase === "writing") {
    return renderWritingPhase();
  }

  if (phase === "reveal") {
    return renderRevealPhase();
  }

  return null;
};

return (
  <>
    {hostTools}
    {renderScreen()}
  </>
);
}
