export const REMOTE_BACKUP_FILE_URL_KEY = 'pocket-remote-backup-file-url-v1';
export const REMOTE_BACKUP_VERSION = 1;
export const REMOTE_BACKUP_ENDPOINT = process.env.REACT_APP_BACKUP_SCRIPT_URL || '';

function isAppDataKey(key) {
  return key === 'pocket-local-users-v1'
    || key === 'pocket-active-user-v1'
    || key.startsWith('pocket-finance-v2:')
    || key.startsWith('pocket-tasks:');
}

function hasOwn(object, key) {
  return Object.prototype.hasOwnProperty.call(object, key);
}

function containsExpectedData(actual, expected) {
  if (Array.isArray(actual) && Array.isArray(expected)) {
    return expected.every((expectedItem) => {
      const expectedId = expectedItem && typeof expectedItem === 'object' && !Array.isArray(expectedItem)
        ? expectedItem.id
        : undefined;
      const actualItem = expectedId === undefined
        ? actual.find((item) => JSON.stringify(item) === JSON.stringify(expectedItem))
        : actual.find((item) => item && typeof item === 'object' && !Array.isArray(item)
          && String(item.id) === String(expectedId));
      return actualItem !== undefined && containsExpectedData(actualItem, expectedItem);
    });
  }

  if (actual && expected
    && typeof actual === 'object' && typeof expected === 'object'
    && !Array.isArray(actual) && !Array.isArray(expected)) {
    return Object.keys(expected).every((key) => hasOwn(actual, key)
      && containsExpectedData(actual[key], expected[key]));
  }

  return actual === expected;
}

function mergeValues(localValue, remoteValue) {
  if (Array.isArray(localValue) && Array.isArray(remoteValue)) {
    const merged = remoteValue.map((item) => item);
    localValue.forEach((localItem) => {
      const localId = localItem && typeof localItem === 'object' && !Array.isArray(localItem)
        ? localItem.id
        : undefined;
      const existingIndex = localId === undefined
        ? -1
        : merged.findIndex((item) => item && typeof item === 'object' && !Array.isArray(item)
          && String(item.id) === String(localId));

      if (existingIndex < 0) {
        if (!merged.some((item) => JSON.stringify(item) === JSON.stringify(localItem))) merged.push(localItem);
      } else {
        merged[existingIndex] = mergeValues(localItem, merged[existingIndex]);
      }
    });
    return merged;
  }

  if (localValue && remoteValue
    && typeof localValue === 'object' && typeof remoteValue === 'object'
    && !Array.isArray(localValue) && !Array.isArray(remoteValue)) {
    const merged = Object.create(null);
    new Set([...Object.keys(remoteValue), ...Object.keys(localValue)]).forEach((key) => {
      if (hasOwn(localValue, key) && hasOwn(remoteValue, key)) {
        merged[key] = mergeValues(localValue[key], remoteValue[key]);
      } else if (hasOwn(localValue, key)) {
        merged[key] = localValue[key];
      } else {
        merged[key] = remoteValue[key];
      }
    });
    return merged;
  }

  return localValue === undefined ? remoteValue : localValue;
}

function removeDeletedRecords(storage) {
  const merged = { ...storage };
  Object.keys(merged).forEach((key) => {
    if (!key.startsWith('pocket-finance-v2:')) return;
    const finance = merged[key];
    if (!finance) return;
    const deletedAllocationIds = new Set(
      Array.isArray(finance.deletedAllocationIds) ? finance.deletedAllocationIds.map(String) : [],
    );
    const deletedTransactionIds = new Set(
      Array.isArray(finance.deletedTransactionIds) ? finance.deletedTransactionIds.map(String) : [],
    );
    if (deletedAllocationIds.size === 0 && deletedTransactionIds.size === 0) return;
    const updatedFinance = { ...finance };
    if (Array.isArray(finance.allocations)) {
      updatedFinance.allocations = finance.allocations.filter((allocation) => (
        !deletedAllocationIds.has(String(allocation.id))
      ));
    }
    if (Array.isArray(finance.transactions)) {
      updatedFinance.transactions = finance.transactions.filter((transaction) => (
        !deletedTransactionIds.has(String(transaction.id))
      ));
    }
    merged[key] = updatedFinance;
  });
  return merged;
}

