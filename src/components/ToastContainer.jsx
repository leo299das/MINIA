import React from 'react';
import { CheckCircle2, AlertCircle, Info } from 'lucide-react';

export default function ToastContainer({ toasts }) {
  if (!toasts.length) return null;

  return (
    <div
      style={{
        position: 'fixed',
        bottom: 20,
        right: 22,
        zIndex: 80,
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
        pointerEvents: 'none'
      }}
    >
      {toasts.map((t) => {
        const Icon = t.type === 'error' ? AlertCircle : t.type === 'info' ? Info : CheckCircle2;
        const color =
          t.type === 'error' ? '#f87171' : t.type === 'info' ? '#38bdf8' : 'var(--accent-bright)';
        return (
          <div
            key={t.id}
            className="glass-card animate-page"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '10px 14px',
              minWidth: 260,
              maxWidth: 400,
              borderColor: color,
              background: 'rgba(10, 14, 21, 0.92)'
            }}
          >
            <Icon size={16} style={{ color, flexShrink: 0 }} />
            <span style={{ fontSize: 13, color: '#f8fafc' }}>{t.message}</span>
          </div>
        );
      })}
    </div>
  );
}
