const DB_NAME = 'cs_manifest_files_db';
const DB_VERSION = 1;
const STORE_NAME = 'uploaded_files';

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('subjectId', 'subjectId', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function getAllUploadedFiles() {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

export async function saveUploadedFile({ subjectId, file, category }) {
  const db = await openDB();
  const arrayBuffer = await file.arrayBuffer();
  const ext = file.name.includes('.')
    ? file.name.split('.').pop().toUpperCase()
    : 'FILE';

  const record = {
    id: `upload::${subjectId}::${Date.now()}::${Math.random()
      .toString(36)
      .slice(2, 7)}`,
    subjectId,
    name: file.name,
    ext,
    sizeBytes: file.size,
    mimeType: file.type || 'application/octet-stream',
    category: category || 'Material',
    data: arrayBuffer,
    uploaded: true,
    createdAt: new Date().toISOString(),
  };

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.put(record);
    req.onsuccess = () => resolve(record);
    req.onerror = () => reject(req.error);
  });
}

export async function deleteUploadedFile(id) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.delete(id);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export function openUploadedBlob(record) {
  const blob = new Blob([record.data], {
    type: record.mimeType || 'application/octet-stream',
  });
  const url = URL.createObjectURL(blob);
  const win = window.open(url, '_blank', 'noopener,noreferrer');
  if (!win) {
    const link = document.createElement('a');
    link.href = url;
    link.download = record.name;
    link.click();
  }
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
