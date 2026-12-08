import { useEffect } from "react";
import { useShell } from "./lib/useShell";
import { useShortcuts } from "./lib/useShortcuts";
import { useDemoMode } from "./lib/useDemoMode";
import { useTodayTasks } from "./lib/useTodayTasks";
import { useProfile, clearProfile } from "./lib/useProfile";
import { setPanelSize, setFinishSetupVisible } from "./lib/tauriBridge";
import NotchBar from "./components/NotchBar/NotchBar";
import Listening from "./components/Listening/Listening";
import Panel from "./components/Panel/Panel";
import OnboardingScreen from "./components/Onboarding/OnboardingScreen";
import type { PanelScreen } from "./lib/shellState";
import type { Profile } from "./lib/useProfile";

export default function App() {
  const { state, send, openScreen, startHold, endHold } = useShell();
  const demo = useDemoMode();
  const todayTasks = useTodayTasks(demo.frozenDate);
  const { tasks, doneCount, totalCount, dueTonightCount } = todayTasks;
  const { profile, updateProfile, isOnboarded, setupPending } = useProfile();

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

  // Build notch compact summary — spec 03: "X of Y · Z due 23:59"
  const openCount = tasks.filter((t) => t.state !== "done").length;
  const notchTitle = totalCount > 0
    ? `${doneCount} of ${totalCount}`
    : "Lumi · today";
  const notchSub = dueTonightCount > 0
    ? `${dueTonightCount} due 23:59`
    : openCount > 0
      ? `${openCount} open`
      : "nothing due · hold to start";

  // ---- Onboarding overlay (bypasses panel shell) -------------------------
  //
  // Show when: panel mode + screen === "onboarding" (tray Finish setup)
  // OR: app just launched and profile not yet complete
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
    return (
      <NotchBar
        mode={state.notch}
        context={{
          title: notchTitle,
          sub: notchSub,
          dueDot: dueTonightCount > 0,
        }}
        onMouseEnter={() => send("MOUSE_ENTER")}
        onMouseLeave={() => send("MOUSE_LEAVE")}
        onPointerDown={startHold}
        onPointerUp={endHold}
        onHoldStart={startHold}
        onHoldEnd={endHold}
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
      onNavigate={(screen: PanelScreen) => send({ type: "OPEN_SCREEN", screen })}
      demo={demo}
      todayTasks={todayTasks}
      defaultFocusDuration={profile.duration}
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
