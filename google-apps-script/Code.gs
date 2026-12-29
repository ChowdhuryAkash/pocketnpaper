const BACKUP_VERSION = 1;

function doGet(event) {
  const callback = event.parameter.callback || '';
  if (!/^[A-Za-z_$][0-9A-Za-z_$]*$/.test(callback)) {
    return ContentService.createTextOutput('A valid JSONP callback is required.')
      .setMimeType(ContentService.MimeType.TEXT);
  }

  if (event.parameter.action === 'readAnnouncement') {
    try {
      return jsonp_(callback, {
        ok: true,
        announcement: readActiveAnnouncement_(),
        adminProfileId: PropertiesService.getScriptProperties().getProperty('ANNOUNCEMENT_ADMIN_PROFILE_ID') || null,
      });
    } catch (error) {
      return jsonp_(callback, { ok: false, error: String(error.message || error) });
    }
  }

  try {
    const file = getBackupFile_(event.parameter.fileId);
    const lock = LockService.getScriptLock();
    lock.waitLock(30000);
    try {
      const backup = readBackup_(file);
      return jsonp_(callback, { ok: true, backup: backup });
    } finally {
      lock.releaseLock();
    }
  } catch (error) {
    return jsonp_(callback, { ok: false, error: String(error.message || error) });
  }
}

function doPost(event) {
  try {
    if (event.parameter.action === 'publishAnnouncement' || event.parameter.action === 'clearAnnouncement') {
      return handleAnnouncementRequest_(event.parameter);
    }
    if (event.parameter.action !== 'write') throw new Error('Unsupported request.');
    const file = getBackupFile_(event.parameter.fileId);
    const backup = JSON.parse(event.parameter.payload || '');
    if (!isValidBackup_(backup)) {
      throw new Error('The submitted backup has an unsupported format.');
    }
    const lock = LockService.getScriptLock();
    lock.waitLock(30000);
    try {
      const remoteBackup = readBackup_(file);
      const mergedBackup = {
        version: BACKUP_VERSION,
        updatedAt: new Date().toISOString(),
        storage: mergeBackupStorage_(backup.storage, remoteBackup.storage),
      };
      file.setContent(JSON.stringify(mergedBackup));
    } finally {
      lock.releaseLock();
    }
    return ContentService.createTextOutput('Backup saved.')
      .setMimeType(ContentService.MimeType.TEXT);
  } catch (error) {
    return ContentService.createTextOutput(String(error.message || error))
      .setMimeType(ContentService.MimeType.TEXT);
  }
}

function handleAnnouncementRequest_(parameters) {
  const properties = PropertiesService.getScriptProperties();
  const adminToken = properties.getProperty('ANNOUNCEMENT_ADMIN_TOKEN');
  const adminProfileId = properties.getProperty('ANNOUNCEMENT_ADMIN_PROFILE_ID');
  if (!adminProfileId) throw new Error('Set ANNOUNCEMENT_ADMIN_PROFILE_ID in Apps Script project properties first.');
  if (!adminToken) throw new Error('Set ANNOUNCEMENT_ADMIN_TOKEN in Apps Script project properties first.');
  if (!parameters.adminProfileId || parameters.adminProfileId !== adminProfileId
    || !parameters.adminToken || parameters.adminToken !== adminToken) {
    throw new Error('The admin profile or token is invalid.');
  }

  if (parameters.action === 'clearAnnouncement') {
    properties.deleteProperty('ACTIVE_ANNOUNCEMENT');
    return ContentService.createTextOutput('Announcement cleared.')
      .setMimeType(ContentService.MimeType.TEXT);
  }

  const message = String(parameters.message || '').trim();
  if (!message) throw new Error('Enter an announcement message.');
  if (message.length > 1000) throw new Error('Announcements must be 1,000 characters or fewer.');
  const announcement = {
    id: Utilities.getUuid(),
    message: message,
    createdAt: new Date().toISOString(),
  };
  properties.setProperty('ACTIVE_ANNOUNCEMENT', JSON.stringify(announcement));
  return ContentService.createTextOutput('Announcement published.')
    .setMimeType(ContentService.MimeType.TEXT);
}

function readActiveAnnouncement_() {
  const stored = PropertiesService.getScriptProperties().getProperty('ACTIVE_ANNOUNCEMENT');
  if (!stored) return null;
  const announcement = JSON.parse(stored);
  if (!announcement || typeof announcement.id !== 'string' || typeof announcement.message !== 'string') {
    throw new Error('The saved announcement is invalid.');
  }
  return announcement;
}

function readBackup_(file) {
  const content = file.getBlob().getDataAsString().replace(/^\uFEFF/, '');
  let backup;
  try {
    backup = content ? JSON.parse(content) : { version: BACKUP_VERSION, updatedAt: null, storage: {} };
  } catch (error) {
    throw new Error('The Drive backup file is not valid JSON: ' + String(error.message || error));
  }
  if (!isValidBackup_(backup)) throw new Error('The backup file has an unsupported format.');
  return backup;
}

