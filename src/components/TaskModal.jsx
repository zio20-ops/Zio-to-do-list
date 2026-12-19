import { useState } from 'react';
import { Plus, Save, X } from 'lucide-react';

function formatISOToDisplay(isoDate) {
  if (!isoDate) return '';
  const [y, m, d] = isoDate.split('-');
  return `${Number(d)}/${Number(m)}/${y}`;
}

export default function TaskModal({ initialTask, nextCode, onSave, onClose }) {
  const isEditing = Boolean(initialTask);
  const [subject, setSubject] = useState(initialTask?.subject ?? '');
  const [code, setCode] = useState(initialTask?.code ?? nextCode);
  const [durationDays, setDurationDays] = useState(
    initialTask?.durationDays ?? 2
  );
  const [finalDateISO, setFinalDateISO] = useState(
    initialTask?.finalDateISO ?? '2027-01-20'
  );
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    const cleanSubject = subject.trim();
    const cleanCode = code.trim() || nextCode;
    const daysNum = Math.max(1, Number(durationDays) || 1);

    if (!cleanSubject) {
      setError('Subject or task name is required.');
      return;
    }
    if (!finalDateISO) {
      setError('Target date is required.');
      return;
    }

    onSave({
      id: initialTask?.id,
      code: cleanCode.toUpperCase(),
      subject: cleanSubject,
      durationDays: daysNum,
      durationLabel: `${daysNum} ${daysNum === 1 ? 'Day' : 'Days'}`,
      finalDateISO,
      finalDateRaw: formatISOToDisplay(finalDateISO),
    });
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-card">
        <div className="modal-header">
          <span className="panel-title">
            {isEditing ? 'EDIT TASK / SUBJECT' : 'ADD NEW TASK / SUBJECT'}
          </span>
          <button
            type="button"
            className="btn-mini"
            onClick={onClose}
            aria-label="Close modal"
          >
            <X size={13} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="modal-form">
          <div className="modal-row-2">
            <label className="field-label">
              <span>CODE</span>
              <input
                type="text"
                className="modal-input"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="CS-07"
                maxLength={12}
              />
            </label>

            <label className="field-label">
              <span>STUDY DAYS</span>
              <input
                type="number"
                min={1}
                max={60}
                className="modal-input"
                value={durationDays}
                onChange={(e) => setDurationDays(e.target.value)}
              />
            </label>
          </div>

          <label className="field-label">
            <span>SUBJECT / TASK TITLE</span>
            <input
              type="text"
              className="modal-input"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g. Operating Systems"
              autoFocus
            />
          </label>

          <label className="field-label">
            <span>FINAL DATE</span>
            <input
              type="date"
              className="modal-input"
              value={finalDateISO}
              onChange={(e) => setFinalDateISO(e.target.value)}
            />
          </label>

          {error && <div className="auth-error">{error}</div>}

          <div className="modal-actions">
            <button type="button" className="btn-mini" onClick={onClose}>
              CANCEL
            </button>
            <button type="submit" className="btn-submit done">
              {isEditing ? <Save size={14} /> : <Plus size={14} />}
              {isEditing ? 'SAVE CHANGES' : 'ADD TO SCHEDULE'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
