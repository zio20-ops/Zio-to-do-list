import { useState } from 'react';
import { Upload, X } from 'lucide-react';

const CATEGORIES = ['Lecture', 'Problems', 'Answers', 'Exam / Quiz', 'Material'];

export default function FileUploaderModal({
  subjects,
  defaultSubjectId,
  onUploadFiles,
  onClose,
}) {
  const [targetSubjectId, setTargetSubjectId] = useState(
    defaultSubjectId || subjects[0]?.id || ''
  );
  const [category, setCategory] = useState('Lecture');
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!targetSubjectId) {
      setError('Please select a destination subject.');
      return;
    }
    if (selectedFiles.length === 0) {
      setError('Please choose at least one file to upload.');
      return;
    }

    setBusy(true);
    try {
      await onUploadFiles(targetSubjectId, category, selectedFiles);
      onClose();
    } catch {
      setError('Failed to save file(s) locally. Try a smaller file.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-card">
        <div className="modal-header">
          <span className="panel-title">
            <Upload size={14} />
            <span>UPLOAD FILES TO SUBJECT</span>
          </span>
          <button
            type="button"
            className="btn-mini"
            onClick={onClose}
            aria-label="Close upload modal"
          >
            <X size={13} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="modal-form">
          <label className="field-label">
            <span>DESTINATION SUBJECT / TASK</span>
            <select
              className="modal-input"
              value={targetSubjectId}
              onChange={(e) => setTargetSubjectId(e.target.value)}
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} — {s.subject}
                </option>
              ))}
            </select>
          </label>

          <label className="field-label">
            <span>FILE CATEGORY</span>
            <select
              className="modal-input"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>

          <label className="field-label">
            <span>SELECT FILE(S)</span>
            <input
              type="file"
              multiple
              className="modal-input file-picker"
              onChange={(e) => setSelectedFiles(Array.from(e.target.files || []))}
            />
          </label>

          {selectedFiles.length > 0 && (
            <div className="upload-preview">
              {selectedFiles.length} file(s) selected:{' '}
              {selectedFiles.map((f) => f.name).join(', ')}
            </div>
          )}

          {error && <div className="auth-error">{error}</div>}

          <div className="modal-actions">
            <button type="button" className="btn-mini" onClick={onClose}>
              CANCEL
            </button>
            <button type="submit" className="btn-submit done" disabled={busy}>
              <Upload size={14} />
              {busy ? 'SAVING...' : 'UPLOAD & ATTACH'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