function hasUnappliedDeletions(storage) {
  return Object.keys(storage).some((key) => {
    if (!key.startsWith('pocket-finance-v2:')) return false;
    const finance = storage[key];
    if (!finance) return false;
    const hasUnappliedAllocationDeletion = Array.isArray(finance.deletedAllocationIds)
      && Array.isArray(finance.allocations)
      && finance.deletedAllocationIds.some((id) => (
        finance.allocations.some((allocation) => String(allocation.id) === String(id))
      ));
    const hasUnappliedTransactionDeletion = Array.isArray(finance.deletedTransactionIds)
      && Array.isArray(finance.transactions)
      && finance.deletedTransactionIds.some((id) => (
        finance.transactions.some((transaction) => String(transaction.id) === String(id))
      ));
    return hasUnappliedAllocationDeletion || hasUnappliedTransactionDeletion;
  });
}

export function collectAppStorage(storage) {
  const snapshot = {};
  for (let index = 0; index < storage.length; index += 1) {
    const key = storage.key(index);
    if (!isAppDataKey(key)) continue;
    const value = storage.getItem(key);
    if (value !== null) {
      if (key === 'pocket-active-user-v1') {
        snapshot[key] = value;
        continue;
      }
      try {
        snapshot[key] = JSON.parse(value);
      } catch (error) {
        throw new Error(`Local app data for "${key}" is not valid JSON: ${error.message}`);
      }
    }
  }
  return snapshot;
}

export function mergeBackupStorage(localStorage, remoteStorage) {
  const safeLocal = Object.fromEntries(Object.entries(localStorage).filter(([key]) => isAppDataKey(key)));
  const safeRemote = Object.fromEntries(Object.entries(remoteStorage).filter(([key]) => isAppDataKey(key)));
  return removeDeletedRecords(mergeValues(safeLocal, safeRemote));
}

export function assertRestorableBackup(storage) {
  const activeUserId = storage['pocket-active-user-v1'];
  const users = storage['pocket-local-users-v1'];
  if (!activeUserId || !Array.isArray(users) || !users.some((user) => user?.id === activeUserId)) {
    throw new Error('No saved profile was found in that Drive backup. Check the file link and try again.');
  }
}

function validateEndpointUrl(endpoint) {
  let url;
  try {
    url = new URL(endpoint);
  } catch {
    throw new Error('Enter the deployed Google Apps Script web app URL.');
  }

  if (url.protocol !== 'https:' || url.hostname !== 'script.google.com'
    || !url.pathname.includes('/macros/s/') || !url.pathname.endsWith('/exec')) {
    throw new Error('Use the HTTPS /exec URL from your deployed Google Apps Script web app, not a Drive sharing link.');
  }
  return url;
}

function validateDriveFileUrl(fileUrl) {
  let url;
  try {
    url = new URL(fileUrl);
  } catch {
    throw new Error('Enter the Google Drive backup file link.');
  }

  const filePathMatch = /^\/file\/d\/([^/]+)(?:\/|$)/.exec(url.pathname);
  const fileId = filePathMatch?.[1] || url.searchParams.get('id');
  if (url.protocol !== 'https:' || url.hostname !== 'drive.google.com' || !fileId) {
    throw new Error('Use the Google Drive file link, not a Drive folder or sharing page URL.');
  }
  return fileId;
}

