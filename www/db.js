'use strict';

/**
 * Capa de persistencia offline en IndexedDB (wt_db_v1).
 * Migra automáticamente los datos previos de localStorage (wt_records_v1)
 * sin borrar la copia antigua como respaldo de seguridad.
 * Si IndexedDB falla en algún entorno restringido, cae a localStorage.
 *
 * Versiones de la base:
 *  1: series (records) y ajustes (settings)
 *  2: agrega el diario de comidas (food_log). Las series y los ajustes no se tocan.
 */
(function (global) {
  const DB_NAME = 'wt_db_v1';
  const DB_VERSION = 2;
  const STORE_RECORDS = 'records';
  const STORE_SETTINGS = 'settings';
  const STORE_FOOD = 'food_log';
  const LEGACY_STORAGE_KEY = 'wt_records_v1';
  const LEGACY_REPO_KEY = 'wt_github_repo_v1';
  const FALLBACK_SETTINGS_KEY = 'wt_settings_v2';
  const FALLBACK_FOOD_KEY = 'wt_food_log_v1';

  let db = null;
  let engine = 'indexeddb';
  let migratedCount = null;

  function openDatabase() {
    return new Promise((resolve, reject) => {
      if (!global.indexedDB) {
        reject(new Error('IndexedDB no soportado'));
        return;
      }
      const req = global.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (event) => {
        const database = event.target.result;
        if (!database.objectStoreNames.contains(STORE_RECORDS)) {
          const store = database.createObjectStore(STORE_RECORDS, { keyPath: 'id' });
          store.createIndex('fecha', 'fecha', { unique: false });
          store.createIndex('ejercicio', 'ejercicio', { unique: false });
        }
        if (!database.objectStoreNames.contains(STORE_SETTINGS)) {
          database.createObjectStore(STORE_SETTINGS, { keyPath: 'key' });
        }
        if (!database.objectStoreNames.contains(STORE_FOOD)) {
          const food = database.createObjectStore(STORE_FOOD, { keyPath: 'id' });
          food.createIndex('fecha', 'fecha', { unique: false });
        }
      };
      // Solo pasa en el navegador, con otra pestaña abierta en una versión anterior
      req.onblocked = () => console.warn('Cierra las otras pestañas de la app para terminar de actualizar los datos.');
      req.onsuccess = () => {
        // Deja que una versión futura actualice la base aunque esta pestaña siga abierta
        req.result.onversionchange = () => req.result.close();
        resolve(req.result);
      };
      req.onerror = () => reject(req.error || new Error('No se pudo abrir IndexedDB'));
    });
  }

  function idbGetAll(storeName) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  }

  function idbGetSetting(key) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_SETTINGS, 'readonly');
      const req = tx.objectStore(STORE_SETTINGS).get(key);
      req.onsuccess = () => resolve(req.result ? req.result.value : undefined);
      req.onerror = () => reject(req.error);
    });
  }

  function idbPutSetting(key, value) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_SETTINGS, 'readwrite');
      tx.objectStore(STORE_SETTINGS).put({ key, value });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error('Escritura cancelada'));
    });
  }

  function idbReplaceAll(storeName, rows) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      store.clear();
      for (const r of rows) {
        store.put(r);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error('Escritura cancelada'));
    });
  }

  function idbPutMany(storeName, rows) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      const store = tx.objectStore(storeName);
      for (const r of rows) {
        store.put(r);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error('Escritura cancelada'));
    });
  }

  function idbDelete(storeName, id) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error('Escritura cancelada'));
    });
  }

  function readLegacyRecords() {
    try {
      const raw = global.localStorage.getItem(LEGACY_STORAGE_KEY);
      if (raw === null) return null;
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return null;
    }
  }

  function readFallbackFood() {
    try {
      const parsed = JSON.parse(global.localStorage.getItem(FALLBACK_FOOD_KEY) || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function readFallbackSettings() {
    try {
      const raw = global.localStorage.getItem(FALLBACK_SETTINGS_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  async function init(normalizeRecord, initialSeed, defaultRepo) {
    try {
      db = await openDatabase();
      engine = 'indexeddb';

      const migratedFlag = await idbGetSetting('migrated_from_ls');
      let existingRecords = await idbGetAll(STORE_RECORDS);

      if (!migratedFlag && existingRecords.length === 0) {
        const legacy = readLegacyRecords();
        if (legacy !== null) {
          const clean = legacy.map(normalizeRecord).filter(Boolean);
          await idbReplaceAll(STORE_RECORDS, clean);
          await idbPutSetting('migrated_from_ls', {
            done: true,
            at: new Date().toISOString(),
            count: clean.length
          });
          existingRecords = clean;
          migratedCount = clean.length;
        } else {
          const seed = initialSeed.map(normalizeRecord).filter(Boolean);
          await idbReplaceAll(STORE_RECORDS, seed);
          await idbPutSetting('migrated_from_ls', {
            done: true,
            at: new Date().toISOString(),
            count: 0,
            seeded: true
          });
          existingRecords = seed;
        }
      }

      const savedRepo = await idbGetSetting('github_repo');
      if (!savedRepo) {
        let legacyRepo = '';
        try {
          legacyRepo = global.localStorage.getItem(LEGACY_REPO_KEY) || '';
        } catch {}
        await idbPutSetting('github_repo', legacyRepo || defaultRepo);
      }

      const allSettingsRows = await idbGetAll(STORE_SETTINGS);
      const settingsObj = {};
      for (const row of allSettingsRows) {
        settingsObj[row.key] = row.value;
      }

      return {
        engine,
        records: existingRecords.map(normalizeRecord).filter(Boolean),
        settings: settingsObj,
        food: await idbGetAll(STORE_FOOD),
        migratedCount
      };
    } catch (err) {
      console.warn('Usando fallback localStorage:', err);
      engine = 'localstorage';
      const legacy = readLegacyRecords();
      const recs = legacy !== null
        ? legacy.map(normalizeRecord).filter(Boolean)
        : initialSeed.map(normalizeRecord).filter(Boolean);
      try {
        global.localStorage.setItem(LEGACY_STORAGE_KEY, JSON.stringify(recs));
      } catch {}
      const s = readFallbackSettings();
      if (!s.github_repo) {
        try {
          s.github_repo = global.localStorage.getItem(LEGACY_REPO_KEY) || defaultRepo;
        } catch {
          s.github_repo = defaultRepo;
        }
      }
      return {
        engine,
        records: recs,
        settings: s,
        food: readFallbackFood(),
        migratedCount: null
      };
    }
  }

  async function putRecord(record, allRecordsFallback) {
    if (engine === 'indexeddb' && db) {
      await idbPutMany(STORE_RECORDS, [record]);
    } else if (allRecordsFallback) {
      global.localStorage.setItem(LEGACY_STORAGE_KEY, JSON.stringify(allRecordsFallback));
    }
  }

  async function deleteRecord(id, allRecordsFallback) {
    if (engine === 'indexeddb' && db) {
      await idbDelete(STORE_RECORDS, id);
    } else if (allRecordsFallback) {
      global.localStorage.setItem(LEGACY_STORAGE_KEY, JSON.stringify(allRecordsFallback));
    }
  }

  async function replaceAllRecords(records) {
    if (engine === 'indexeddb' && db) {
      await idbReplaceAll(STORE_RECORDS, records);
    } else {
      global.localStorage.setItem(LEGACY_STORAGE_KEY, JSON.stringify(records));
    }
  }

  // Diario de comidas: `all` es la lista completa, que solo usa el respaldo en localStorage.

  async function putFood(entries, all) {
    if (engine === 'indexeddb' && db) {
      await idbPutMany(STORE_FOOD, Array.isArray(entries) ? entries : [entries]);
    } else {
      global.localStorage.setItem(FALLBACK_FOOD_KEY, JSON.stringify(all));
    }
  }

  async function deleteFood(id, all) {
    if (engine === 'indexeddb' && db) {
      await idbDelete(STORE_FOOD, id);
    } else {
      global.localStorage.setItem(FALLBACK_FOOD_KEY, JSON.stringify(all));
    }
  }

  async function replaceAllFood(all) {
    if (engine === 'indexeddb' && db) {
      await idbReplaceAll(STORE_FOOD, all);
    } else {
      global.localStorage.setItem(FALLBACK_FOOD_KEY, JSON.stringify(all));
    }
  }

  async function setSetting(key, value) {
    if (engine === 'indexeddb' && db) {
      await idbPutSetting(key, value);
    } else {
      const s = readFallbackSettings();
      s[key] = value;
      global.localStorage.setItem(FALLBACK_SETTINGS_KEY, JSON.stringify(s));
      if (key === 'github_repo') {
        global.localStorage.setItem(LEGACY_REPO_KEY, String(value || ''));
      }
    }
  }

  global.WTDB = {
    init,
    putRecord,
    deleteRecord,
    replaceAllRecords,
    putFood,
    deleteFood,
    replaceAllFood,
    setSetting,
    getEngine: () => engine
  };
})(window);
