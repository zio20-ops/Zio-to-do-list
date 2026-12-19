import { useState } from 'react';
import { KeyRound, Lock, ShieldCheck, Terminal } from 'lucide-react';

export async function hashPassword(password) {
  if (window.crypto?.subtle) {
    const encoded = new TextEncoder().encode(password);
    const digest = await window.crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback deterministic hash if subtle crypto is unavailable
  let hash = 2166136261;
  for (let i = 0; i < password.length; i += 1) {
    hash ^= password.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `fnv-${(hash >>> 0).toString(16)}`;
}

export default function AuthGate({ hasPassword, onSetupPassword, onVerifyPassword }) {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!password.trim()) {
      setError('Password is required.');
      return;
    }

    if (!hasPassword) {
      if (password.length < 4) {
        setError('Use at least 4 characters.');
        return;
      }
      if (password !== confirm) {
        setError('Passwords do not match.');
        return;
      }
      setBusy(true);
      await onSetupPassword(password);
      setBusy(false);
      return;
    }

    setBusy(true);
    const ok = await onVerifyPassword(password);
    setBusy(false);
    if (!ok) {
      setError('Invalid password. Access denied.');
      setPassword('');
    }
  };

  return (
    <div className="auth-backdrop">
      <div className="auth-card">
        <div className="auth-header">
          <div className="hero-eyebrow">
            <Terminal size={14} />
            <span>CS // SECURITY PROTOCOL</span>
          </div>
          <h1 className="auth-title">
            {hasPassword ? 'TERMINAL LOCKED' : 'INITIALIZE ACCESS KEY'}
          </h1>
          <p className="auth-sub">
            {hasPassword
              ? 'Enter your password to unlock your study manifest, files, and reminders.'
              : 'Set a local password to protect your study manifest. Only someone with this password can open the workspace.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="auth-form">
          <label className="field-label">
            <span>{hasPassword ? 'ACCESS PASSWORD' : 'NEW PASSWORD'}</span>
            <div className="auth-input-wrap">
              <Lock size={14} className="auth-icon" />
              <input
                type="password"
                className="modal-input with-icon"
                placeholder="Enter password..."
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoFocus
              />
            </div>
          </label>

          {!hasPassword && (
            <label className="field-label">
              <span>CONFIRM PASSWORD</span>
              <div className="auth-input-wrap">
                <KeyRound size={14} className="auth-icon" />
                <input
                  type="password"
                  className="modal-input with-icon"
                  placeholder="Re-enter password..."
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                />
              </div>
            </label>
          )}

          {error && <div className="auth-error">{error}</div>}

          <button type="submit" className="btn-submit done auth-btn" disabled={busy}>
            <ShieldCheck size={15} />
            {busy
              ? 'VERIFYING...'
              : hasPassword
              ? 'UNLOCK WORKSPACE'
              : 'SET PASSWORD & ENTER'}
          </button>
        </form>
      </div>
    </div>
  );
}