function fetchRemoteAnnouncement() {
  const url = validateEndpointUrl(REMOTE_BACKUP_ENDPOINT);
  const callbackName = `pocketAnnouncement_${Date.now()}_${Math.random().toString(36).slice(2)}`;

  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    let timeoutId;
    const cleanUp = () => {
      window.clearTimeout(timeoutId);
      delete window[callbackName];
      script.remove();
    };

    window[callbackName] = (response) => {
      cleanUp();
      if (!response?.ok) {
        reject(new Error(response?.error || 'Could not check for app announcements.'));
        return;
      }
      const { announcement, adminProfileId } = response;
      if (announcement !== null && (!announcement || typeof announcement.id !== 'string'
        || typeof announcement.message !== 'string')) {
        reject(new Error('The announcement service returned an invalid response.'));
        return;
      }
      if (adminProfileId !== null && typeof adminProfileId !== 'string') {
        reject(new Error('The announcement service returned an invalid admin profile ID.'));
        return;
      }
      resolve({ announcement, adminProfileId });
    };
    script.onerror = () => {
      cleanUp();
      reject(new Error('Could not check for app announcements. Check your internet connection.'));
    };
    timeoutId = window.setTimeout(() => {
      cleanUp();
      reject(new Error('Timed out while checking for app announcements.'));
    }, 20000);
    url.searchParams.set('action', 'readAnnouncement');
    url.searchParams.set('callback', callbackName);
    url.searchParams.set('cacheBust', String(Date.now()));
    script.src = url.toString();
    document.head.appendChild(script);
  });
}

function postAnnouncementRequest(action, profileId, token, message) {
  const url = validateEndpointUrl(REMOTE_BACKUP_ENDPOINT);
  const frameName = `pocketAnnouncementFrame_${Date.now()}_${Math.random().toString(36).slice(2)}`;
  const frame = document.createElement('iframe');
  frame.name = frameName;
  frame.title = 'Announcement publishing';
  frame.hidden = true;

  return new Promise((resolve, reject) => {
    let timeoutId;
    let form;
    let submitted = false;
    const cleanup = () => {
      window.clearTimeout(timeoutId);
      frame.remove();
      if (form) form.remove();
    };
    frame.onload = () => {
      if (!submitted) {
        submitted = true;
        form = document.createElement('form');
        form.method = 'POST';
        form.action = url.toString();
        form.target = frameName;
        form.hidden = true;
        [
          ['action', action],
          ['adminProfileId', profileId],
          ['adminToken', token],
          ['message', message || ''],
        ].forEach(([name, value]) => {
          const input = document.createElement('input');
          input.type = 'hidden';
          input.name = name;
          input.value = value;
          form.appendChild(input);
        });
        document.body.appendChild(form);
        timeoutId = window.setTimeout(() => {
          cleanup();
          reject(new Error('Timed out while sending the announcement request.'));
        }, 20000);
        form.submit();
        return;
      }
      cleanup();
      resolve();
    };
    frame.onerror = () => {
      cleanup();
      reject(new Error('Could not reach the announcement service.'));
    };
    document.body.appendChild(frame);
  });
}

export async function fetchActiveAnnouncement() {
  return fetchRemoteAnnouncement();
}

export async function publishAnnouncement(profileId, token, message) {
  const trimmedMessage = String(message || '').trim();
  if (!trimmedMessage) throw new Error('Enter an announcement message.');
  if (trimmedMessage.length > 1000) throw new Error('Announcements must be 1,000 characters or fewer.');
  if (!String(profileId || '').trim()) throw new Error('Select your admin profile before publishing.');
  if (!String(token || '').trim()) throw new Error('Enter the admin token.');

  const previous = await fetchRemoteAnnouncement();
  await postAnnouncementRequest('publishAnnouncement', profileId, token, trimmedMessage);
  const published = await fetchRemoteAnnouncement();
  if (!published.announcement || published.announcement.message !== trimmedMessage
    || published.announcement.id === previous.announcement?.id) {
    throw new Error('The announcement was not verified. Check the admin profile ID, token, and Apps Script deployment.');
  }
  return published.announcement;
}

export async function clearAnnouncement(profileId, token, currentAnnouncementId) {
  if (!String(profileId || '').trim()) throw new Error('Select your admin profile before clearing the announcement.');
  if (!String(token || '').trim()) throw new Error('Enter the admin token.');
  if (!currentAnnouncementId) throw new Error('There is no active announcement to clear.');

  await postAnnouncementRequest('clearAnnouncement', profileId, token, '');
  const current = await fetchRemoteAnnouncement();
  if (current.announcement) {
    throw new Error('The announcement was not cleared. Check the admin profile ID, token, and Apps Script deployment.');
  }
}

