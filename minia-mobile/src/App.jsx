import React, { useCallback, useEffect, useState } from 'react';
import { Play, Package, Zap, Sliders, UserCheck, X, Terminal, CheckCircle2 } from 'lucide-react';
import { loadMobileState, saveMobileState } from './core/mobileStore';
import { generateOfflineUUID } from './core/md5';
import { LOW_END_TIERS, generateMobileOptionsTxt, generateMobileClientConfig } from './core/lowEndOptimizer';
import { fetchMojangVersionDetail } from './core/mobileApi';
import {
  getAndroidHardwareInfo,
  writeMobileConfigsNative,
  prepareMobileInstanceNative,
  launchMobileEngineNative,
  isNativeAndroid
} from './core/nativeBridge';

import MobileHomePage from './pages/MobileHomePage';
import MobileModsPage from './pages/MobileModsPage';
import MobileFpsPage from './pages/MobileFpsPage';
import MobileClientPage from './pages/MobileClientPage';
import MobileAccountPage from './pages/MobileAccountPage';

const NAV_TABS = [
  { id: 'home', label: 'Play', icon: Play },
  { id: 'mods', label: 'Content', icon: Package },
  { id: 'fps', label: 'FPS Boost', icon: Zap },
  { id: 'client', label: 'Client', icon: Sliders },
  { id: 'account', label: 'Account', icon: UserCheck }
];

