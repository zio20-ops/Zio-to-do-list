import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BellOff,
  BellRing,
  Calendar,
  Check,
  Clock,
  Download,
  ExternalLink,
  FolderOpen,
  KeyRound,
  Lock,
  Pencil,
  Plus,
  RotateCcw,
  Terminal,
  Trash2,
  Upload,
} from 'lucide-react';
import { INITIAL_SCHEDULE } from './data/schedule';
import { SUBJECT_FILES } from './data/subjectFiles';
import AuthGate, { hashPassword } from './components/AuthGate';
import TaskModal from './components/TaskModal';
import FileUploaderModal from './components/FileUploaderModal';
import ReminderPanel from './components/ReminderPanel';
import ChangePasswordModal from './components/ChangePasswordModal';
import {
  deleteUploadedFile,
  getAllUploadedFiles,
  openUploadedBlob,
  saveUploadedFile,
} from './utils/fileStore';
import { startAlarmLoop, stopAlarmLoop } from './utils/alarmAudio';

const STORAGE_KEYS = {
  items: 'cs_manifest_items_v1',
  ledger: 'cs_manifest_ledger_v1',
  studiedFiles: 'cs_manifest_studied_files_v1',
  reminders: 'cs_manifest_reminders_v1',
  pwHash: 'cs_manifest_pw_hash_v1',
  sessionUnlocked: 'cs_manifest_unlocked_v1',
};

