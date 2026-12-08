import { useEffect, useCallback, useState } from "react";
import { useShell } from "./lib/useShell";
import { useShortcuts } from "./lib/useShortcuts";
import { useDemoMode } from "./lib/useDemoMode";
import { useTodayTasks } from "./lib/useTodayTasks";
import { useProfile, clearProfile } from "./lib/useProfile";
import { useFocusTimer, formatMMSS } from "./lib/useFocusTimer";
import { setPanelSize, setFinishSetupVisible } from "./lib/tauriBridge";
import { clearAllData, useSettings } from "./lib/useSettings";
import NotchBar from "./components/NotchBar/NotchBar";
import Listening from "./components/Listening/Listening";
import Panel from "./components/Panel/Panel";
import OnboardingScreen from "./components/Onboarding/OnboardingScreen";
import { SPOTIFY_TRACKS } from "./lib/spotify";
import type { PanelScreen } from "./lib/shellState";
import type { Profile } from "./lib/useProfile";

export default function App() {
  const { state, send, openScreen, startHold, endHold, cancelHold } = useShell();
  const demo = useDemoMode();
  const todayTasks = useTodayTasks(demo.frozenDate);
  const { settings } = useSettings();
  // Spec 14: Spotify playback state lifted to App so notch can read it
  const [spotifyPlaying, setSpotifyPlaying] = useState(true);
  const [spotifyTrackIndex, setSpotifyTrackIndex] = useState(0);
  const { tasks, activeTask, doneCount, totalCount, dueTonightCount, resetTasks } = todayTasks;
  const { profile, updateProfile, resetProfile, isOnboarded, setupPending } = useProfile();

  // Track the last home tab seen in the panel — updated when Panel navigates
  const [lastHomeTab, setLastHomeTab] = useState<"today" | "tasks" | "calendar">(() => {
    try {
      const saved = localStorage.getItem("lumi_active_tab");
      if (saved === "tasks" || saved === "calendar") return saved;
    } catch { /* ignore */ }
    return "today";
  });

  const handleFocusComplete = useCallback(() => {
    openScreen("checkin");
  }, [openScreen]);

  // Handle delete all data → clear local tables/storage and reset to onboarding
  const handleDeleteAll = useCallback(() => {
    clearAllData();
    resetProfile();
    resetTasks();
    setLastHomeTab("today");
    openScreen("onboarding");
  }, [resetProfile, resetTasks, openScreen]);

  const focusTimer = useFocusTimer(profile.duration, handleFocusComplete);

  const isPanel = state.mode === "panel";

  useShortcuts({ send, openScreen, isPanel, startHold, endHold });

  // Resize window when onboarding is first shown
  useEffect(() => {
    if (!isOnboarded && state.mode === "panel" && state.screen === "onboarding") {
      void setPanelSize("onboarding");
    }
  }, [isOnboarded, state]);

  // On first launch (never onboarded), auto-open onboarding
  useEffect(() => {
    if (!isOnboarded) {
      openScreen("onboarding");
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // only on mount

  // Sync "Finish setup" tray item visibility with profile state
  useEffect(() => {
    void setFinishSetupVisible(!isOnboarded);
  }, [isOnboarded]);

  // Start focus timer if entering focus directly while inactive;
  // stop it if navigating to another panel screen (idle collapse preserves it).
  useEffect(() => {
    if (state.mode === "panel" && state.screen === "focus" && !focusTimer.active) {
      focusTimer.start(profile.duration);
    } else if (state.mode === "panel" && state.screen !== "focus" && focusTimer.active) {
      focusTimer.stop();
    }
  }, [state, focusTimer.active, focusTimer.start, focusTimer.stop, profile.duration]);

  // Build today's summary numbers (used by home and default context)
  const openCount = tasks.filter((t) => t.state !== "done").length;

  // Spec 11: build compact context from lastScreen —————————————————————————
  // Spec 06: when idle and lastScreen was focus, show timer + pause/resume in notch
  const showFocusNotch =
    state.mode === "idle" &&
    state.lastScreen === "focus" &&
    focusTimer.active;

  const focusNotchTitle = `Focus · ${formatMMSS(focusTimer.remainingMs)} left`;
  const focusNotchSub = activeTask
    ? `${activeTask.course} · ${activeTask.title}`
    : "deep work";

  /**
   * Returns the compact {title, sub, action?, dueDot?} for the given lastScreen.
   * Matches spec 11 "Isi compact per konteks" table.
   */
  function buildNotchContext(screen: PanelScreen) {
    const hasDueTonight = dueTonightCount > 0;
    switch (screen) {
      case "onboarding":
      case "home": {
        if (lastHomeTab === "tasks") {
          return {
            title: "Lumi · assignments",
            sub: openCount > 0
              ? `${openCount} open${hasDueTonight ? ` · ${dueTonightCount} due tonight` : ""}`
              : "all done",
            dueDot: hasDueTonight,
          };
        }
        if (lastHomeTab === "calendar") {
          const now = demo.frozenDate ?? new Date();
          const dateLabel = now.toLocaleDateString(undefined, {
            weekday: "long",
            day: "numeric",
            month: "long",
          });
          return {
            title: "Lumi · calendar",
            sub: dateLabel,
            dueDot: hasDueTonight,
          };
        }
        // today (default)
        const now = demo.frozenDate ?? new Date();
        const dayLabel = now.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
        return {
          title: `Lumi · ${dayLabel}`,
          sub: totalCount > 0
            ? `${totalCount} things${hasDueTonight ? ` · ${dueTonightCount} due 23:59` : ""}`
            : "nothing yet · hold to start",
          dueDot: hasDueTonight,
        };
      }
      case "ask":
        return {
          title: "Lumi · ask anything",
          sub: "about the day, or what's on screen",
          dueDot: hasDueTonight,
        };
      case "answer":
        return {
          title: "Lumi · screen",
          sub: activeTask
            ? `${activeTask.course} · ${activeTask.title}`
            : "on-screen context",
          dueDot: hasDueTonight,
        };
      case "focus":
        return {
          title: `Focus · ${formatMMSS(focusTimer.remainingMs)} left`,
          sub: activeTask ? `${activeTask.course} · ${activeTask.title}` : "deep work",
          action: {
            label: focusTimer.paused ? "Resume" : "Pause",
            onClick: focusTimer.togglePause,
          },
          dueDot: hasDueTonight,
        };
      case "buddy":
        return {
          title: "Andi · same course, same hobby",
          sub: "Thursday 19:00 · 45 min",
          action: {
            label: "Book",
            onClick: () => openScreen("session"),
          },
          dueDot: hasDueTonight,
        };
      case "session":
        return {
          title: "Thursday 19:00 · 3 in",
          sub: activeTask ? activeTask.title : "study session",
          dueDot: hasDueTonight,
        };
      case "done":
        return {
          title: `${doneCount} of ${totalCount} done`,
          sub: openCount > 0 ? `${openCount} left for tomorrow` : "all wrapped up",
          dueDot: hasDueTonight,
        };
      case "checkin":
        return {
          title: "Lumi · check-in",
          sub: activeTask ? `${activeTask.course} · ${activeTask.title}` : "how did it go?",
          dueDot: hasDueTonight,
        };
      case "settings":
        return {
          title: "Lumi · settings",
          sub: "privacy & profile",
          dueDot: hasDueTonight,
        };
      case "profile":
        return {
          title: "Lumi · profile",
          sub: "edit your profile",
          dueDot: hasDueTonight,
        };
      case "delete":
        return {
          title: "Lumi · delete data",
          sub: "are you sure?",
          dueDot: hasDueTonight,
        };
      case "task-new":
        return {
          title: "Lumi · new task",
          sub: "one line is enough",
          dueDot: hasDueTonight,
        };
      case "task-edit":
        return {
          title: "Lumi · edit task",
          sub: "change it, then save",
          dueDot: hasDueTonight,
        };
      case "calendar-connect":
        return {
          title: "Lumi · connect calendar",
          sub: "read-only · class and exam times",
          dueDot: hasDueTonight,
        };
      case "calendar-connected":
        return {
          title: "Lumi · calendar connected",
          sub: "Google Calendar · read-only",
          dueDot: hasDueTonight,
        };
      case "spotify-connect":
        return {
          title: "Spotify",
          sub: "only what is playing",
          dueDot: hasDueTonight,
        };
      case "spotify":
      case "spotify-lyrics": {
        const track = SPOTIFY_TRACKS[spotifyTrackIndex];
        return {
          title: track.title,
          sub: spotifyPlaying ? `${track.artist} · Spotify` : "Paused · Spotify",
          dueDot: hasDueTonight,
        };
      }
      default:
        return {
          title: "Lumi · today",
          sub: "nothing yet · hold to start",
          dueDot: hasDueTonight,
        };
    }
  }

  const spotifyNotchTrack = SPOTIFY_TRACKS[spotifyTrackIndex];
  const notchContext = showFocusNotch
    ? {
        title: focusNotchTitle,
        sub: focusNotchSub,
        dueDot: dueTonightCount > 0,
        action: {
          label: focusTimer.paused ? "Resume" : "Pause",
          onClick: focusTimer.togglePause,
        },
      }
    : settings.spotify_connected
      ? {
          title: spotifyNotchTrack.title,
          sub: spotifyPlaying ? `${spotifyNotchTrack.artist} · Spotify` : "Paused · Spotify",
          dueDot: dueTonightCount > 0,
        }
      : buildNotchContext(
          state.mode === "idle" ? state.lastScreen : "home"
        );

  // ---- Onboarding overlay (bypasses panel shell) -------------------------
  const showOnboarding =
    state.mode === "panel" && state.screen === "onboarding";

  if (showOnboarding) {
    function handleOnboardingComplete(patch: Partial<Profile>) {
      updateProfile({ ...patch, setup_step: 6 });
      openScreen("home");
    }
    function handleOnboardingClose() {
      // Save progress marker so "Finish setup" can resume
      updateProfile({ setup_step: Math.max(profile.setup_step, 1) });
      send("ESC");
    }

    return (
      <OnboardingScreen
        initialStep={setupPending ? Math.max(profile.setup_step - 1, 0) : 0}
        onComplete={handleOnboardingComplete}
        onClose={handleOnboardingClose}
      />
    );
  }

  // ---- Render ----------------------------------------------------------------
  if (state.mode === "idle") {
    // Spec 14: compact click when Spotify is connected → open spotify screen
    const handleNotchEndHold = !showFocusNotch && settings.spotify_connected
      ? () => {
          cancelHold();
          openScreen("spotify");
        }
      : endHold;

    return (
      <NotchBar
        mode={state.notch}
        context={notchContext}
        onMouseEnter={() => send("MOUSE_ENTER")}
        onMouseLeave={() => send("MOUSE_LEAVE")}
        onPointerDown={startHold}
        onPointerUp={handleNotchEndHold}
        onPointerCancel={cancelHold}
        onHoldStart={startHold}
        onHoldEnd={handleNotchEndHold}
      />
    );
  }

  if (state.mode === "listening") {
    return (
      <Listening onRelease={() => send("HOLD_END")} />
    );
  }

  // mode === "panel"
  return (
    <Panel
      screen={state.screen}
      onClose={() => send("ESC")}
      onNavigate={(screen: PanelScreen) => {
        send({ type: "OPEN_SCREEN", screen });
      }}
      onHomeTabChange={setLastHomeTab}
      demo={demo}
      todayTasks={todayTasks}
      defaultFocusDuration={profile.duration}
      focusTimer={focusTimer}
      anonId={profile.anon_id}
      hobbyTag={profile.tags[0] ?? ""}
      personaTags={profile.tags}
      personaPlans={profile.plans}
      profile={profile}
      onUpdateProfile={updateProfile}
      onDeleteAll={handleDeleteAll}
      spotifyPlaying={spotifyPlaying}
      spotifyTrackIndex={spotifyTrackIndex}
      onSpotifyPlayingChange={setSpotifyPlaying}
      onSpotifyTrackIndexChange={setSpotifyTrackIndex}
    />
  );
}

// ---- Dev helper: exposed on window for tray "Reset onboarding" --------------
if (typeof window !== "undefined") {
  (window as unknown as Record<string, unknown>).__lumi_reset_onboarding = () => {
    clearProfile();
    window.location.reload();
  };
}
