import { useState } from 'react';
import { X } from 'lucide-react';

export default function AnnouncementAdminPanel({ announcement, activeUserId, onClose, onPublish, onClear }) {
  const [adminToken, setAdminToken] = useState('');
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function submitAnnouncement(event) {
    event.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);
    setStatus({ type: 'pending', message: 'Publishing announcement…' });
    try {
      await onPublish(activeUserId, adminToken, message);
      setMessage('');
      setStatus({ type: 'success', message: 'Announcement published. Users will see it when they next open the app online.' });
    } catch (error) {
      setStatus({ type: 'error', message: error.message || 'Could not publish the announcement.' });
    } finally {
      setIsSubmitting(false);
    }
  }

  async function clearActiveAnnouncement() {
    if (isSubmitting) return;
    setIsSubmitting(true);
    setStatus({ type: 'pending', message: 'Clearing announcement…' });
    try {
      await onClear(activeUserId, adminToken, announcement?.id);
      setStatus({ type: 'success', message: 'The active announcement was cleared.' });
    } catch (error) {
      setStatus({ type: 'error', message: error.message || 'Could not clear the announcement.' });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="overlay announcement-admin-overlay" onMouseDown={(event) => {
      if (event.target === event.currentTarget && !isSubmitting) onClose();
    }}>
      <section className="announcement-admin-panel" role="dialog" aria-modal="true" aria-labelledby="announcement-admin-title">
        <div className="sheet-title-row">
          <div>
            <p className="eyebrow">APP-WIDE MESSAGE</p>
            <h2 id="announcement-admin-title">Publish announcement</h2>
          </div>
          <button className="icon-button" aria-label="Close announcement admin" onClick={onClose} disabled={isSubmitting}><X size={19} /></button>
        </div>
        <p className="announcement-profile-id">Active profile ID: <code>{activeUserId}</code></p>
        {announcement && (
          <div className="announcement-current">
            <strong>Currently active</strong>
            <p>{announcement.message}</p>
          </div>
        )}
        <form onSubmit={submitAnnouncement}>
          <label className="field-label" htmlFor="announcement-admin-token">Admin token
            <input
              id="announcement-admin-token"
              type="password"
              value={adminToken}
              onChange={(event) => setAdminToken(event.target.value)}
              autoComplete="current-password"
              required
            />
          </label>
          <label className="field-label" htmlFor="announcement-message">Message for all users
            <textarea
              id="announcement-message"
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              maxLength={1000}
              rows={5}
              required
            />
          </label>
          <small className="announcement-character-count">{message.length}/1000</small>
          {status && <p className={`announcement-admin-status announcement-admin-status-${status.type}`} role={status.type === 'error' ? 'alert' : 'status'}>{status.message}</p>}
          <button className="submit-button" type="submit" disabled={isSubmitting || !adminToken.trim() || !message.trim()}>
            {isSubmitting ? 'Please wait…' : 'Send to all users'}
          </button>
        </form>
        {announcement && (
          <button className="announcement-clear-button" type="button" onClick={clearActiveAnnouncement} disabled={isSubmitting || !adminToken.trim()}>
            Clear active announcement
          </button>
        )}
      </section>
    </div>
  );
}
