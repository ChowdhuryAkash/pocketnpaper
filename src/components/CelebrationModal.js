import { Sparkles, X } from 'lucide-react';
import useSwipeToDismiss from './useSwipeToDismiss';

export default function CelebrationModal({ visible, onClose }) {
  const swipeHandlers = useSwipeToDismiss(onClose, visible);
  if (!visible) return null;
  return (
      <div className="celebration-overlay" onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}>
        <div className="party-balloons" aria-hidden="true">
          <span className="party-balloon party-balloon-one" />
          <span className="party-balloon party-balloon-two" />
          <span className="party-balloon party-balloon-three" />
          <span className="party-balloon party-balloon-four" />
        </div>
        <div className="celebration-confetti" aria-hidden="true">
          {Array.from({ length: 24 }, (_, index) => (
            <span key={index} style={{
              left: `${(index * 37) % 100}%`,
              animationDelay: `${(index % 8) * -0.55}s`,
              animationDuration: `${4 + (index % 5)}s`,
            }} />
          ))}
        </div>
        <section className="celebration-card" role="dialog" aria-modal="true" aria-labelledby="celebration-title" {...swipeHandlers}>
          <button className="celebration-close" aria-label="Close celebration" onClick={onClose} autoFocus><X size={17} /></button>
          <div className="celebration-identity">
            <div className="celebration-portrait"><img src="/my_pro_photo.png" alt="Your portrait" /></div>
            <span className="celebration-logo-badge"><img src="/pnp.png" alt="Pocket n Paper logo" /></span>
          </div>
          <p className="celebration-eyebrow">A LITTLE IDEA, SHARED WITH JOY</p>
          <h2 id="celebration-title">Made for my use,<br /><span>but let’s use everyone.</span></h2>
          <p className="celebration-message">Sharing is caring <span aria-hidden="true">😁</span></p>
          <div className="celebration-divider"><span /><Sparkles size={16} /><span /></div>
          <button className="celebration-button" onClick={onClose}>Lovely! Let’s go <Sparkles size={16} /></button>
        </section>
      </div>
  );
}