import type { Dir } from '../engine';

const BUTTONS: { dir: Dir; label: string; area: string; name: string }[] = [
  { dir: 0, label: '▲', area: 'up', name: 'Hoch' },
  { dir: 3, label: '◀', area: 'left', name: 'Links' },
  { dir: 1, label: '▶', area: 'right', name: 'Rechts' },
  { dir: 2, label: '▼', area: 'down', name: 'Runter' },
];

export function MobileControls({ onPress }: { onPress: (dir: Dir) => void }) {
  return (
    <div className="dpad" role="group" aria-label="Steuerung">
      {BUTTONS.map(({ dir, label, area, name }) => (
        <button
          key={area}
          type="button"
          className={`dpad__button dpad__button--${area}`}
          aria-label={name}
          // Fire on pointerdown: waiting for click adds perceptible input lag.
          onPointerDown={(event) => {
            event.preventDefault();
            onPress(dir);
          }}
        >
          <span aria-hidden="true">{label}</span>
        </button>
      ))}
    </div>
  );
}