export default function App() {
  const [state, setState] = useState(() => loadMobileState());
  const [tab, setTab] = useState('home');
  const [deviceInfo, setDeviceInfo] = useState(null);
  const [toast, setToast] = useState(null);
  const [launchSheet, setLaunchSheet] = useState(null);

  const updateState = useCallback((updater) => {
    setState((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      return saveMobileState(next);
    });
  }, []);

  const notify = useCallback((message, type = 'success') => {
    setToast({ message, type });
    clearTimeout(window._mToastTimer);
    window._mToastTimer = setTimeout(() => setToast(null), 3000);
  }, []);

  useEffect(() => {
    getAndroidHardwareInfo().then(setDeviceInfo).catch(() => {});
  }, []);

  const activeProfile = state.profiles.find((p) => p.id === state.activeProfileId) || state.profiles[0];
  const activeAccount = state.accounts.find((a) => a.id === state.activeAccountId) || state.accounts[0];

  const handleSelectProfile = (id) => updateState((s) => ({ ...s, activeProfileId: id }));
  const handleUpdateProfile = (updated) =>
    updateState((s) => ({
      ...s,
      profiles: s.profiles.map((p) => (p.id === updated.id ? updated : p))
    }));

  const handleSelectTier = (tierId) => {
    const tier = LOW_END_TIERS[tierId];
    if (!tier) return;
    updateState((s) => ({
      ...s,
      settings: { ...s.settings, lowEndTier: tierId },
      clientFeatures: { ...s.clientFeatures, resolutionScale: tier.resolutionScale },
      profiles: s.profiles.map((p) =>
        p.id === activeProfile.id
          ? {
              ...p,
              ramMB: tier.ramMB,
              renderDistance: tier.renderDistance,
              renderer: p.edition === 'rust' || p.edition === 'native' ? 'vulkan' : tier.javaRenderer
            }
          : p
      )
    }));
  };

  const handleLaunch = async (server = null) => {
    const isRust = activeProfile.edition === 'rust' || activeProfile.edition === 'native' || activeProfile.loader === 'minia-rust';
    const optionsTxt = generateMobileOptionsTxt(state.settings.lowEndTier);
    const clientConfigTxt = generateMobileClientConfig(state.clientFeatures, state.settings.lowEndTier);
    const instanceMetaJson = JSON.stringify(
      {
        launcher: 'MINIA Launcher Mobile',
        profile: activeProfile,
        account: activeAccount,
        lowEndTier: state.settings.lowEndTier
      },
      null,
      2
    );
    const serversTxt = (state.servers || []).map((s) => `${s.name}|${s.address}:${s.port || 25565}`).join('\n');

    setLaunchSheet({
      title: `Preparing ${isRust ? 'MINIA Rust Edition' : 'Java Edition'}...`,
      ready: false,
      logs: [
        `[MINIA Mobile] Profile: ${activeProfile.name} (${activeProfile.version})`,
        `[MINIA Mobile] Account: ${activeAccount.username} (${activeAccount.uuid})`,
        `[MINIA Mobile] Tier: ${state.settings.lowEndTier.toUpperCase()} (${activeProfile.ramMB} MB RAM, ${activeProfile.renderDistance} chunks)`,
        server ? `[MINIA Mobile] Target Server: ${server.address}:${server.port || 25565}` : '[MINIA Mobile] Mode: Offline / Sandbox'
      ]
    });

    const cfgRes = await writeMobileConfigsNative({
      profileId: activeProfile.id,
      optionsTxt,
      clientConfigTxt,
      instanceMetaJson,
      serversTxt
    });

    let versionDetail = null;
    try {
      versionDetail = await fetchMojangVersionDetail(activeProfile.version);
      setLaunchSheet((prev) => ({
        ...prev,
        logs: [
          ...(prev?.logs || []),
          `[MINIA Engine] Verified Mojang manifest for ${versionDetail.id} (Java ${versionDetail.javaVersion}, ${versionDetail.librariesCount} libs)`
        ]
      }));
    } catch {
      setLaunchSheet((prev) => ({
        ...prev,
        logs: [
          ...(prev?.logs || []),
          `[MINIA Engine] Offline/Custom target ${activeProfile.version} — using cached instance profile`
        ]
      }));
    }

    if (isNativeAndroid() && versionDetail) {
      await prepareMobileInstanceNative({
        profileId: activeProfile.id,
        versionId: activeProfile.version,
        edition: activeProfile.edition,
        versionJson: versionDetail.rawJson,
        clientJarUrl: versionDetail.clientJarUrl
      });
    }

    const res = await launchMobileEngineNative({
      edition: activeProfile.edition,
      profile: activeProfile,
      account: activeAccount,
      serverAddress: server ? `${server.address}:${server.port || 25565}` : 'play.minemc.sbs'
    });

    setLaunchSheet((prev) => ({
      ...prev,
      ready: Boolean(res.launched),
      title: res.launched ? 'MINIA Game Launched' : 'Files Synced (Runtime Required)',
      logs: [
        ...(prev?.logs || []),
        `[MINIA Storage] Synced options.txt, minia-client.cfg & servers.txt -> ${res.instancePath || cfgRes.path}`,
        res.launched
          ? `[MINIA Launch] Handed off to Android runtime (${res.package || activeProfile.renderer})`
          : '[MINIA Info] Profile configs, mods & Mojang JAR queued/saved locally. Full 3D gameplay inside this APK requires a compiled ARM64 OpenJDK/LWJGL/Vulkan Android game runtime on your device.'
      ]
    }));
  };

  const bg = state.settings.backgroundImage || 'minemc-2.jpg';

  return (
    <div className="mobile-shell">
      {bg !== 'none' && (
        <div className="mobile-bg" style={{ backgroundImage: `url("./backgrounds/${bg}")` }} />
      )}
      <div className="mobile-scrim" />

      {/* Studio Top Bar */}
      <header className="mobile-topbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <img src="./minia-logo.png" alt="MINIA" style={{ width: 28, height: 28, borderRadius: 7 }} />
          <div>
            <div style={{ fontWeight: 800, fontSize: 15, letterSpacing: '-0.02em', lineHeight: 1.1 }}>
              MINIA Launcher
            </div>
            <div style={{ fontSize: 11, color: 'var(--accent-bright)', fontWeight: 600 }}>
              {activeProfile?.edition === 'rust' || activeProfile?.edition === 'native' ? 'Rust Edition' : 'Java Edition'} • Mobile
            </div>
          </div>
        </div>
        <span className="pill-m pill-m-accent">{activeAccount?.username}</span>
      </header>

      {/* Main Scrollable Content */}
      <main className="mobile-content">
        {tab === 'home' && (
          <MobileHomePage
            state={state}
            activeProfile={activeProfile}
            activeAccount={activeAccount}
            deviceInfo={deviceInfo}
            onSelectProfile={handleSelectProfile}
            onUpdateProfile={handleUpdateProfile}
            onLaunch={handleLaunch}
            onNavigate={setTab}
            notify={notify}
          />
        )}

        {tab === 'mods' && (
          <MobileModsPage
            state={state}
            activeProfile={activeProfile}
            onAddInstalledItem={(item) =>
              updateState((s) => ({
                ...s,
                installedItems: [item, ...(s.installedItems || []).filter((x) => x.id !== item.id)]
              }))
            }
            onRemoveInstalledItem={(id) =>
              updateState((s) => ({
                ...s,
                installedItems: (s.installedItems || []).filter((x) => x.id !== id)
              }))
            }
            notify={notify}
          />
        )}

        {tab === 'fps' && (
          <MobileFpsPage
            state={state}
            activeProfile={activeProfile}
            deviceInfo={deviceInfo}
            onSelectTier={handleSelectTier}
            onUpdateProfile={handleUpdateProfile}
            notify={notify}
          />
        )}

        {tab === 'client' && (
          <MobileClientPage
            state={state}
            onUpdateClientFeatures={(patch) =>
              updateState((s) => ({ ...s, clientFeatures: { ...s.clientFeatures, ...patch } }))
            }
            notify={notify}
          />
        )}

        {tab === 'account' && (
          <MobileAccountPage
            state={state}
            activeAccount={activeAccount}
            onAddAccount={({ username, skinPreset, customSkinDataUrl }) => {
              const clean = String(username || '').trim().slice(0, 16);
              if (!/^[a-zA-Z0-9_]{2,16}$/.test(clean)) {
                throw new Error('Username must be 2-16 chars (letters, numbers, underscore).');
              }
              const acc = {
                id: `acc-${Date.now()}`,
                username: clean,
                uuid: generateOfflineUUID(clean),
                skinPreset,
                customSkinDataUrl
              };
              updateState((s) => ({
                ...s,
                accounts: [...s.accounts, acc],
                activeAccountId: acc.id
              }));
            }}
            onSelectAccount={(id) => updateState((s) => ({ ...s, activeAccountId: id }))}
            onDeleteAccount={(id) =>
              updateState((s) => {
                if (s.accounts.length <= 1) return s;
                const accounts = s.accounts.filter((a) => a.id !== id);
                return {
                  ...s,
                  accounts,
                  activeAccountId: s.activeAccountId === id ? accounts[0].id : s.activeAccountId
                };
              })
            }
            onAddServer={(srv) =>
              updateState((s) => ({
                ...s,
                servers: [...s.servers, { id: `srv-${Date.now()}`, ...srv, partner: false }]
              }))
            }
            onDeleteServer={(id) =>
              updateState((s) => ({ ...s, servers: s.servers.filter((srv) => srv.id !== id) }))
            }
            onUpdateSettings={(patch) =>
              updateState((s) => ({ ...s, settings: { ...s.settings, ...patch } }))
            }
            notify={notify}
          />
        )}
      </main>

      {/* Bottom Tab Bar */}
      <nav className="mobile-bottom-nav">
        {NAV_TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button key={t.id} className={`tab-btn ${active ? 'active' : ''}`} onClick={() => setTab(t.id)}>
              <Icon size={18} />
              <span>{t.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Launch / Instance Prep Sheet */}
      {launchSheet && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 50,
            background: 'rgba(0,0,0,0.78)',
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'center'
          }}
        >
          <div
            className="m-card m-card-accent"
            style={{
              width: '100%',
              maxWidth: 560,
              borderRadius: '18px 18px 0 0',
              background: '#0b1018',
              paddingBottom: 'max(34px, calc(env(safe-area-inset-bottom) + 24px))'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <span style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 7, fontSize: 14 }}>
                {launchSheet.ready ? (
                  <CheckCircle2 size={16} style={{ color: 'var(--accent-bright)' }} />
                ) : (
                  <Terminal size={15} style={{ color: 'var(--accent-bright)' }} />
                )}
                {launchSheet.title}
              </span>
              <button className="btn-m" style={{ padding: 6 }} onClick={() => setLaunchSheet(null)}>
                <X size={15} />
              </button>
            </div>
            <div className="font-mono" style={{ fontSize: 11, color: '#cbd5e1', background: '#06090e', padding: 11, borderRadius: 10, maxHeight: 210, overflowY: 'auto', lineHeight: 1.55 }}>
              {launchSheet.logs.map((l, i) => <div key={i}>{l}</div>)}
            </div>
            <button className="btn-play-mobile" style={{ marginTop: 11, padding: 12 }} onClick={() => setLaunchSheet(null)}>
              Done
            </button>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div
          style={{
            position: 'fixed',
            bottom: 76,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 60,
            background: '#0f1722',
            border: `1px solid ${toast.type === 'error' ? '#ef4444' : 'var(--accent)'}`,
            color: toast.type === 'error' ? '#fca5a5' : 'var(--accent-bright)',
            padding: '9px 15px',
            borderRadius: 10,
            fontSize: 12.5,
            fontWeight: 600,
            maxWidth: '90%'
          }}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
