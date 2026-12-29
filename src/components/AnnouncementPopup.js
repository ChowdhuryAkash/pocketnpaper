export default function AnnouncementPopup({ announcement, onDismiss }) {
  if (!announcement) return null;

  return (
    <div className="overlay announcement-popup-overlay">
      <section className="announcement-popup" role="dialog" aria-modal="true" aria-labelledby="announcement-popup-title">
        <p className="eyebrow">APP ANNOUNCEMENT</p>
        <h2 id="announcement-popup-title">A message for you</h2>
        <p className="announcement-popup-message">{announcement.message}</p>
        <button className="submit-button" type="button" onClick={onDismiss}>Got it</button>
      </section>
    </div>
  );
}
