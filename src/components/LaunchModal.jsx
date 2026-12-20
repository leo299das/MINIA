import React, { useEffect, useRef } from 'react';
import { X, Terminal, Square, AlertTriangle, CheckCircle2, Loader2 } from 'lucide-react';

export default function LaunchModal({
  open,
  onClose,
  progress,
  gameState,
  logs,
  crashHints,
  onKillGame
}) {
  const logEndRef = useRef(null);

  useEffect(() => {
    if (open && logEndRef.current) {
      logEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs, open]);

  if (!open) return null;

  const isStarting = gameState?.running && gameState?.starting;
  const isRunning = gameState?.running && !gameState?.starting;
  const pct = Math.max(0, Math.min(100, progress?.percent ?? 0));

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 60,
        background: 'rgba(3, 6, 10, 0.78)',
        backdropFilter: 'blur(10px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24
      }}
    >
      <div
        className="glass-card animate-page"
        style={{
          width: '100%',
          maxWidth: 780,
          maxHeight: '84vh',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          borderColor: 'var(--border-glow)'
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '14px 18px',
            borderBottom: '1px solid var(--border-subtle)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {isStarting ? (
              <Loader2 size={18} style={{ color: 'var(--accent-bright)', animation: 'spin 1s linear infinite' }} />
            ) : isRunning ? (
              <CheckCircle2 size={18} style={{ color: 'var(--accent-bright)' }} />
            ) : (
              <Terminal size={18} style={{ color: 'var(--text-muted)' }} />
            )}
            <span style={{ fontSize: 14, fontWeight: 700, color: '#fff' }}>
              {isStarting ? 'Preparing Launch' : isRunning ? 'Minecraft Active' : 'Game Console'}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {gameState?.running && (
              <button
                className="btn-secondary"
                onClick={onKillGame}
                style={{ borderColor: 'rgba(239,68,68,0.4)', color: '#fca5a5' }}
              >
                <Square size={13} /> Force Stop
              </button>
            )}
            <button className="win-btn" onClick={onClose}>
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Progress Bar */}
        <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--border-subtle)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginBottom: 7 }}>
            <span style={{ color: 'var(--text-main)' }}>
              {progress?.stage || (isRunning ? 'Game is running smoothly.' : 'Idle')}
            </span>
            <span className="font-mono" style={{ color: 'var(--accent-bright)' }}>
              {pct}%
            </span>
          </div>
          <div style={{ height: 8, borderRadius: 99, background: 'rgba(255,255,255,0.08)', overflow: 'hidden' }}>
            <div
              style={{
                width: `${pct}%`,
                height: '100%',
                background: 'linear-gradient(90deg, var(--accent-secondary), var(--accent-bright))',
                transition: 'width 0.25s ease'
              }}
            />
          </div>
        </div>

        {/* Crash Hints */}
        {crashHints?.length > 0 && (
          <div style={{ padding: '10px 18px', background: 'rgba(239, 68, 68, 0.12)', borderBottom: '1px solid rgba(239,68,68,0.25)' }}>
            {crashHints.map((h, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 12.5, marginBottom: 4 }}>
                <AlertTriangle size={15} style={{ color: '#fbbf24', flexShrink: 0, marginTop: 2 }} />
                <div>
                  <strong style={{ color: '#fca5a5' }}>{h.title}:</strong>{' '}
                  <span style={{ color: '#e2e8f0' }}>{h.detail}</span>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Live Logs */}
        <div
          className="font-mono"
          style={{
            flex: 1,
            overflowY: 'auto',
            padding: '12px 16px',
            background: 'rgba(4, 7, 11, 0.88)',
            fontSize: 11.5,
            lineHeight: 1.55,
            color: '#cbd5e1',
            userSelect: 'text'
          }}
        >
          {logs.length === 0 ? (
            <div style={{ color: 'var(--text-muted)' }}>Waiting for output...</div>
          ) : (
            logs.map((line, idx) => (
              <div
                key={idx}
                style={{
                  color: line.includes('[ERR]') || line.includes('ERROR')
                    ? '#f87171'
                    : line.startsWith('[MINIA')
                    ? 'var(--accent-bright)'
                    : '#cbd5e1'
                }}
              >
                {line}
              </div>
            ))
          )}
          <div ref={logEndRef} />
        </div>
      </div>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