function fetchRemoteBackup(endpoint, fileId) {
  const url = validateEndpointUrl(endpoint);
  const callbackName = `pocketBackup_${Date.now()}_${Math.random().toString(36).slice(2)}`;

  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    let timeoutId;
    const cleanUp = () => {
      window.clearTimeout(timeoutId);
      delete window[callbackName];
      script.remove();
    };

    window[callbackName] = (response) => {
      cleanUp();
      if (!response?.ok || response.backup?.version !== REMOTE_BACKUP_VERSION
        || !response.backup.storage || typeof response.backup.storage !== 'object'
        || Array.isArray(response.backup.storage)) {
        reject(new Error(response?.error || 'The remote backup has an unsupported or invalid format.'));
        return;
      }
      resolve(response.backup.storage);
    };
    script.onerror = () => {
      cleanUp();
      reject(new Error('Could not read the remote backup. Check the URL, deployment access, and internet connection.'));
    };
    timeoutId = window.setTimeout(() => {
      cleanUp();
      reject(new Error('Timed out while reading the remote backup.'));
    }, 20000);
    url.searchParams.set('action', 'read');
    url.searchParams.set('fileId', fileId);
    url.searchParams.set('callback', callbackName);
    url.searchParams.set('cacheBust', String(Date.now()));
    script.src = url.toString();
    document.head.appendChild(script);
  });
}

function postRemoteBackup(endpoint, fileId, backup) {
  const url = validateEndpointUrl(endpoint);
  const frameName = `pocketBackupFrame_${Date.now()}_${Math.random().toString(36).slice(2)}`;
  const frame = document.createElement('iframe');
  frame.name = frameName;
  frame.title = 'Remote backup sync';
  frame.hidden = true;

  return new Promise((resolve, reject) => {
    let timeoutId;
    let form;
    const cleanup = () => {
      window.clearTimeout(timeoutId);
      frame.remove();
      if (form) form.remove();
    };
    const submitBackup = () => {
      frame.onload = () => {
        cleanup();
        resolve();
      };
      form = document.createElement('form');
      form.method = 'POST';
      form.action = url.toString();
      form.target = frameName;
      form.hidden = true;

      [['action', 'write'], ['fileId', fileId], ['payload', JSON.stringify(backup)]].forEach(([name, value]) => {
        const input = document.createElement('input');
        input.type = 'hidden';
        input.name = name;
        input.value = value;
        form.appendChild(input);
      });

      document.body.appendChild(form);
      timeoutId = window.setTimeout(() => {
        cleanup();
        reject(new Error('Timed out while writing the remote backup.'));
      }, 20000);
      form.submit();
    };

    frame.onload = submitBackup;
    frame.onerror = () => {
      cleanup();
      reject(new Error('Could not open the remote backup endpoint.'));
    };
    document.body.appendChild(frame);
  });
}

export async function syncRemoteBackup(fileUrl, storage = window.localStorage, { requireExistingProfile = false } = {}) {
  const endpoint = REMOTE_BACKUP_ENDPOINT;
  if (!endpoint) throw new Error('The app backup endpoint is not configured. Set REACT_APP_BACKUP_SCRIPT_URL in Vercel and redeploy.');
  const fileId = validateDriveFileUrl(fileUrl);
  const localData = collectAppStorage(storage);
  const remoteData = await fetchRemoteBackup(endpoint, fileId);
  const mergedData = mergeBackupStorage(localData, remoteData);
  if (requireExistingProfile) assertRestorableBackup(mergedData);
  const backup = {
    version: REMOTE_BACKUP_VERSION,
    updatedAt: new Date().toISOString(),
    storage: mergedData,
  };

  await postRemoteBackup(endpoint, fileId, backup);
  const verifiedData = await fetchRemoteBackup(endpoint, fileId);
  if (hasUnappliedDeletions(verifiedData)) {
    throw new Error('The backup script needs updating to sync deleted money parts or transactions. Update and redeploy Code.gs, then sync again.');
  }
  if (!containsExpectedData(verifiedData, mergedData)) {
    throw new Error('The remote write could not be verified. Local data was left unchanged.');
  }

  Object.entries(verifiedData).forEach(([key, value]) => storage.setItem(key, JSON.stringify(value)));
  return {
    storage: verifiedData,
    remoteActiveUserId: verifiedData['pocket-active-user-v1'] || remoteData['pocket-active-user-v1'] || null,
  };
}
