export default function CycleLabel({ label }) {
  return (
    <span className="cycle-label">
      {label.split(/(–)/).map((part, index) => part === '–'
        ? <span key={index}>{part}</span>
        : <strong className="cycle-label-month" key={index}>{part}</strong>)}
    </span>
  );
}
