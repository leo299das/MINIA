import React, { useCallback, useEffect, useState } from 'react';
import TitleBar from './components/TitleBar';
import Sidebar from './components/Sidebar';
import BackdropCanvas from './components/BackdropCanvas';
import LaunchModal from './components/LaunchModal';
import ToastContainer from './components/ToastContainer';

import HomePage from './pages/HomePage';
import ModsPage from './pages/ModsPage';
import ClientFeaturesPage from './pages/ClientFeaturesPage';
import FpsBoostPage from './pages/FpsBoostPage';
import VersionsPage from './pages/VersionsPage';
import AccountsPage from './pages/AccountsPage';
import WardrobePage from './pages/WardrobePage';
import MarketPage from './pages/MarketPage';
import ExtrasPage from './pages/ExtrasPage';
import SettingsPage from './pages/SettingsPage';

function hexToRgb(hex) {
  const clean = String(hex || '').replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16)
  };
}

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
  const [customBgDataUrl, setCustomBgDataUrl] = useState('');
  const [signingInMsa, setSigningInMsa] = useState(false);
  const [updaterStatus, setUpdaterStatus] = useState(null);

  const notify = useCallback((message, type = 'success') => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, type === 'error' ? 7500 : 3600);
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
    const unsubUpdater = window.maniaAPI.onUpdaterStatus?.((st) => setUpdaterStatus(st));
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
      unsubUpdater?.();
      unsubLog?.();
      unsubGame?.();
    };
  }, [notify]);

  const customBgPath = state?.settings?.customBackgroundPath || '';
  useEffect(() => {
    if (!customBgPath) {
      setCustomBgDataUrl('');
      return;
    }
    window.maniaAPI.readFileDataUrl(customBgPath).then((url) => {
      setCustomBgDataUrl(url || '');
    }).catch(() => setCustomBgDataUrl(''));
  }, [customBgPath]);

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

  const handleSignInMicrosoft = async (opts) => {
    const useDeviceCode = Boolean(opts && typeof opts === 'object' && opts.useDeviceCode === true);
    const onError = opts && typeof opts === 'object' ? opts.onError : null;
    if (signingInMsa) return;
    setSigningInMsa(true);
    try {
      const next = useDeviceCode
        ? await window.maniaAPI.signInMicrosoftDevice()
        : await window.maniaAPI.signInMicrosoft();
      setState(next);
      const signed = next.accounts.find((a) => a.id === next.activeAccountId);
      notify(`Signed in with Microsoft as ${signed?.username || 'Player'}!`, 'success');
    } catch (err) {
      notify(err.message, 'error');
      onError?.(err.message);
    } finally {
      setSigningInMsa(false);
    }
  };

  if (!state) {
    return (
      <div
        className="app-shell"
        style={{ alignItems: 'center', justifyContent: 'center', fontSize: 16 }}
      >
        <span style={{ color: 'var(--accent-bright)', fontWeight: 800, letterSpacing: '0.1em' }}>
          LOADING MINIA LAUNCHER...
        </span>
      </div>
    );
  }

  const theme = state.settings.theme || 'overworld';
  const bgType = state.settings.backgroundType || 'preset';
  const bgPreset = state.settings.backgroundPreset || 'voxel-aurora';
  const bgBlur = Number(state.settings.backgroundBlur ?? 0);
  const bgOpacity = Math.max(0.15, Math.min(1, Number(state.settings.backgroundOpacity ?? 90) / 100));
  const motionEnabled = state.settings.backgroundMotion !== false && state.settings.animationsEnabled !== false;
  const animClass = state.settings.animationsEnabled === false ? 'no-animations' : '';

  const customHex = state.settings.accentColor || '';
  const rgb = hexToRgb(customHex);
  const customVars = rgb
    ? {
        '--accent': customHex,
        '--accent-bright': `rgb(${Math.min(255, rgb.r + 36)}, ${Math.min(255, rgb.g + 36)}, ${Math.min(255, rgb.b + 36)})`,
        '--accent-secondary': `rgb(${Math.max(0, rgb.r - 25)}, ${Math.max(0, rgb.g - 25)}, ${Math.max(0, rgb.b - 25)})`,
        '--accent-glow': `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.34)`,
        '--border-glow': `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.54)`
      }
    : undefined;

  const isCustomImage = bgType === 'custom' && customBgDataUrl;
  const effectivePreset = bgType === 'solid' ? 'dark-obsidian' : bgPreset;

  return (
    <div className={`app-shell ${animClass}`} data-theme={theme} style={customVars}>
      <div
        className="launcher-bg-layer"
        style={{
          ...(isCustomImage ? { backgroundImage: `url("${customBgDataUrl}")` } : {}),
          filter: bgBlur > 0 ? `blur(${bgBlur}px)` : undefined,
          opacity: bgOpacity
        }}
      >
        {!isCustomImage && (
          <BackdropCanvas
            preset={effectivePreset}
            accentOverride={customHex}
            motionEnabled={motionEnabled}
            particlesEnabled={state.settings.particlesEnabled === true || bgType === 'preset'}
          />
        )}
      </div>
      <div className="launcher-scrim" />

      <TitleBar
        gameState={gameState}
        onOpenConsole={() => setConsoleModalOpen(true)}
        activeAccount={activeAccount}
        sysStats={sysStats}
        coins={state.market?.coins ?? 150}
        onNavigate={setActivePage}
      />

      <div className="workspace">
        <Sidebar
          activePage={activePage}
          onNavigate={setActivePage}
          onQuickLaunch={() => handleLaunch(null)}
          isRunning={Boolean(gameState?.running)}
        />

        <main className="content-area">
          {updaterStatus &&
            ['available', 'downloading', 'installing'].includes(updaterStatus.state) && (
              <div
                className="glass-card"
                style={{
                  marginBottom: 14,
                  padding: '10px 16px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  flexWrap: 'wrap',
                  borderColor: 'var(--border-glow)',
                  background: 'linear-gradient(90deg, rgba(16, 185, 129, 0.16), rgba(56, 189, 248, 0.12))'
                }}
              >
                <div style={{ fontSize: 13, color: '#fff' }}>
                  <span className="badge badge-accent" style={{ marginRight: 8 }}>
                    Update v{updaterStatus.latestVersion}
                  </span>
                  {updaterStatus.state === 'downloading'
                    ? `Downloading update installer... ${updaterStatus.percent || 0}%`
                    : updaterStatus.state === 'installing'
                    ? 'Launching MINIA Installer...'
                    : updaterStatus.releaseNotes || 'A new version of MINIA Launcher is available!'}
                </div>
                {updaterStatus.state === 'available' && (
                  <button
                    type="button"
                    className="btn-accent"
                    style={{ padding: '6px 14px', fontSize: 12 }}
                    onClick={async () => {
                      try {
                        await window.maniaAPI.installLauncherUpdate();
                      } catch (err) {
                        notify(err.message, 'error');
                      }
                    }}
                  >
                    Download &amp; Update Now
                  </button>
                )}
              </div>
            )}
          {activePage === 'home' && (
            <HomePage
              state={state}
              activeProfile={activeProfile}
              activeAccount={activeAccount}
              sysStats={sysStats}
              gameState={gameState}
              signingInMsa={signingInMsa}
              onLaunch={handleLaunch}
              onKillGame={handleKillGame}
              onOpenConsole={() => setConsoleModalOpen(true)}
              onNavigate={setActivePage}
              onUpsertProfile={handleUpsertProfile}
              onSelectProfile={handleSelectProfile}
              onSignInMicrosoft={handleSignInMicrosoft}
              notify={notify}
            />
          )}

          {activePage === 'mods' && (
            <ModsPage
              state={state}
              activeProfile={activeProfile}
              onSelectProfile={handleSelectProfile}
              onRefreshState={setState}
              notify={notify}
            />
          )}

          {(activePage === 'features' || activePage === 'client') && (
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
              signingInMsa={signingInMsa}
              onSignInMicrosoft={handleSignInMicrosoft}
              onRefreshState={setState}
              notify={notify}
            />
          )}

          {activePage === 'wardrobe' && (
            <WardrobePage
              state={state}
              activeAccount={activeAccount}
              onUpdateClientFeatures={handleUpdateClientFeatures}
              onRefreshState={setState}
              onNavigate={setActivePage}
              notify={notify}
            />
          )}

          {activePage === 'market' && (
            <MarketPage
              state={state}
              onRefreshState={setState}
              onUpdateClientFeatures={handleUpdateClientFeatures}
              onNavigate={setActivePage}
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
              customBgDataUrl={customBgDataUrl}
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