function loadStored(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function saveStored(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

function getDaysUntil(isoDate) {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const [year, month, day] = isoDate.split('-').map(Number);
  const target = new Date(year, month - 1, day);
  return Math.round((target - today) / (1000 * 60 * 60 * 24));
}

function formatTimestamp(date = new Date()) {
  return date.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

function formatBytes(bytes) {
  if (!bytes) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

function createLedgerEntry(type, subject, detail) {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    type,
    subject,
    detail,
    timestamp: formatTimestamp(),
  };
}

export default function App() {
  const [pwHash, setPwHash] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.pwHash) || '';
    } catch {
      return '';
    }
  });
  const [isUnlocked, setIsUnlocked] = useState(() => {
    try {
      return sessionStorage.getItem(STORAGE_KEYS.sessionUnlocked) === 'true';
    } catch {
      return false;
    }
  });

  const [items, setItems] = useState(() =>
    loadStored(STORAGE_KEYS.items, INITIAL_SCHEDULE)
  );
  const [ledger, setLedger] = useState(() =>
    loadStored(STORAGE_KEYS.ledger, [])
  );
  const [studiedFiles, setStudiedFiles] = useState(() =>
    loadStored(STORAGE_KEYS.studiedFiles, {})
  );
  const [reminders, setReminders] = useState(() =>
    loadStored(STORAGE_KEYS.reminders, [])
  );
  const [uploadedFiles, setUploadedFiles] = useState([]);

  const [filter, setFilter] = useState('all');
  const [noteDrafts, setNoteDrafts] = useState({});
  const [openFilesFor, setOpenFilesFor] = useState({});
  const [fileCategory, setFileCategory] = useState({});
  const [fileSearch, setFileSearch] = useState({});
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmClearLog, setConfirmClearLog] = useState(false);
  const [confirmDeleteTaskId, setConfirmDeleteTaskId] = useState(null);

  const [taskModalState, setTaskModalState] = useState(null); // null | { mode: 'add' } | { mode: 'edit', task }
  const [uploaderModalSubject, setUploaderModalSubject] = useState(null); // null | string (subjectId)
  const [showChangePw, setShowChangePw] = useState(false);
  const [activeAlarm, setActiveAlarm] = useState(null);

  // Load uploaded files from IndexedDB
  useEffect(() => {
    if (!isUnlocked) return;
    getAllUploadedFiles()
      .then((list) => setUploadedFiles(list))
      .catch(() => {});
  }, [isUnlocked]);

  useEffect(() => {
    saveStored(STORAGE_KEYS.items, items);
  }, [items]);

  useEffect(() => {
    saveStored(STORAGE_KEYS.ledger, ledger);
  }, [ledger]);

  useEffect(() => {
    saveStored(STORAGE_KEYS.studiedFiles, studiedFiles);
  }, [studiedFiles]);

  useEffect(() => {
    saveStored(STORAGE_KEYS.reminders, reminders);
  }, [reminders]);

  useEffect(() => {
    if (!confirmReset) return;
    const timer = setTimeout(() => setConfirmReset(false), 3000);
    return () => clearTimeout(timer);
  }, [confirmReset]);

  useEffect(() => {
    if (!confirmClearLog) return;
    const timer = setTimeout(() => setConfirmClearLog(false), 3000);
    return () => clearTimeout(timer);
  }, [confirmClearLog]);

  useEffect(() => {
    if (!confirmDeleteTaskId) return;
    const timer = setTimeout(() => setConfirmDeleteTaskId(null), 3000);
    return () => clearTimeout(timer);
  }, [confirmDeleteTaskId]);

  // Check reminders every second when unlocked
  useEffect(() => {
    if (!isUnlocked) return undefined;
    const interval = setInterval(() => {
      const now = Date.now();
      setReminders((prev) => {
        const due = prev.find(
          (r) => !r.triggered && !r.dismissed && now >= r.triggerAt
        );
        if (!due) return prev;

        setActiveAlarm(due);
        startAlarmLoop(due.soundId);

        return prev.map((r) =>
          r.id === due.id ? { ...r, triggered: true } : r
        );
      });
    }, 1000);

    return () => {
      clearInterval(interval);
    };
  }, [isUnlocked]);

  const handleSetupPassword = async (password) => {
    const hash = await hashPassword(password);
    try {
      localStorage.setItem(STORAGE_KEYS.pwHash, hash);
      sessionStorage.setItem(STORAGE_KEYS.sessionUnlocked, 'true');
    } catch {
      // Ignore
    }
    setPwHash(hash);
    setIsUnlocked(true);
  };

  const handleUpdatePassword = async (newPassword) => {
    const hash = await hashPassword(newPassword);
    try {
      localStorage.setItem(STORAGE_KEYS.pwHash, hash);
    } catch {
      // Ignore
    }
    setPwHash(hash);
    appendLedger('task', 'SECURITY', 'Updated workspace access password');
  };

  const handleVerifyPassword = async (password) => {
    const hash = await hashPassword(password);
    if (hash === pwHash) {
      try {
        sessionStorage.setItem(STORAGE_KEYS.sessionUnlocked, 'true');
      } catch {
        // Ignore
      }
      setIsUnlocked(true);
      return true;
    }
    return false;
  };

  const handleLockWorkspace = () => {
    stopAlarmLoop();
    setActiveAlarm(null);
    try {
      sessionStorage.removeItem(STORAGE_KEYS.sessionUnlocked);
    } catch {
      // Ignore
    }
    setIsUnlocked(false);
  };

  const filesBySubject = useMemo(() => {
    const map = {};
    for (const item of items) {
      const base = SUBJECT_FILES[item.id] ?? [];
      const custom = uploadedFiles.filter((f) => f.subjectId === item.id);
      map[item.id] = [...custom, ...base];
    }
    return map;
  }, [items, uploadedFiles]);

  const stats = useMemo(() => {
    const total = items.length;
    const completed = items.filter((item) => item.done).length;
    const pendingItems = items
      .filter((item) => !item.done)
      .sort((a, b) => a.finalDateISO.localeCompare(b.finalDateISO));
    const nextExam = pendingItems.length > 0 ? pendingItems[0] : null;
    const nextExamDays = nextExam ? getDaysUntil(nextExam.finalDateISO) : null;
    const totalStudyDaysLeft = pendingItems.reduce(
      (sum, item) => sum + item.durationDays,
      0
    );
    const allFilesList = Object.values(filesBySubject).flat();
    const totalFiles = allFilesList.length;
    const studiedCount = allFilesList.filter((f) => studiedFiles[f.id]).length;

    return {
      total,
      completed,
      remaining: total - completed,
      percent: total > 0 ? Math.round((completed / total) * 100) : 0,
      nextExam,
      nextExamDays,
      totalStudyDaysLeft,
      totalFiles,
      studiedCount,
    };
  }, [items, filesBySubject, studiedFiles]);

  const filteredItems = useMemo(() => {
    if (filter === 'pending') return items.filter((item) => !item.done);
    if (filter === 'done') return items.filter((item) => item.done);
    return items;
  }, [items, filter]);

  const appendLedger = (type, subject, detail) => {
    setLedger((prev) => [createLedgerEntry(type, subject, detail), ...prev]);
  };

  const handleToggleDone = (id) => {
    const target = items.find((item) => item.id === id);
    if (!target) return;
    const nextDone = !target.done;

    setItems((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              done: nextDone,
              day1Done: nextDone ? true : item.day1Done,
              day2Done: nextDone ? true : item.day2Done,
            }
          : item
      )
    );

    appendLedger(
      nextDone ? 'completed' : 'reopened',
      target.subject,
      nextDone
        ? `Submitted as DONE (target ${target.finalDateRaw})`
        : `Reopened to PENDING queue`
    );
  };

  const handleToggleDay = (id, dayKey, dayLabel) => {
    const target = items.find((item) => item.id === id);
    if (!target) return;
    const nextVal = !target[dayKey];

    setItems((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, [dayKey]: nextVal } : item
      )
    );

    appendLedger(
      'checkpoint',
      target.subject,
      `${dayLabel} marked ${nextVal ? 'COMPLETE' : 'INCOMPLETE'}`
    );
  };

  const handleSaveNote = (e, id) => {
    e.preventDefault();
    const target = items.find((item) => item.id === id);
    if (!target) return;
    const draft = (noteDrafts[id] ?? target.note).trim();
    if (draft === target.note) return;

    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, note: draft } : item))
    );
    setNoteDrafts((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });

    appendLedger(
      'note',
      target.subject,
      draft ? `Saved note: "${draft}"` : 'Cleared subject note'
    );
  };

  const handleSaveTask = (taskData) => {
    if (taskData.id) {
      setItems((prev) =>
        prev.map((item) =>
          item.id === taskData.id
            ? {
                ...item,
                code: taskData.code,
                subject: taskData.subject,
                durationDays: taskData.durationDays,
                durationLabel: taskData.durationLabel,
                finalDateISO: taskData.finalDateISO,
                finalDateRaw: taskData.finalDateRaw,
              }
            : item
        )
      );
      appendLedger(
        'task',
        taskData.subject,
        `Updated task (${taskData.durationLabel}, due ${taskData.finalDateRaw})`
      );
    } else {
      const newTask = {
        id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        code: taskData.code,
        subject: taskData.subject,
        durationLabel: taskData.durationLabel,
        durationDays: taskData.durationDays,
        finalDateRaw: taskData.finalDateRaw,
        finalDateISO: taskData.finalDateISO,
        done: false,
        day1Done: false,
        day2Done: false,
        note: '',
      };
      setItems((prev) => [...prev, newTask]);
      appendLedger(
        'task',
        newTask.subject,
        `Added new task (${newTask.durationLabel}, due ${newTask.finalDateRaw})`
      );
    }
    setTaskModalState(null);
  };

  const handleDeleteTask = async (item) => {
    if (confirmDeleteTaskId !== item.id) {
      setConfirmDeleteTaskId(item.id);
      return;
    }
    setConfirmDeleteTaskId(null);

    const attachedUploads = uploadedFiles.filter((f) => f.subjectId === item.id);
    for (const f of attachedUploads) {
      await deleteUploadedFile(f.id).catch(() => {});
    }
    setUploadedFiles((prev) => prev.filter((f) => f.subjectId !== item.id));
    setItems((prev) => prev.filter((t) => t.id !== item.id));

    appendLedger('task', item.subject, `Deleted task ${item.code}`);
  };

  const handleUploadFiles = async (subjectId, category, fileList) => {
    const targetSubject = items.find((i) => i.id === subjectId);
    const saved = [];
    for (const file of fileList) {
      const record = await saveUploadedFile({ subjectId, file, category });
      saved.push(record);
    }
    setUploadedFiles((prev) => [...saved, ...prev]);
    setOpenFilesFor((prev) => ({ ...prev, [subjectId]: true }));
    appendLedger(
      'file',
      targetSubject?.subject || subjectId,
      `Uploaded ${saved.length} file(s): ${saved.map((s) => s.name).join(', ')}`
    );
  };

  const handleDeleteUploadedFile = async (subjectName, file) => {
    await deleteUploadedFile(file.id).catch(() => {});
    setUploadedFiles((prev) => prev.filter((f) => f.id !== file.id));
    appendLedger('file', subjectName, `Removed uploaded file: ${file.name}`);
  };

  const handleToggleFileStudied = (subjectName, file) => {
    const nextVal = !studiedFiles[file.id];
    setStudiedFiles((prev) => ({
      ...prev,
      [file.id]: nextVal,
    }));
    appendLedger(
      'file',
      subjectName,
      `${nextVal ? 'Studied' : 'Unchecked'} file: ${file.name}`
    );
  };

  const handleAddReminder = (rem) => {
    setReminders((prev) => [rem, ...prev]);
    appendLedger(
      'alarm',
      rem.subjectName,
      `Set alarm "${rem.title}" for ${rem.date} at ${rem.time}`
    );
  };

  const handleDeleteReminder = (id) => {
    const target = reminders.find((r) => r.id === id);
    if (activeAlarm?.id === id) {
      stopAlarmLoop();
      setActiveAlarm(null);
    }
    setReminders((prev) => prev.filter((r) => r.id !== id));
    if (target) {
      appendLedger('alarm', target.subjectName, `Deleted alarm "${target.title}"`);
    }
  };

  const handleDismissAlarm = () => {
    if (!activeAlarm) return;
    stopAlarmLoop();
    setReminders((prev) =>
      prev.map((r) =>
        r.id === activeAlarm.id ? { ...r, dismissed: true } : r
      )
    );
    appendLedger(
      'alarm',
      activeAlarm.subjectName,
      `Dismissed alarm "${activeAlarm.title}"`
    );
    setActiveAlarm(null);
  };

  const handleSnoozeAlarm = () => {
    if (!activeAlarm) return;
    stopAlarmLoop();
    const snoozeTarget = Date.now() + 5 * 60 * 1000;
    const d = new Date(snoozeTarget);
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');

    setReminders((prev) =>
      prev.map((r) =>
        r.id === activeAlarm.id
          ? { ...r, triggerAt: snoozeTarget, time: `${hh}:${mm}`, triggered: false }
          : r
      )
    );
    appendLedger(
      'alarm',
      activeAlarm.subjectName,
      `Snoozed alarm "${activeAlarm.title}" (+5 min to ${hh}:${mm})`
    );
    setActiveAlarm(null);
  };

  const handleExportLog = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      progress: `${stats.completed}/${stats.total}`,
      filesStudied: `${stats.studiedCount}/${stats.totalFiles}`,
      schedule: items,
      studiedFiles,
      reminders,
      actionHistory: ledger,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'cs-exam-manifest-log.json';
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleResetAll = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      return;
    }
    setConfirmReset(false);
    setItems(INITIAL_SCHEDULE);
    setStudiedFiles({});
    setNoteDrafts({});
    setLedger([
      createLedgerEntry(
        'reopened',
        'SYSTEM',
        'Reset all 6 subjects and file checkboxes to initial state'
      ),
    ]);
  };

  const handleClearLog = () => {
    if (!confirmClearLog) {
      setConfirmClearLog(true);
      return;
    }
    setConfirmClearLog(false);
    setLedger([]);
  };

  if (!isUnlocked) {
    return (
      <AuthGate
        hasPassword={Boolean(pwHash)}
        onSetupPassword={handleSetupPassword}
        onVerifyPassword={handleVerifyPassword}
      />
    );
  }

  return (
    <div className="app-shell">
      {/* Top Telemetry Bar */}
      <header className="telemetry-strip">
        <div className="telemetry-group">
          <span>
            <span className="telemetry-dot" />
            SYSTEM // <span className="telemetry-kbd">PROTECTED & SYNCED</span>
          </span>
          <span>
            ALLOCATED STUDY:{' '}
            <span className="telemetry-kbd">{stats.totalStudyDaysLeft} DAYS LEFT</span>
          </span>
        </div>
        <div className="telemetry-group">
          <span>
            FILES STUDIED:{' '}
            <span className="telemetry-kbd">
              {stats.studiedCount} / {stats.totalFiles}
            </span>
          </span>
          <span>
            ACTIONS LOGGED:{' '}
            <span className="telemetry-kbd">{ledger.length}</span>
          </span>
          <button
            type="button"
            className="btn-mini"
            onClick={() => setShowChangePw(true)}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}
          >
            <KeyRound size={11} />
            CHANGE PASSWORD
          </button>
          <button
            type="button"
            className="btn-mini"
            onClick={handleLockWorkspace}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}
          >
            <Lock size={11} />
            LOCK
          </button>
        </div>
      </header>

      {/* Active Ringing Alarm Banner */}
      {activeAlarm && (
        <div className="alarm-banner" role="alert">
          <div className="alarm-banner-info">
            <BellRing size={22} color="var(--accent-amber)" />
            <div>
              <div className="alarm-banner-title">
                ALARM TRIGGERED // {activeAlarm.title}
              </div>
              <div className="alarm-banner-sub">
                {activeAlarm.subjectName} · Scheduled {activeAlarm.date} at{' '}
                {activeAlarm.time}
              </div>
            </div>
          </div>
          <div className="alarm-banner-actions">
            <button type="button" className="btn-mini" onClick={handleSnoozeAlarm}>
              SNOOZE +5M
            </button>
            <button
              type="button"
              className="btn-submit done"
              onClick={handleDismissAlarm}
            >
              <BellOff size={14} />
              DISMISS ALARM
            </button>
          </div>
        </div>
      )}

      {/* Hero Mission Grid */}
      <section className="hero-grid">
        <div className="hero-left">
          <div>
            <div className="hero-eyebrow">
              <Terminal size={14} />
              <span>
                SEMESTER EXAM MANIFEST // {String(items.length).padStart(2, '0')}{' '}
                SUBJECTS
              </span>
            </div>
            <h1 className="hero-title">
              FINAL SPRINT
              <br />
              TO-DO TERMINAL
            </h1>
            <p className="hero-subtitle">
              Track your study blocks, manage tasks, upload study files, set
              alarms, and log every action locally behind a password gate.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn-submit done"
              onClick={() => setTaskModalState({ mode: 'add' })}
            >
              <Plus size={14} />
              ADD TASK
            </button>
            <button
              type="button"
              className="btn-submit"
              onClick={() => setUploaderModalSubject(items[0]?.id || '')}
            >
              <Upload size={14} />
              UPLOAD FILE
            </button>
            <button
              type="button"
              className="btn-mini"
              onClick={handleExportLog}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
            >
              <Download size={12} />
              Export JSON Log
            </button>
            <button
              type="button"
              className="btn-mini danger"
              onClick={handleResetAll}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
            >
              <RotateCcw size={12} />
              {confirmReset ? 'Confirm Reset?' : 'Reset Schedule'}
            </button>
          </div>
        </div>

        <div className="hero-right">
          <div className="stat-block">
            <div className="stat-label">
              <span>COMPLETION RATIO</span>
              <span>
                {stats.completed} / {stats.total} SUBJECTS
              </span>
            </div>
            <div className="stat-value-row">
              <div className="stat-big lime">{stats.percent}%</div>
              <span
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: '12px',
                  color: 'var(--ink-secondary)',
                }}
              >
                {stats.remaining} REMAINING
              </span>
            </div>
            <div
              className="led-bar"
              style={{
                gridTemplateColumns: `repeat(${Math.max(1, items.length)}, 1fr)`,
              }}
              aria-label="Completion segments"
            >
              {items.map((item) => (
                <div
                  key={item.id}
                  className={`led-cell ${item.done ? 'active' : ''}`}
                  title={`${item.subject}: ${item.done ? 'Done' : 'Pending'}`}
                />
              ))}
            </div>
          </div>

          <div className="stat-block">
            <div className="stat-label">
              <span>NEXT PRIORITY TARGET</span>
              <span>{stats.nextExam ? stats.nextExam.finalDateRaw : 'ALL CLEAR'}</span>
            </div>
            <div className="stat-value-row">
              <div className="stat-big amber">
                {stats.nextExam
                  ? stats.nextExamDays >= 0
                    ? `T-${stats.nextExamDays}D`
                    : `OVERDUE`
                  : 'DONE'}
              </div>
              <span
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: '12px',
                  color: 'var(--ink-primary)',
                  textAlign: 'right',
                }}
              >
                {stats.nextExam ? stats.nextExam.subject : 'All exams submitted'}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Main Workspace */}
      <main className="workspace-grid">
        {/* Left: Subject Checklist */}
        <section className="panel">
          <div className="panel-header">
            <div className="panel-title">
              <Calendar size={14} />
              <span>SUBJECT QUEUE ({filteredItems.length})</span>
            </div>
            <div className="filter-tabs" role="tablist" aria-label="Filter subjects">
              {[
                { id: 'all', label: `ALL (${items.length})` },
                { id: 'pending', label: `PENDING (${stats.remaining})` },
                { id: 'done', label: `DONE (${stats.completed})` },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={filter === tab.id}
                  className={`filter-tab ${filter === tab.id ? 'active' : ''}`}
                  onClick={() => setFilter(tab.id)}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="subject-list">
            {filteredItems.length === 0 ? (
              <div className="ledger-empty">
                No subjects match this filter.
              </div>
            ) : (
              filteredItems.map((item) => {
                const daysLeft = getDaysUntil(item.finalDateISO);
                const isUrgent = !item.done && daysLeft >= 0 && daysLeft <= 14;
                const isOverdue = !item.done && daysLeft < 0;
                const draftValue = noteDrafts[item.id] ?? item.note;
                const noteDirty = draftValue.trim() !== item.note;
                const subjectFiles = filesBySubject[item.id] ?? [];
                const studiedInSubject = subjectFiles.filter(
                  (f) => studiedFiles[f.id]
                ).length;
                const isFilesOpen = Boolean(openFilesFor[item.id]);
                const activeCat = fileCategory[item.id] ?? 'ALL';
                const searchQuery = (fileSearch[item.id] ?? '')
                  .trim()
                  .toLowerCase();
                const categories = [
                  'ALL',
                  ...Array.from(new Set(subjectFiles.map((f) => f.category))),
                ];
                const visibleFiles = subjectFiles.filter((f) => {
                  const catMatch =
                    activeCat === 'ALL' || f.category === activeCat;
                  const searchMatch =
                    !searchQuery || f.name.toLowerCase().includes(searchQuery);
                  return catMatch && searchMatch;
                });

                return (
                  <article
                    key={item.id}
                    className={`subject-card ${item.done ? 'is-done' : ''}`}
                  >
                    <div className="subject-top">
                      <div className="subject-index">{item.code}</div>

                      <div className="subject-main">
                        <div className="subject-name-row">
                          <h2 className="subject-name">{item.subject}</h2>
                          <span className="badge badge-duration">
                            {item.durationLabel}
                          </span>
                          {item.done && (
                            <span className="badge badge-done">SUBMITTED DONE</span>
                          )}
                          {isUrgent && (
                            <span className="badge badge-urgent">
                              DUE IN {daysLeft}D
                            </span>
                          )}
                          {isOverdue && (
                            <span className="badge badge-overdue">
                              OVERDUE {Math.abs(daysLeft)}D
                            </span>
                          )}
                        </div>

                        <div className="subject-meta">
                          <span>
                            <Calendar size={13} />
                            Final Date: {item.finalDateRaw}
                          </span>
                          <span>
                            <Clock size={13} />
                            {daysLeft >= 0
                              ? `${daysLeft} days remaining`
                              : `${Math.abs(daysLeft)} days past`}
                          </span>
                        </div>
                      </div>

                      <div className="subject-actions-right">
                        <button
                          type="button"
                          className="btn-mini"
                          title={`Edit ${item.subject}`}
                          aria-label={`Edit ${item.subject}`}
                          onClick={() =>
                            setTaskModalState({ mode: 'edit', task: item })
                          }
                        >
                          <Pencil size={12} />
                        </button>
                        <button
                          type="button"
                          className="btn-mini danger"
                          title={`Delete ${item.subject}`}
                          aria-label={`Delete ${item.subject}`}
                          onClick={() => handleDeleteTask(item)}
                        >
                          {confirmDeleteTaskId === item.id ? (
                            'CONFIRM?'
                          ) : (
                            <Trash2 size={12} />
                          )}
                        </button>
                        <button
                          type="button"
                          aria-pressed={item.done}
                          className={`btn-submit ${item.done ? 'done' : ''}`}
                          onClick={() => handleToggleDone(item.id)}
                        >
                          <Check size={14} />
                          {item.done ? 'DONE ✓' : 'SUBMIT DONE'}
                        </button>
                      </div>
                    </div>

                    <div className="subject-controls">
                      <div className="day-checks">
                        <button
                          type="button"
                          aria-pressed={item.day1Done}
                          className={`day-chip ${item.day1Done ? 'checked' : ''}`}
                          onClick={() =>
                            handleToggleDay(item.id, 'day1Done', 'Day 1')
                          }
                        >
                          <Check size={12} />
                          DAY 1 STUDY
                        </button>
                        <button
                          type="button"
                          aria-pressed={item.day2Done}
                          className={`day-chip ${item.day2Done ? 'checked' : ''}`}
                          onClick={() =>
                            handleToggleDay(item.id, 'day2Done', 'Day 2')
                          }
                        >
                          <Check size={12} />
                          DAY 2 REVIEW
                        </button>
                        <button
                          type="button"
                          aria-expanded={isFilesOpen}
                          className={`btn-files ${isFilesOpen ? 'open' : ''}`}
                          onClick={() =>
                            setOpenFilesFor((prev) => ({
                              ...prev,
                              [item.id]: !prev[item.id],
                            }))
                          }
                        >
                          <FolderOpen size={12} />
                          FILES ({studiedInSubject}/{subjectFiles.length})
                        </button>
                      </div>

                      <form
                        className="note-form"
                        onSubmit={(e) => handleSaveNote(e, item.id)}
                      >
                        <input
                          type="text"
                          className="note-input"
                          placeholder="Add topic or chapter note..."
                          value={draftValue}
                          onChange={(e) =>
                            setNoteDrafts((prev) => ({
                              ...prev,
                              [item.id]: e.target.value,
                            }))
                          }
                        />
                        <button
                          type="submit"
                          className="btn-mini"
                          disabled={!noteDirty}
                        >
                          {noteDirty ? 'SAVE' : 'SAVED'}
                        </button>
                      </form>
                    </div>

                    {isFilesOpen && (
                      <div className="files-drawer">
                        <div className="files-toolbar">
                          <div className="files-cats">
                            {categories.map((cat) => (
                              <button
                                key={cat}
                                type="button"
                                className={`cat-pill ${
                                  activeCat === cat ? 'active' : ''
                                }`}
                                onClick={() =>
                                  setFileCategory((prev) => ({
                                    ...prev,
                                    [item.id]: cat,
                                  }))
                                }
                              >
                                {cat}
                              </button>
                            ))}
                          </div>
                          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                            {subjectFiles.length > 6 && (
                              <input
                                type="text"
                                className="files-search"
                                placeholder="Filter files..."
                                value={fileSearch[item.id] ?? ''}
                                onChange={(e) =>
                                  setFileSearch((prev) => ({
                                    ...prev,
                                    [item.id]: e.target.value,
                                  }))
                                }
                              />
                            )}
                            <button
                              type="button"
                              className="btn-mini"
                              onClick={() => setUploaderModalSubject(item.id)}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '5px',
                              }}
                            >
                              <Upload size={11} />
                              UPLOAD HERE
                            </button>
                          </div>
                        </div>

                        <div className="files-list">
                          {visibleFiles.length === 0 ? (
                            <div className="ledger-empty">
                              No files yet. Click UPLOAD HERE to attach files to{' '}
                              {item.subject}.
                            </div>
                          ) : (
                            visibleFiles.map((file) => {
                              const isStudied = Boolean(studiedFiles[file.id]);
                              return (
                                <div
                                  key={file.id}
                                  className={`file-row ${
                                    isStudied ? 'studied' : ''
                                  }`}
                                >
                                  <button
                                    type="button"
                                    aria-pressed={isStudied}
                                    aria-label={`Mark ${file.name} as studied`}
                                    className={`file-check ${
                                      isStudied ? 'checked' : ''
                                    }`}
                                    onClick={() =>
                                      handleToggleFileStudied(
                                        item.subject,
                                        file
                                      )
                                    }
                                  >
                                    <Check size={12} />
                                  </button>

                                  <div className="file-info">
                                    <span className="file-ext">{file.ext}</span>
                                    <span className="file-cat">
                                      {file.category}
                                    </span>
                                    {file.uploaded && (
                                      <span className="file-badge-uploaded">
                                        UPLOADED
                                      </span>
                                    )}
                                    <span className="file-name">
                                      {file.name}
                                    </span>
                                    <span className="file-size">
                                      {formatBytes(file.sizeBytes)}
                                    </span>
                                  </div>

                                  <div className="file-actions">
                                    {file.uploaded ? (
                                      <>
                                        <button
                                          type="button"
                                          className="file-open"
                                          onClick={() => openUploadedBlob(file)}
                                        >
                                          <ExternalLink size={11} />
                                          OPEN
                                        </button>
                                        <button
                                          type="button"
                                          className="btn-mini danger"
                                          aria-label={`Delete ${file.name}`}
                                          onClick={() =>
                                            handleDeleteUploadedFile(
                                              item.subject,
                                              file
                                            )
                                          }
                                        >
                                          <Trash2 size={11} />
                                        </button>
                                      </>
                                    ) : (
                                      <a
                                        href={file.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="file-open"
                                      >
                                        <ExternalLink size={11} />
                                        OPEN
                                      </a>
                                    )}
                                  </div>
                                </div>
                              );
                            })
                          )}
                        </div>
                      </div>
                    )}
                  </article>
                );
              })
            )}
          </div>
        </section>

        {/* Right: Reminder & Alarm, Timeline Radar & Persistent Action Ledger */}
        <aside className="rail-stack">
          <ReminderPanel
            subjects={items}
            reminders={reminders}
            onAddReminder={handleAddReminder}
            onDeleteReminder={handleDeleteReminder}
          />

          <section className="panel">
            <div className="panel-header">
              <div className="panel-title">
                <Clock size={14} />
                <span>EXAM TIMELINE RADAR</span>
              </div>
            </div>
            <div className="timeline-list">
              {items.map((item) => {
                const daysLeft = getDaysUntil(item.finalDateISO);
                const progressWidth = item.done
                  ? 100
                  : item.day1Done && item.day2Done
                  ? 85
                  : item.day1Done || item.day2Done
                  ? 50
                  : 12;
                const isUrgent = !item.done && daysLeft >= 0 && daysLeft <= 14;
                const isOverdue = !item.done && daysLeft < 0;

                return (
                  <div
                    key={item.id}
                    className={`timeline-item ${item.done ? 'done' : ''} ${
                      isOverdue ? 'overdue' : isUrgent ? 'urgent' : ''
                    }`}
                  >
                    <span className="timeline-date">{item.finalDateRaw}</span>
                    <div className="timeline-bar-track">
                      <div
                        className="timeline-bar-fill"
                        style={{ width: `${progressWidth}%` }}
                      />
                    </div>
                    <span className="timeline-subject" title={item.subject}>
                      {item.subject}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="panel">
            <div className="panel-header">
              <div className="panel-title">
                <Activity size={14} />
                <span>ACTION LEDGER ({ledger.length})</span>
              </div>
              {ledger.length > 0 && (
                <button
                  type="button"
                  className="btn-mini danger"
                  onClick={handleClearLog}
                >
                  {confirmClearLog ? 'CONFIRM CLEAR?' : 'CLEAR LOG'}
                </button>
              )}
            </div>
            <div className="ledger-body">
              {ledger.length === 0 ? (
                <div className="ledger-empty">
                  No actions submitted yet. Mark a subject as DONE, upload a
                  file, or set an alarm to record an entry.
                </div>
              ) : (
                ledger.map((entry) => (
                  <div key={entry.id} className="ledger-item">
                    <div className="ledger-top">
                      <span className={`ledger-type ${entry.type}`}>
                        {entry.type}
                      </span>
                      <span className="ledger-time">{entry.timestamp}</span>
                    </div>
                    <div className="ledger-msg">
                      <strong>{entry.subject}</strong> — {entry.detail}
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </aside>
      </main>

      {/* Modals */}
      {taskModalState && (
        <TaskModal
          initialTask={
            taskModalState.mode === 'edit' ? taskModalState.task : null
          }
          nextCode={`CS-${String(items.length + 1).padStart(2, '0')}`}
          onSave={handleSaveTask}
          onClose={() => setTaskModalState(null)}
        />
      )}

      {uploaderModalSubject !== null && (
        <FileUploaderModal
          subjects={items}
          defaultSubjectId={uploaderModalSubject}
          onUploadFiles={handleUploadFiles}
          onClose={() => setUploaderModalSubject(null)}
        />
      )}

      {showChangePw && (
        <ChangePasswordModal
          currentHash={pwHash}
          onSaveNewPassword={handleUpdatePassword}
          onClose={() => setShowChangePw(false)}
        />
      )}
    </div>
  );
}