function isValidBackup_(backup) {
  if (!backup || backup.version !== BACKUP_VERSION || !backup.storage
    || typeof backup.storage !== 'object' || Array.isArray(backup.storage)) return false;
  return Object.keys(backup.storage).every(function (key) {
    return key === 'pocket-local-users-v1'
      || key === 'pocket-active-user-v1'
      || key.indexOf('pocket-finance-v2:') === 0
      || key.indexOf('pocket-tasks:') === 0;
  });
}

function mergeBackupStorage_(localStorage, remoteStorage) {
  const merged = Object.create(null);
  Object.keys(remoteStorage).concat(Object.keys(localStorage)).forEach(function (key) {
    if (Object.prototype.hasOwnProperty.call(merged, key)) return;
    if (Object.prototype.hasOwnProperty.call(localStorage, key)
      && Object.prototype.hasOwnProperty.call(remoteStorage, key)) {
      merged[key] = mergeValues_(localStorage[key], remoteStorage[key]);
    } else if (Object.prototype.hasOwnProperty.call(localStorage, key)) {
      merged[key] = localStorage[key];
    } else {
      merged[key] = remoteStorage[key];
    }
  });
  return removeDeletedRecords_(merged);
}

function removeDeletedRecords_(storage) {
  Object.keys(storage).forEach(function (key) {
    if (key.indexOf('pocket-finance-v2:') !== 0) return;
    const finance = storage[key];
    if (!finance) return;
    if (Array.isArray(finance.deletedAllocationIds) && Array.isArray(finance.allocations)) {
      const deletedAllocationIds = Object.create(null);
      finance.deletedAllocationIds.forEach(function (id) {
        deletedAllocationIds[String(id)] = true;
      });
      finance.allocations = finance.allocations.filter(function (allocation) {
        return !deletedAllocationIds[String(allocation.id)];
      });
    }
    if (Array.isArray(finance.deletedTransactionIds) && Array.isArray(finance.transactions)) {
      const deletedTransactionIds = Object.create(null);
      finance.deletedTransactionIds.forEach(function (id) {
        deletedTransactionIds[String(id)] = true;
      });
      finance.transactions = finance.transactions.filter(function (transaction) {
        return !deletedTransactionIds[String(transaction.id)];
      });
    }
  });
  return storage;
}

function mergeValues_(localValue, remoteValue) {
  if (Array.isArray(localValue) && Array.isArray(remoteValue)) {
    const merged = remoteValue.slice();
    localValue.forEach(function (localItem) {
      const localId = localItem && typeof localItem === 'object' && !Array.isArray(localItem)
        ? localItem.id
        : undefined;
      const existingIndex = localId === undefined
        ? -1
        : merged.findIndex(function (item) {
          return item && typeof item === 'object' && !Array.isArray(item)
            && String(item.id) === String(localId);
        });
      if (existingIndex < 0) {
        if (!merged.some(function (item) { return JSON.stringify(item) === JSON.stringify(localItem); })) {
          merged.push(localItem);
        }
      } else {
        merged[existingIndex] = mergeValues_(localItem, merged[existingIndex]);
      }
    });
    return merged;
  }

  if (localValue && remoteValue
    && typeof localValue === 'object' && typeof remoteValue === 'object'
    && !Array.isArray(localValue) && !Array.isArray(remoteValue)) {
    const merged = Object.create(null);
    Object.keys(remoteValue).concat(Object.keys(localValue)).forEach(function (key) {
      if (Object.prototype.hasOwnProperty.call(merged, key)) return;
      if (Object.prototype.hasOwnProperty.call(localValue, key)
        && Object.prototype.hasOwnProperty.call(remoteValue, key)) {
        merged[key] = mergeValues_(localValue[key], remoteValue[key]);
      } else if (Object.prototype.hasOwnProperty.call(localValue, key)) {
        merged[key] = localValue[key];
      } else {
        merged[key] = remoteValue[key];
      }
    });
    return merged;
  }

  return localValue === undefined ? remoteValue : localValue;
}

function jsonp_(callback, value) {
  const json = JSON.stringify(value).replace(/</g, '\\u003c');
  return ContentService.createTextOutput(callback + '(' + json + ');')
    .setMimeType(ContentService.MimeType.JAVASCRIPT);
}

function getBackupFile_(requestedId) {
  if (!/^[A-Za-z0-9_-]+$/.test(requestedId || '')) throw new Error('The Google Drive file ID is invalid.');
  const file = DriveApp.getFileById(requestedId);
  const access = file.getSharingAccess();
  const canEditByLink = access === DriveApp.Access.ANYONE || access === DriveApp.Access.ANYONE_WITH_LINK;
  if (!canEditByLink || file.getSharingPermission() !== DriveApp.Permission.EDIT) {
    throw new Error('This file must be shared as Anyone with the link - Editor.');
  }
  if (file.getMimeType() !== MimeType.PLAIN_TEXT) {
    throw new Error('Choose a plain text (.txt) Drive file for the backup.');
  }
  return file;
}
