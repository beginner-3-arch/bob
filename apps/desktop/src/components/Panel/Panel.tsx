import { useState, useCallback, useEffect } from "react";
import styles from "./Panel.module.css";
// Spec 18: SVG icon assets via Vite ?url import
import avatarUrl from "../../assets/avatar.svg?url";
import iconCalendar from "../../assets/icon-calendar.svg?url";
import iconTasks from "../../assets/icon-tasks.svg?url";
import iconBuddy from "../../assets/icon-buddy.svg?url";
import iconScreen from "../../assets/icon-screen.svg?url";
import iconSettings from "../../assets/icon-settings.svg?url";
import type { PanelScreen } from "../../lib/shellState";
import type { DemoState } from "../../lib/useDemoMode";
import { toLocalISO, type Task, type TodayTasksResult } from "../../lib/useTodayTasks";
import type { FocusTimerController } from "../../lib/useFocusTimer";
import HomeScreen from "../Home/HomeScreen";
import AskScreen from "../Ask/AskScreen";
import FocusScreen from "../Focus/FocusScreen";
import AnswerScreen from "../Answer/AnswerScreen";
import CheckinScreen from "../Checkin/CheckinScreen";
import DoneScreen from "../Done/DoneScreen";
import BuddyScreen from "../Buddy/BuddyScreen";
import HuddleScreen from "../Huddle/HuddleScreen";
import { saveDayRecord } from "../../lib/dayRecord";
import { detectQuestionLang } from "../../lib/useHintEngine";
import SettingsScreen from "../Settings/SettingsScreen";
import ProfileEditScreen, { type ProfileEditValues } from "../Settings/ProfileEditScreen";
import DeleteDataScreen from "../Settings/DeleteDataScreen";
import { useSettings } from "../../lib/useSettings";
import type { Profile } from "../../lib/useProfile";
import TaskFormScreen from "../TaskForm/TaskFormScreen";
import CalendarConnectScreen from "../CalendarConnect/CalendarConnectScreen";
import SpotifyConnectScreen from "../Spotify/SpotifyConnectScreen";
import SpotifyScreen from "../Spotify/SpotifyScreen";
import SpotifyLyricsScreen from "../Spotify/SpotifyLyricsScreen";
import { SPOTIFY_TRACKS } from "../../lib/spotify";
// Spec 16 — Resilience screens
import OfflineScreen from "../Offline/OfflineScreen";
import AnswerFailedScreen from "../AnswerFailed/AnswerFailedScreen";
import NudgeScreen from "../Nudge/NudgeScreen";
// Spec 17 — Permission screen
import PermissionScreen from "../Permission/PermissionScreen";
import { getEffectiveScreenAccess, setSessionScreenOnce } from "../../lib/useSettings";

const SERVER_BASE = import.meta.env.VITE_SERVER_URL ?? "http://localhost:3001";

// Placeholder screen components — filled in by later specs
function ScreenPlaceholder({ name }: { name: string }) {
  return (
    <div style={{
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      height: "100%",
      color: "var(--text-muted)",
      fontFamily: "var(--font-sans)",
      fontSize: 14,
    }}>
      {name} (coming in next spec)
    </div>
  );
}

type HomeTab = "today" | "calendar" | "tasks";

interface PanelProps {
  screen: PanelScreen;
  onClose: () => void;
  onNavigate: (screen: PanelScreen) => void;
  /** Notify App of the active Home tab so the notch compact context can update */
  onHomeTabChange?: (tab: HomeTab) => void;
  demo: DemoState;
  todayTasks: TodayTasksResult;
  defaultFocusDuration: 25 | 50 | 75;
  focusTimer: FocusTimerController;
  /** anon_id from profile — passed to BuddyScreen for server requests */
  anonId: string;
  /** first hobby tag from profile — used in match request */
  hobbyTag: string;
  /** Spec 10 adaptive persona — forwarded to AnswerScreen / llm_hint */
  personaTags?: string[];
  personaPlans?: string[];
  /** Spec 12: profile object for profile editing */
  profile: Profile;
  /** Spec 12: callback to update profile fields */
  onUpdateProfile: (patch: Partial<Profile>) => void;
  /** Spec 12: callback when delete confirmed — clears all data and returns to onboarding */
  onDeleteAll: () => void;
  /** Spec 14: Spotify lifted state */
  spotifyPlaying: boolean;
  spotifyTrackIndex: number;
  onSpotifyPlayingChange: (playing: boolean) => void;
  onSpotifyTrackIndexChange: (index: number) => void;
  /** Spec 16: called by OfflineScreen "Try again" — parent checks navigator.onLine */
  onTryAgain?: () => void;
  /**
   * Spec 16: called by NudgeScreen "Later" — parent shows toast "1 nudge".
   * Also used by App to open the Nudge screen with the right task context.
   */
  onNudgeLater?: () => void;
  /** Spec 16: pre-fill nudge screen task label (set by App before navigating) */
  nudgeTaskLabel?: string;
  nudgeTimeLeft?: string;
  /** Spec 16: notify App of active nudge context so notch stays in sync */
  onNudgeContextChange?: (taskLabel: string, timeLeft: string) => void;
}

