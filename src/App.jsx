import React, { useCallback, useEffect, useState } from 'react';
import TitleBar from './components/TitleBar';
import Sidebar from './components/Sidebar';
import ParticleCanvas from './components/ParticleCanvas';
import LaunchModal from './components/LaunchModal';
import ToastContainer from './components/ToastContainer';

import HomePage from './pages/HomePage';
import ModsPage from './pages/ModsPage';
import ClientFeaturesPage from './pages/ClientFeaturesPage';
import FpsBoostPage from './pages/FpsBoostPage';
import VersionsPage from './pages/VersionsPage';
import AccountsPage from './pages/AccountsPage';
import ExtrasPage from './pages/ExtrasPage';
import SettingsPage from './pages/SettingsPage';

export default function App() {
  const [state, setState] = useState(null);
  const [activePage, setActivePage] = useState('home');
  const [sysStats, setSysStats] = useState(null);
  const [gameState, setGameState] = useState({ running: false, starting: false });
  const [launchProgress, setLaunchProgress] = useState({ stage: '', percent: 0 });
  const [logs, setLogs] = useState([]);
  const [crashHints, setCrashHints] = useState([]);
  const [consoleModalOpen, setConsoleModalOpen] = useState(false);
  const [toasts, setToasts] = useState([]);

  const notify = useCallback((message, type = 'success') => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  useEffect(() => {
    window.maniaAPI.getState().then(setState);
    window.maniaAPI.getSystemStats().then(setSysStats);
    window.maniaAPI.getRunningStatus().then(setGameState);
    window.maniaAPI.getLogs().then((res) => {
      setLogs(res.logs || []);
      setCrashHints(res.hints || []);
    });

    const statsInterval = setInterval(() => {
      window.maniaAPI.getSystemStats().then(setSysStats).catch(() => {});
    }, 5000);

    const unsubProgress = window.maniaAPI.onLaunchProgress((prog) => setLaunchProgress(prog));
    const unsubLog = window.maniaAPI.onGameLog((line) => {
      setLogs((prev) => {
        const next = [...prev, line];
        return next.length > 1500 ? next.slice(-1000) : next;
      });
    });
    const unsubGame = window.maniaAPI.onGameState((st) => {
      setGameState(st);
      if (st.hints) setCrashHints(st.hints);
      if (st.state) setState(st.state);
      if (!st.running && st.exitCode && st.exitCode !== 0 && !st.error) {
        notify(`Minecraft exited with code ${st.exitCode}. Check console for details.`, 'error');
        setConsoleModalOpen(true);
      }
    });

    return () => {
      clearInterval(statsInterval);
      unsubProgress?.();
      unsubLog?.();
      unsubGame?.();
    };
  }, [notify]);

  const activeProfile = state?.profiles?.find((p) => p.id === state.activeProfileId) || state?.profiles?.[0];
  const activeAccount = state?.accounts?.find((a) => a.id === state.activeAccountId) || state?.accounts?.[0];

  const handleSelectProfile = async (id) => {
    const next = await window.maniaAPI.setActiveProfile(id);
    setState(next);
  };

  const handleUpsertProfile = async (profile) => {
    const next = await window.maniaAPI.upsertProfile(profile);
    setState(next);
    return next;
  };

  const handleDeleteProfile = async (id) => {
    try {
      const next = await window.maniaAPI.deleteProfile(id);
      setState(next);
      notify('Profile deleted.', 'info');
    } catch (err) {
      const cleanMsg = String(err?.message || err).replace(/^Error invoking remote method '[^']+':\s*(Error:\s*)?/i, '');
      notify(cleanMsg, 'error');
    }
  };

  const handleUpdateSettings = async (patch) => {
    const next = await window.maniaAPI.updateSettings(patch);
    setState(next);
  };

  const handleUpdateClientFeatures = async (patch) => {
    const next = await window.maniaAPI.updateClientFeatures(patch);
    setState(next);
  };

  const handleLaunch = async (quickPlayServer = null) => {
    if (!activeProfile) return;
    setLogs([]);
    setCrashHints([]);
    setLaunchProgress({ stage: 'Initializing MINIA Engine...', percent: 2 });
    setConsoleModalOpen(true);
    try {
      await window.maniaAPI.launchGame({
        profileId: activeProfile.id,
        quickPlayServer
      });
      notify(`Launched Minecraft ${activeProfile.version}!`, 'success');
    } catch (err) {
      const cleanMsg = String(err?.message || err).replace(/^Error invoking remote method '[^']+':\s*(Error:\s*)?/i, '');
      notify(cleanMsg, 'error');
    }
  };

  const handleKillGame = async () => {
    await window.maniaAPI.killGame();
    notify('Stopped Minecraft process.', 'info');
  };

  const handleClearLogs = async () => {
    await window.maniaAPI.clearLogs();
    setLogs([]);
    setCrashHints([]);
  };

  if (!state) {
    return (
      <div
        className="app-shell"
        style={{ alignItems: 'center', justifyContent: 'center', fontSize: 16 }}
      >
        <span className="font-pixel" style={{ color: 'var(--accent-bright)' }}>
          LOADING MINIA LAUNCHER...
        </span>
      </div>
    );
  }

  const theme = state.settings.theme || 'overworld';
  const bgImage = state.settings.backgroundImage || 'minemc-2.jpg';
  const animClass = state.settings.animationsEnabled === false ? 'no-animations' : '';

  return (
    <div className={`app-shell ${animClass}`} data-theme={theme}>
      {bgImage !== 'none' && (
        <div
          className="launcher-bg-photo"
          style={{ backgroundImage: `url("./backgrounds/${bgImage}")` }}
        />
      )}
      <div className="launcher-bg-scrim" />
      <ParticleCanvas theme={theme} enabled={state.settings.particlesEnabled === true} />

      <TitleBar gameState={gameState} onOpenConsole={() => setConsoleModalOpen(true)} />

      <div className="workspace">
        <Sidebar
          activePage={activePage}
          onNavigate={setActivePage}
          activeAccount={activeAccount}
          sysStats={sysStats}
        />

        <main className="content-area">
          {activePage === 'home' && (
            <HomePage
              state={state}
              activeProfile={activeProfile}
              activeAccount={activeAccount}
              gameState={gameState}
              onLaunch={handleLaunch}
              onKillGame={handleKillGame}
              onOpenConsole={() => setConsoleModalOpen(true)}
              onNavigate={setActivePage}
              onUpsertProfile={handleUpsertProfile}
              onSelectProfile={handleSelectProfile}
              notify={notify}
            />
          )}

          {activePage === 'mods' && (
            <ModsPage activeProfile={activeProfile} onRefreshState={setState} notify={notify} />
          )}

          {activePage === 'client' && (
            <ClientFeaturesPage
              state={state}
              activeProfile={activeProfile}
              onUpdateClientFeatures={handleUpdateClientFeatures}
              onSelectProfile={handleSelectProfile}
              notify={notify}
            />
          )}

          {activePage === 'fps' && (
            <FpsBoostPage
              activeProfile={activeProfile}
              sysStats={sysStats}
              onUpsertProfile={handleUpsertProfile}
              notify={notify}
            />
          )}

          {activePage === 'versions' && (
            <VersionsPage
              state={state}
              activeProfile={activeProfile}
              onSelectProfile={handleSelectProfile}
              onUpsertProfile={handleUpsertProfile}
              onDeleteProfile={handleDeleteProfile}
              notify={notify}
            />
          )}

          {activePage === 'accounts' && (
            <AccountsPage
              state={state}
              activeAccount={activeAccount}
              onRefreshState={setState}
              notify={notify}
            />
          )}

          {activePage === 'extras' && (
            <ExtrasPage
              state={state}
              activeProfile={activeProfile}
              logs={logs}
              crashHints={crashHints}
              onLaunch={handleLaunch}
              onRefreshState={setState}
              onClearLogs={handleClearLogs}
              notify={notify}
            />
          )}

          {activePage === 'settings' && (
            <SettingsPage
              state={state}
              onUpdateSettings={handleUpdateSettings}
              notify={notify}
            />
          )}
        </main>
      </div>

      <LaunchModal
        open={consoleModalOpen}
        onClose={() => setConsoleModalOpen(false)}
        progress={launchProgress}
        gameState={gameState}
        logs={logs}
        crashHints={crashHints}
        onKillGame={handleKillGame}
      />

      <ToastContainer toasts={toasts} />
    </div>
  );
}
