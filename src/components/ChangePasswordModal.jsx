import { useState } from 'react';
import { KeyRound, ShieldCheck, X } from 'lucide-react';
import { hashPassword } from './AuthGate';

export default function ChangePasswordModal({
  currentHash,
  onSaveNewPassword,
  onClose,
}) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!currentPassword.trim()) {
      setError('Enter your current password.');
      return;
    }

    setBusy(true);
    const enteredHash = await hashPassword(currentPassword);
    if (enteredHash !== currentHash) {
      setBusy(false);
      setError('Current password is incorrect.');
      return;
    }

    if (newPassword.length < 4) {
      setBusy(false);
      setError('New password must be at least 4 characters.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setBusy(false);
      setError('New passwords do not match.');
      return;
    }

    await onSaveNewPassword(newPassword);
    setBusy(false);
    onClose();
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-card">
        <div className="modal-header">
          <span className="panel-title">
            <KeyRound size={14} />
            <span>CHANGE ACCESS PASSWORD</span>
          </span>
          <button
            type="button"
            className="btn-mini"
            onClick={onClose}
            aria-label="Close password modal"
          >
            <X size={13} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="modal-form">
          <label className="field-label">
            <span>CURRENT PASSWORD</span>
            <input
              type="password"
              className="modal-input"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Enter current password..."
              autoFocus
            />
          </label>

          <label className="field-label">
            <span>NEW PASSWORD</span>
            <input
              type="password"
              className="modal-input"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="At least 4 characters..."
            />
          </label>

          <label className="field-label">
            <span>CONFIRM NEW PASSWORD</span>
            <input
              type="password"
              className="modal-input"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter new password..."
            />
          </label>

          {error && <div className="auth-error">{error}</div>}

          <div className="modal-actions">
            <button type="button" className="btn-mini" onClick={onClose}>
              CANCEL
            </button>
            <button type="submit" className="btn-submit done" disabled={busy}>
              <ShieldCheck size={14} />
              {busy ? 'UPDATING...' : 'UPDATE PASSWORD'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
