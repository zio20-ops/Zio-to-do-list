import { useState } from 'react';
import { Bell, BellRing, Plus, Trash2, Volume2 } from 'lucide-react';
import { ALARM_SOUNDS, playAlarmOnce } from '../utils/alarmAudio';

function getTodayDateString() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getDefaultTimeString() {
  const soon = new Date(Date.now() + 10 * 60 * 1000);
  const hh = String(soon.getHours()).padStart(2, '0');
  const mm = String(soon.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export default function ReminderPanel({
  subjects,
  reminders,
  onAddReminder,
  onDeleteReminder,
}) {
  const [title, setTitle] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [date, setDate] = useState(getTodayDateString);
  const [time, setTime] = useState(getDefaultTimeString);
  const [soundId, setSoundId] = useState('pulse');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!date || !time) return;

    const linkedSubject = subjects.find((s) => s.id === subjectId);
    const cleanTitle =
      title.trim() ||
      (linkedSubject ? `Study: ${linkedSubject.subject}` : 'Study Reminder');

    const triggerAt = new Date(`${date}T${time}:00`).getTime();
    if (Number.isNaN(triggerAt)) return;

    onAddReminder({
      id: `rem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: cleanTitle,
      subjectName: linkedSubject?.subject || 'General',
      date,
      time,
      triggerAt,
      soundId,
      triggered: false,
      dismissed: false,
    });

    setTitle('');
  };

  return (
    <section className="panel">
      <div className="panel-header">
        <div className="panel-title">
          <Bell size={14} />
          <span>REMINDER & ALARM ({reminders.length})</span>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="reminder-form">
        <input
          type="text"
          className="modal-input"
          placeholder="Reminder label (e.g. Review Ch. 3)"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />

        <div className="modal-row-2">
          <input
            type="date"
            className="modal-input"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            required
          />
          <input
            type="time"
            className="modal-input"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            required
          />
        </div>

        <div className="modal-row-2">
          <select
            className="modal-input"
            value={subjectId}
            onChange={(e) => setSubjectId(e.target.value)}
            aria-label="Link reminder to subject"
          >
            <option value="">General Reminder</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.code} — {s.subject}
              </option>
            ))}
          </select>

          <div style={{ display: 'flex', gap: '6px' }}>
            <select
              className="modal-input"
              value={soundId}
              onChange={(e) => setSoundId(e.target.value)}
              aria-label="Alarm sound"
            >
              {ALARM_SOUNDS.map((snd) => (
                <option key={snd.id} value={snd.id}>
                  {snd.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="btn-mini"
              title="Preview alarm sound"
              onClick={() => playAlarmOnce(soundId)}
            >
              <Volume2 size={13} />
            </button>
          </div>
        </div>

        <button type="submit" className="btn-submit" style={{ width: '100%', justifyContent: 'center' }}>
          <Plus size={13} />
          SET ALARM REMINDER
        </button>
      </form>

      <div className="reminder-list">
        {reminders.length === 0 ? (
          <div className="ledger-empty">
            No reminders scheduled. Pick a date, time, and alarm sound above.
          </div>
        ) : (
          reminders.map((rem) => {
            const soundLabel =
              ALARM_SOUNDS.find((s) => s.id === rem.soundId)?.label || 'Pulse';
            return (
              <div
                key={rem.id}
                className={`reminder-item ${rem.dismissed ? 'dismissed' : ''}`}
              >
                <div className="reminder-main">
                  <div className="reminder-title">
                    <BellRing size={12} />
                    <span>{rem.title}</span>
                  </div>
                  <div className="reminder-meta">
                    {rem.date} · {rem.time} · {soundLabel}
                    {rem.dismissed ? ' · DISMISSED' : rem.triggered ? ' · RINGING' : ''}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn-mini danger"
                  aria-label={`Delete reminder ${rem.title}`}
                  onClick={() => onDeleteReminder(rem.id)}
                >
                  <Trash2 size={12} />
                </button>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
