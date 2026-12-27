import { ChevronRight } from 'lucide-react';
import useSwipeToDismiss from './useSwipeToDismiss';

export default function ProfileSetup({ activeUser, createProfileOpen, profileName, setProfileName, onCreate, onClose }) {
  const swipeHandlers = useSwipeToDismiss(onClose, Boolean(activeUser && createProfileOpen));
  if (activeUser && !createProfileOpen) return null;
  return (
      <div className="overlay profile-overlay" onMouseDown={(event) => {
        if (event.target === event.currentTarget && activeUser) onClose();
      }}>
        <form className="sheet profile-sheet" onSubmit={onCreate} {...swipeHandlers}>
          <div className="profile-art"><span className="profile-art-sun" /><span className="profile-art-paper"><img src="/pnp.png" alt="" /></span><span className="profile-art-spark">✦</span></div>
          <p className="eyebrow">{activeUser ? 'A NEW LOCAL SPACE' : 'WELCOME TO POCKET N PAPER'}</p>
          <h2>{activeUser ? 'Add a profile' : 'A little more personal.'}</h2>
          <p className="profile-caption">What should we call you? Your plan stays on this device—no account or sign-up needed.</p>
          <label className="field-label">Your name<input value={profileName} onChange={(event) => setProfileName(event.target.value)} placeholder="e.g. Alex" autoComplete="given-name" maxLength="40" required autoFocus /></label>
          <button className="submit-button" type="submit">{activeUser ? 'Create local profile' : 'Start my plan'} <ChevronRight size={17} /></button>
        </form>
      </div>
  );
}