// Spec 18: top-bar icon order: Settings → Calendar · Tasks · Buddy · Screen → Close
// Buddy is excluded from global nav (spec 07) — the icon acts as a visual element only
const APP_ICONS: Array<{
  id: PanelScreen | "settings" | "close";
  label: string;
  icon: string; // SVG URL
  nav?: PanelScreen | "settings" | "close";
}> = [
  { id: "settings", label: "Settings", icon: iconSettings, nav: "settings" },
  { id: "home",     label: "Calendar", icon: iconCalendar },
  { id: "home",     label: "Tasks",    icon: iconTasks    },
  { id: "buddy",    label: "Buddy",    icon: iconBuddy    }, // visible-only, no global nav
  { id: "ask",      label: "Screen",   icon: iconScreen   },
  { id: "close",    label: "Close",    icon: ""            }, // drawn inline
];

export default function Panel({
  screen,
  onClose,
  onNavigate,
  onHomeTabChange,
  demo,
  todayTasks,
  defaultFocusDuration,
  focusTimer,
  anonId,
  hobbyTag,
  personaTags = [],
  personaPlans = [],
  profile,
  onUpdateProfile,
  onDeleteAll,
  spotifyPlaying,
  spotifyTrackIndex,
  onSpotifyPlayingChange,
  onSpotifyTrackIndexChange,
  onTryAgain,
  onNudgeLater,
  nudgeTaskLabel: nudgeTaskLabelProp,
  nudgeTimeLeft: nudgeTimeLeftProp,
  onNudgeContextChange,
}: PanelProps) {
  const { settings, saveSetting } = useSettings();
  /** Pre-filled ask query carried from HomeScreen → AskScreen */
  const [pendingQuestion, setPendingQuestion] = useState<string | undefined>(undefined);
  /** Bottom bar quick-ask text on Home screen */
  const [bottomAskValue, setBottomAskValue] = useState<string>("");
  /** Spec 05: last submitted question (for Answer screen) */
  const [activeQuestion, setActiveQuestion] = useState<string>("");
  /** Spec 17: pending task that needs permission before opening Answer */
  const [permissionPendingTask, setPermissionPendingTask] = useState<Task | null>(null);
  /** Spec 17: permission toast */
  const [permissionToast, setPermissionToast] = useState<string | null>(null);
  /** Spec 16: saved question when answer-failed screen is shown */
  const [failedQuestion, setFailedQuestion] = useState<string>("");
  /** Spec 16: bypass simulated ?hintfail=1 after clicking Try again */
  const [retryBypassHintFail, setRetryBypassHintFail] = useState<boolean>(false);
  /** Spec 16: nudge context (task label + time left + task) — sync from props when provided */
  const [nudgeTaskLabel, setNudgeTaskLabel] = useState<string>(nudgeTaskLabelProp ?? "");
  const [nudgeTimeLeft, setNudgeTimeLeft] = useState<string>(nudgeTimeLeftProp ?? "2 hours");
  const [nudgeTask, setNudgeTask] = useState<Task | null>(null);

  useEffect(() => {
    if (nudgeTaskLabelProp !== undefined) setNudgeTaskLabel(nudgeTaskLabelProp);
  }, [nudgeTaskLabelProp]);
  useEffect(() => {
    if (nudgeTimeLeftProp !== undefined) setNudgeTimeLeft(nudgeTimeLeftProp);
  }, [nudgeTimeLeftProp]);
  /** Spec 04: tab to open on Home after an Ask suggestion lands */
  const [pendingTab, setPendingTab] = useState<HomeTab | undefined>(undefined);
  /** Spec 08: room id created/opened from BuddyScreen → HuddleScreen */
  const [sessionRoomId, setSessionRoomId] = useState<string | null>(null);
  /** Spec 15: when HuddleScreen "Wrap up" fires, signal BuddyScreen to show outcome */
  const [buddyOutcomePending, setBuddyOutcomePending] = useState(false);
  /** Spec 15: preserve matchId & revealed peerName across buddy → session → buddy */
  const [buddyMatchContext, setBuddyMatchContext] = useState<{
    matchId: string | null;
    peerName: string | null;
  }>({ matchId: null, peerName: null });
  /** Spec 07/08: track unanswered async questions across screen transitions */
  const [pendingQuestionIds, setPendingQuestionIds] = useState<string[]>([]);
  const [asyncToast, setAsyncToast] = useState<string | null>(null);
  const [profileToast, setProfileToast] = useState<string | null>(null);
  /** Spec 13: toast after task add/save */
  const [taskToast, setTaskToast] = useState<string | null>(null);
  /** Spec 13: toast after calendar connect/disconnect */
  const [calendarToast, setCalendarToast] = useState<string | null>(null);
  /** Spec 14: Spotify toast */
  const [spotifyToast, setSpotifyToast] = useState<string | null>(null);

  useEffect(() => {
    if (!permissionToast) return;
    const t = setTimeout(() => setPermissionToast(null), 2200);
    return () => clearTimeout(t);
  }, [permissionToast]);

  useEffect(() => {
    if (!profileToast) return;
    const t = setTimeout(() => setProfileToast(null), 2200);
    return () => clearTimeout(t);
  }, [profileToast]);

  useEffect(() => {
    if (!taskToast) return;
    const t = setTimeout(() => setTaskToast(null), 2200);
    return () => clearTimeout(t);
  }, [taskToast]);

  useEffect(() => {
    if (!calendarToast) return;
    const t = setTimeout(() => setCalendarToast(null), 2200);
    return () => clearTimeout(t);
  }, [calendarToast]);

  useEffect(() => {
    if (!spotifyToast) return;
    const t = setTimeout(() => setSpotifyToast(null), 2200);
    return () => clearTimeout(t);
  }, [spotifyToast]);

  useEffect(() => {
    if (typeof window === "undefined" || !("__TAURI_INTERNALS__" in window)) return;
    let unlisten: (() => void) | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    void import("@tauri-apps/api/event").then(({ listen }) =>
      listen<void>("lumi-memory-cleared", () => {
        setAsyncToast("Lumi memory cleared");
        if (timer) clearTimeout(timer);
        timer = setTimeout(() => setAsyncToast(null), 3000);
      })
    ).then((fn) => { unlisten = fn; }).catch(() => {});
    return () => {
      unlisten?.();
      if (timer) clearTimeout(timer);
    };
  }, []);

  const handleAsyncQuestionSent = useCallback((questionId: string) => {
    setPendingQuestionIds((prev) => (prev.includes(questionId) ? prev : [...prev, questionId]));
  }, []);

  useEffect(() => {
    if (pendingQuestionIds.length === 0) return;
    let cancelled = false;

    const checkAnswers = async () => {
      try {
        const res = await fetch(`${SERVER_BASE}/v1/questions?profile_id=${encodeURIComponent(anonId)}`);
        if (!res.ok || cancelled) return;
        const list = (await res.json()) as Array<{
          id: string;
          answer_text: string | null;
          answered_by?: string | null;
        }>;
        const answered = list.filter(
          (q) => pendingQuestionIds.includes(q.id) && q.answer_text
        );
        if (answered.length > 0 && !cancelled) {
          const latest = answered[answered.length - 1];
          const by = latest.answered_by ? `${latest.answered_by} · ` : "";
          setAsyncToast(`${by}Answered by 07:12: ${latest.answer_text}`);
          const answeredIds = new Set(answered.map((q) => q.id));
          setPendingQuestionIds((prev) => prev.filter((id) => !answeredIds.has(id)));
        }
      } catch {
        // transient poll error
      }
    };

    const interval = setInterval(() => { void checkAnswers(); }, 1500);
    void checkAnswers();
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [pendingQuestionIds, anonId]);

  const activeTask = todayTasks.activeTask;
  const dateISO = toLocalISO(demo.frozenDate ?? new Date());

  const navigateTo = useCallback((nextScreen: PanelScreen) => {
    if (nextScreen !== "home") {
      setPendingTab(undefined);
    }
    onNavigate(nextScreen);
  }, [onNavigate]);

  function handleAsk(question?: string) {
    setPendingQuestion(question);
    navigateTo("ask");
  }

  const handleOpenTask = useCallback((task: Task) => {
    // Spec 17: if CS204 task (screen context) is opened when permission is "none", show permission screen first
    const effectiveAccess = getEffectiveScreenAccess(settings);
    if (task.course === "CS204" && effectiveAccess === "none") {
      setPermissionPendingTask(task);
      navigateTo("permission");
      return;
    }
    todayTasks.openTaskContext(task);
    setRetryBypassHintFail(false);
    setActiveQuestion(`Tell me about ${task.course} · ${task.title}`);
    navigateTo("answer");
  }, [todayTasks, settings, navigateTo]);

  function handleAskSubmit(question: string) {
    setRetryBypassHintFail(false);
    setActiveQuestion(question);
    navigateTo("answer");
  }

  function handleSwitchTab(tab: HomeTab) {
    setPendingTab(tab);
    onHomeTabChange?.(tab);
    onNavigate("home");
  }

  // ---- Check-in handlers ---------------------------------------------------

  const handleCheckinDone = useCallback(() => {
    if (activeTask) {
      todayTasks.markDone(activeTask.id);
    }
    navigateTo("done");
  }, [activeTask, todayTasks, navigateTo]);

  const handleCheckinStuck = useCallback(() => {
    // S8.b2 → back to Answer for next hint
    navigateTo("answer");
  }, [navigateTo]);

  const handleCheckinBreak = useCallback(() => {
    // S8.b3 → close panel (back to home/idle)
    navigateTo("home");
    onClose();
  }, [navigateTo, onClose]);

  const handleCheckinIgnored = useCallback(() => {
    // After 60 s of no interaction — silently close panel
    navigateTo("home");
    onClose();
  }, [navigateTo, onClose]);

  // ---- Done screen handlers ------------------------------------------------

  const handleNoteChange = useCallback((taskId: string, note: string) => {
    saveDayRecord(taskId, note, dateISO);
  }, [dateISO]);

  // ---- Task form handlers (spec 13) ------------------------------------
  const handleAddTask = useCallback(() => {
    todayTasks.setEditingTask(null);
    navigateTo("task-new");
  }, [todayTasks, navigateTo]);

  const handleEditTask = useCallback((task: Task) => {
    todayTasks.setEditingTask(task);
    navigateTo("task-edit");
  }, [todayTasks, navigateTo]);

  const handleSaveTask = useCallback((task: Task) => {
    const isEdit = !!todayTasks.editingTask;
    todayTasks.saveTask(task);
    todayTasks.setEditingTask(null);
    setTaskToast(isEdit ? "Task saved" : "Task added");
    setPendingTab("tasks");
    navigateTo("home");
  }, [todayTasks, navigateTo]);

  // ---- Calendar connect handlers (spec 13) -----------------------------
  const handleCalendarConnect = useCallback(() => {
    // CalendarConnectScreen calls this after mock-connecting a provider
    saveSetting("calendar_connected", true);
    setCalendarToast("Calendar connected");
    navigateTo("calendar-connected");
  }, [saveSetting, navigateTo]);

  const handleCalendarDisconnect = useCallback(() => {
    saveSetting("calendar_connected", false);
    setCalendarToast("Calendar disconnected");
    navigateTo("calendar-connect");
  }, [saveSetting, navigateTo]);

  const handleCalendarTabDisconnect = useCallback(() => {
    saveSetting("calendar_connected", false);
    setCalendarToast("Calendar disconnected");
  }, [saveSetting]);

  // ---- Spotify handlers (spec 14) --------------------------------------
  const handleSpotifyConnect = useCallback(() => {
    saveSetting("spotify_connected", true);
    setSpotifyToast("Spotify connected");
    navigateTo("spotify");
  }, [saveSetting, navigateTo]);

  const handleSpotifyDisconnect = useCallback(() => {
    saveSetting("spotify_connected", false);
    setSpotifyToast("Spotify disconnected");
    navigateTo("spotify-connect");
  }, [saveSetting, navigateTo]);

  const handleSpotifyTogglePlay = useCallback(() => {
    onSpotifyPlayingChange(!spotifyPlaying);
  }, [onSpotifyPlayingChange, spotifyPlaying]);

  const handleSpotifyNext = useCallback(() => {
    onSpotifyTrackIndexChange((spotifyTrackIndex + 1) % SPOTIFY_TRACKS.length);
  }, [onSpotifyTrackIndexChange, spotifyTrackIndex]);

  const handleSpotifyPrev = useCallback(() => {
    onSpotifyTrackIndexChange((spotifyTrackIndex - 1 + SPOTIFY_TRACKS.length) % SPOTIFY_TRACKS.length);
  }, [onSpotifyTrackIndexChange, spotifyTrackIndex]);

  function renderScreen() {
    switch (screen) {
      case "home":
        return (
          <HomeScreen
            onNavigate={onNavigate}
            onAsk={handleAsk}
            onOpenTask={handleOpenTask}
            initialTab={pendingTab}
            onTabChange={onHomeTabChange}
            todayTasks={todayTasks}
            frozenDate={demo.frozenDate}
            onAddTask={handleAddTask}
            onEditTask={handleEditTask}
            calendarConnected={settings.calendar_connected}
            onConnectCalendar={() => navigateTo("calendar-connect")}
            onDisconnectCalendar={handleCalendarTabDisconnect}
            onNudge={(taskLabel, timeLeft, task) => {
              setNudgeTaskLabel(taskLabel);
              setNudgeTimeLeft(timeLeft);
              setNudgeTask(task ?? null);
              onNudgeContextChange?.(taskLabel, timeLeft);
              navigateTo("nudge");
            }}
          />
        );
      case "ask":
        return (
          <AskScreen
            initialQuestion={pendingQuestion}
            onSubmit={handleAskSubmit}
            onSwitchTab={handleSwitchTab}
            onNavigate={onNavigate}
            activeTask={activeTask}
          />
        );
      case "answer": {
        const lang = detectQuestionLang(activeQuestion);
        const effectiveAccess = getEffectiveScreenAccess(settings);
        return (
          <AnswerScreen
            question={activeQuestion}
            task={activeTask}
            scripted={demo.scripted || demo.active}
            persona={{ tags: personaTags, plans: personaPlans, lang }}
            dayOpenCount={todayTasks.tasks.length}
            dayDueTonight={todayTasks.dueTonightCount}
            screenAccess={effectiveAccess}
            onStartFocus={() => {
              focusTimer.start(defaultFocusDuration);
              navigateTo("focus");
            }}
            onFindBuddy={() => navigateTo("buddy")}
            onSwitchTab={handleSwitchTab}
            onProviderError={(savedQ) => {
              setFailedQuestion(savedQ);
              navigateTo("answer-failed");
            }}
            bypassHintFail={retryBypassHintFail}
          />
        );
      }
      case "focus":
        return (
          <FocusScreen
            remainingMs={focusTimer.remainingMs}
            paused={focusTimer.paused}
            showStillThere={focusTimer.showStillThere}
            taskLabel={activeTask ? `${activeTask.course} · ${activeTask.title} · deep work` : undefined}
            onTogglePause={focusTimer.togglePause}
            onRestart={focusTimer.restart}
            onEndGently={() => {
              focusTimer.stop();
              navigateTo("checkin");
            }}
            onGiveUp={() => {
              focusTimer.stop();
              navigateTo("home");
            }}
            onDeferToTomorrow={activeTask ? () => {
              focusTimer.stop();
              todayTasks.deferToTomorrow(activeTask.id);
              navigateTo("home");
            } : undefined}
          />
        );
      case "checkin":
        return (
          <CheckinScreen
            taskLabel={activeTask ? `${activeTask.course} · ${activeTask.title}` : undefined}
            taskId={activeTask?.id}
            dateISO={dateISO}
            onDone={handleCheckinDone}
            onStuck={handleCheckinStuck}
            onBreak={handleCheckinBreak}
            onIgnored={handleCheckinIgnored}
          />
        );
      case "done":
        return (
          <DoneScreen
            tasks={todayTasks.allTasks.filter(
              (t) => t.planned_day === dateISO && t.state !== "deferred"
            )}
            doneCount={todayTasks.doneCount}
            totalCount={todayTasks.totalCount}
            dateISO={dateISO}
            onBackToLumi={onClose}
            onToggleDone={todayTasks.toggleDone}
            onNoteChange={handleNoteChange}
          />
        );
      case "buddy":
        return (
          <BuddyScreen
            task={activeTask}
            anonId={anonId}
            hobbyTag={hobbyTag}
            demo={demo.active}
            initialMatchId={buddyMatchContext.matchId}
            initialPeerName={buddyMatchContext.peerName}
            onMatchChange={setBuddyMatchContext}
            onClose={() => {
              setBuddyOutcomePending(false);
              navigateTo("answer");
            }}
            onOutcomeDone={() => {
              setBuddyOutcomePending(false);
              setBuddyMatchContext({ matchId: null, peerName: null });
              navigateTo("done");
            }}
            onBackToToday={() => {
              setBuddyOutcomePending(false);
              navigateTo("home");
            }}
            onClearOutcomePending={() => setBuddyOutcomePending(false)}
            onOpenSession={(roomId) => {
              setSessionRoomId(roomId ?? null);
              setBuddyOutcomePending(false);
              navigateTo("session");
            }}
            onAsyncQuestionSent={handleAsyncQuestionSent}
            triggerOutcome={buddyOutcomePending}
            onAddTask={handleAddTask}
          />
        );
      case "session":
        return (
          <HuddleScreen
            roomId={sessionRoomId}
            myName="Rina"
            onWrapUp={() => {
              // Spec 15: Wrap up → outcome stage on BuddyScreen, not directly to done; task marked done
              if (activeTask) {
                todayTasks.markDone(activeTask.id);
              }
              setSessionRoomId(null);
              setBuddyOutcomePending(true);
              navigateTo("buddy");
            }}
            onClose={() => {
              setSessionRoomId(null);
              navigateTo("home");
            }}
          />
        );
      case "settings":
        return (
          <SettingsScreen
            settings={settings}
            onToggle={saveSetting}
            onOpenProfile={() => navigateTo("profile")}
            onOpenDelete={() => navigateTo("delete")}
            onOpenCalendar={() => navigateTo(settings.calendar_connected ? "calendar-connected" : "calendar-connect")}
            onOpenSpotify={() => navigateTo(settings.spotify_connected ? "spotify" : "spotify-connect")}
            onOpenScreenAccess={() => {
              setPermissionPendingTask(null);
              navigateTo("permission");
            }}
          />
        );
      case "profile":
        return (
          <ProfileEditScreen
            profile={profile}
            firstName={settings.first_name}
            onSave={(values: ProfileEditValues) => {
              onUpdateProfile({
                course_code: values.courseCode,
                tags: values.tags,
              });
              // first_name lives in settings table per spec 12
              saveSetting("first_name", values.firstName);
              setProfileToast("Profile updated");
              navigateTo("settings");
            }}
            onCancel={() => navigateTo("settings")}
          />
        );
      case "delete":
        return (
          <DeleteDataScreen
            onKeep={() => navigateTo("settings")}
            onConfirmDelete={onDeleteAll}
          />
        );
      case "task-new":
        return (
          <TaskFormScreen
            task={null}
            todayISO={dateISO}
            onSave={handleSaveTask}
            onCancel={() => { navigateTo("home"); setPendingTab("tasks"); }}
          />
        );
      case "task-edit":
        return (
          <TaskFormScreen
            task={todayTasks.editingTask}
            todayISO={dateISO}
            onSave={handleSaveTask}
            onCancel={() => { todayTasks.setEditingTask(null); navigateTo("home"); setPendingTab("tasks"); }}
          />
        );
      case "calendar-connect":
        return (
          <CalendarConnectScreen
            connected={false}
            onConnect={handleCalendarConnect}
            onDisconnect={handleCalendarDisconnect}
            onDone={() => navigateTo("home")}
          />
        );
      case "calendar-connected":
        return (
          <CalendarConnectScreen
            connected={true}
            onConnect={handleCalendarConnect}
            onDisconnect={handleCalendarDisconnect}
            onDone={() => { navigateTo("home"); setPendingTab("calendar"); }}
          />
        );
      case "onboarding":
        return <ScreenPlaceholder name="Onboarding" />;
      case "spotify-connect":
        return (
          <SpotifyConnectScreen
            onConnect={handleSpotifyConnect}
            onNotNow={() => navigateTo("settings")}
          />
        );
      case "spotify": {
        const track = SPOTIFY_TRACKS[spotifyTrackIndex];
        const nextTrack = SPOTIFY_TRACKS[(spotifyTrackIndex + 1) % SPOTIFY_TRACKS.length];
        return (
          <SpotifyScreen
            track={track}
            nextTrack={nextTrack}
            playing={spotifyPlaying}
            onTogglePlay={handleSpotifyTogglePlay}
            onPrev={handleSpotifyPrev}
            onNext={handleSpotifyNext}
            onLyrics={() => navigateTo("spotify-lyrics")}
            onDisconnect={handleSpotifyDisconnect}
          />
        );
      }
      case "spotify-lyrics": {
        const track = SPOTIFY_TRACKS[spotifyTrackIndex];
        return (
          <SpotifyLyricsScreen
            track={track}
            playing={spotifyPlaying}
            onTogglePlay={handleSpotifyTogglePlay}
            onPrev={handleSpotifyPrev}
            onNext={handleSpotifyNext}
            onPlayer={() => navigateTo("spotify")}
          />
        );
      }
      case "offline":
        return (
          <OfflineScreen
            onTryAgain={onTryAgain ?? (() => {})}
            onWorkOffline={() => handleSwitchTab("tasks")}
          />
        );
      case "answer-failed":
        return (
          <AnswerFailedScreen
            savedQuestion={failedQuestion}
            onTryAgain={() => {
              // Re-navigate to answer with same question, bypassing simulated ?hintfail=1
              setRetryBypassHintFail(true);
              navigateTo("answer");
            }}
            onAskDifferently={() => {
              setRetryBypassHintFail(false);
              setPendingQuestion(failedQuestion);
              navigateTo("ask");
            }}
          />
        );
      case "nudge":
        return (
          <NudgeScreen
            taskLabel={nudgeTaskLabel}
            timeLeft={nudgeTimeLeft}
            onStartFocus={() => {
              if (nudgeTask) todayTasks.openTaskContext(nudgeTask);
              focusTimer.start(defaultFocusDuration);
              navigateTo("focus");
            }}
            onOpenTask={() => {
              if (nudgeTask) todayTasks.openTaskContext(nudgeTask);
              setRetryBypassHintFail(false);
              setActiveQuestion(nudgeTaskLabel
                ? `Tell me about ${nudgeTaskLabel}`
                : "What should I work on?");
              navigateTo("answer");
            }}
            onLater={() => {
              onNudgeLater?.();
              onClose();
            }}
          />
        );
      case "permission": {
        const effectiveAccess = getEffectiveScreenAccess(settings);
        const pendingFileName = permissionPendingTask
          ? (permissionPendingTask.title.endsWith(".py") ? permissionPendingTask.title : "lab3.py")
          : "lab3.py";
        return (
          <PermissionScreen
            fileName={pendingFileName}
            currentAccess={effectiveAccess}
            onAllowOnce={() => {
              // Session-only access — not persisted
              saveSetting("screen_access", "none");
              setSessionScreenOnce(true);
              setPermissionToast("Read once. Nothing saved.");
              if (permissionPendingTask) {
                todayTasks.openTaskContext(permissionPendingTask);
                setRetryBypassHintFail(false);
                setActiveQuestion(`Tell me about ${permissionPendingTask.course} · ${permissionPendingTask.title}`);
                setPermissionPendingTask(null);
                navigateTo("answer");
              } else {
                navigateTo("settings");
              }
            }}
            onAlwaysAllow={() => {
              setSessionScreenOnce(false);
              saveSetting("screen_access", "always");
              if (permissionPendingTask) {
                todayTasks.openTaskContext(permissionPendingTask);
                setRetryBypassHintFail(false);
                setActiveQuestion(`Tell me about ${permissionPendingTask.course} · ${permissionPendingTask.title}`);
                setPermissionPendingTask(null);
                navigateTo("answer");
              } else {
                navigateTo("settings");
              }
            }}
            onNotNow={() => {
              const fromTask = permissionPendingTask !== null;
              setPermissionPendingTask(null);
              if (fromTask) {
                setPermissionToast("No problem. Lumi can still plan your day.");
                navigateTo("home");
              } else {
                navigateTo("settings");
              }
            }}
            onTurnOff={() => {
              saveSetting("screen_access", "none");
              setSessionScreenOnce(false);
              setPermissionPendingTask(null);
              navigateTo("settings");
            }}
          />
        );
      }
    }
  }

  // Spec 18: contextual bottom bar status (use unique phrasing to avoid matching screen-internal text)
  function getStatusText(): string {
    switch (screen) {
      case "home":      return "Today · ready";
      case "ask":       return "Ask anything";
      case "answer":    return "Reading…";
      case "focus":     return "Focus session";
      case "checkin":   return "Check-in";
      case "done":      return "Session done";
      case "buddy":     return "Finding buddy";
      case "session":   return "In session";
      case "settings":  return "Settings";
      case "profile":   return "Edit profile";
      case "spotify":
      case "spotify-lyrics": return "Spotify";
      case "offline":   return "Offline mode";
      case "nudge":     return "Due soon";
      case "permission": return "Screen access";
      default:          return "Ready";
    }
  }

  const activeSpotifyTrack = SPOTIFY_TRACKS[spotifyTrackIndex];

  return (
    <div className={styles.overlay}>
      <div className={styles.panel}>
        {/* Top bar — 56px */}
        <header className={styles.topBar}>
          <div className={styles.topBarLeft}>
            {/* Spec 18: dot-face orange avatar with breathing animation */}
            <span className={styles.avatar} aria-hidden>
              <img
                src={avatarUrl}
                width={27}
                height={27}
                alt=""
                className={styles.avatarImg}
                draggable={false}
              />
            </span>
            <div className={styles.topBarText}>
              <span className={styles.topBarTitle}>Lumi</span>
              <span className={styles.topBarSub}>your study companion</span>
            </div>
          </div>

          <div className={styles.topBarRight}>
            {/* Spec 18: Spotify mini pill in top bar when connected */}
            {settings.spotify_connected && (
              <button
                type="button"
                className={styles.spotifyPill}
                onClick={() => navigateTo("spotify")}
                aria-label={`Spotify: ${activeSpotifyTrack.title}`}
              >
                <span
                  className={`${styles.spotifyDot} ${spotifyPlaying ? styles.spotifyDotPlaying : ""}`}
                  aria-hidden
                />
                <span className={styles.spotifyPillText}>{activeSpotifyTrack.title}</span>
              </button>
            )}

            {/* Spec 18: App icon bar (right) — SVG icons via <img> */}
            <nav className={styles.iconRow} aria-label="App icons">
              {APP_ICONS.map((icon) => (
                <button
                  key={icon.label}
                  className={`${styles.iconBtn} ${icon.id === "close" ? styles.iconClose : ""}`}
                  aria-label={icon.label}
                  onClick={() => {
                    if (icon.id === "close") onClose();
                    else if (icon.label === "Settings") navigateTo("settings");
                    else if (icon.label === "Calendar") handleSwitchTab("calendar");
                    else if (icon.label === "Tasks") handleSwitchTab("tasks");
                    else if (icon.label === "Buddy") { /* no global nav — spec 07 */ }
                    else if (icon.label === "Screen") navigateTo("ask");
                  }}
                >
                  {icon.id === "close" ? (
                    <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden>
                      <path d="M1 1L9 9M9 1L1 9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                    </svg>
                  ) : (
                    <img src={icon.icon} width={18} height={18} alt="" draggable={false} />
                  )}
                </button>
              ))}
            </nav>
          </div>
        </header>

        {/* Body — flex fill between top bar and bottom bar */}
        <main className={styles.body}>
          {renderScreen()}
          {permissionToast && (
            <div className={styles.profileToast} role="status" aria-live="polite">
              {permissionToast}
            </div>
          )}
          {profileToast && (
            <div className={styles.profileToast} role="status" aria-live="polite">
              {profileToast}
            </div>
          )}
          {taskToast && (
            <div className={styles.profileToast} role="status" aria-live="polite">
              {taskToast}
            </div>
          )}
          {calendarToast && (
            <div className={styles.profileToast} role="status" aria-live="polite">
              {calendarToast}
            </div>
          )}
          {spotifyToast && (
            <div className={styles.profileToast} role="status" aria-live="polite">
              {spotifyToast}
            </div>
          )}
          {asyncToast && screen !== "buddy" && (
            <div className={styles.asyncToast} role="status" aria-live="polite">
              <span className={styles.asyncToastText}>{asyncToast}</span>
              <button
                type="button"
                className={styles.asyncToastClose}
                onClick={() => setAsyncToast(null)}
                aria-label="Dismiss answer notification"
              >
                ✕
              </button>
            </div>
          )}
        </main>

        {/* Spec 18: Bottom bar — 38px with contextual status & quick actions */}
        <footer className={styles.bottomBar}>
          <span className={styles.statusDot} aria-hidden />
          <span className={styles.statusText}>{getStatusText()}</span>

          <div className={styles.bottomActions}>
            {screen === "home" && (
              <>
                <input
                  type="text"
                  className={styles.bottomAskInput}
                  placeholder="Ask Lumi…"
                  aria-label="Ask Lumi"
                  value={bottomAskValue}
                  onChange={(e) => setBottomAskValue(e.target.value)}
                  onClick={() => handleAsk(bottomAskValue.trim() || undefined)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && bottomAskValue.trim()) {
                      const q = bottomAskValue.trim();
                      setBottomAskValue("");
                      handleAskSubmit(q);
                    }
                  }}
                />
                <button
                  type="button"
                  className={styles.bottomBtn}
                  onClick={() => navigateTo("profile")}
                >
                  Your profile
                </button>
              </>
            )}
            {screen === "answer" && (
              <button
                type="button"
                className={styles.bottomBtn}
                onClick={() => handleAsk()}
              >
                Ask follow-up
              </button>
            )}
            {screen === "focus" && (
              <>
                <button
                  type="button"
                  className={styles.bottomBtn}
                  onClick={focusTimer.togglePause}
                >
                  {focusTimer.paused ? "Resume" : "Pause"}
                </button>
                <button
                  type="button"
                  className={styles.bottomBtn}
                  onClick={() => {
                    focusTimer.stop();
                    navigateTo("checkin");
                  }}
                >
                  Done early
                </button>
              </>
            )}
            {screen === "settings" && (
              <button
                type="button"
                className={styles.bottomBtn}
                onClick={() => navigateTo("profile")}
              >
                Your profile
              </button>
            )}
            {(screen === "spotify" || screen === "spotify-lyrics") && (
              <button
                type="button"
                className={styles.bottomBtn}
                onClick={handleSpotifyTogglePlay}
              >
                {spotifyPlaying ? "Pause" : "Play"}
              </button>
            )}
            {(screen === "ask" ||
              screen === "buddy" ||
              screen === "profile" ||
              screen === "task-new" ||
              screen === "task-edit" ||
              screen === "calendar-connect" ||
              screen === "calendar-connected" ||
              screen === "spotify-connect") && (
              <button
                type="button"
                className={styles.bottomBtn}
                onClick={() => navigateTo("home")}
              >
                Home
              </button>
            )}
          </div>
        </footer>
      </div>
    </div>
  );
}
