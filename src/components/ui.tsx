/** Componentes de interfaz reutilizables. */
import { useEffect, useState, type ReactNode } from 'react';
import { IconBack } from './Icons';

export function TopBar({ title, eyebrow, onBack, right }: { title: ReactNode; eyebrow?: ReactNode; onBack?: () => void; right?: ReactNode }) {
  return (
    <header className="topbar">
      {onBack && (
        <button className="icon-btn" onClick={onBack} aria-label="Volver">
          <IconBack />
        </button>
      )}
      <div className="titles">
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1>{title}</h1>
      </div>
      {right}
    </header>
  );
}

export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: T; label: ReactNode }[];
  value: T;
  onChange: (v: T) => void;
  label?: string;
}) {
  return (
    <div className="segmented" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={String(o.value)} role="radio" aria-checked={o.value === value} className={o.value === value ? 'on' : ''} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return <button className={`switch ${on ? 'on' : ''}`} role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} />;
}

export function ProgressBar({ value }: { value: number }) {
  return (
    <div className="progress" role="progressbar" aria-valuenow={Math.round(value * 100)} aria-valuemin={0} aria-valuemax={100}>
      <div style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%` }} />
    </div>
  );
}

export function Ring({ value, label }: { value: number; label: ReactNode }) {
  const r = 36;
  const c = 2 * Math.PI * r;
  return (
    <div className="ring-wrap">
      <svg viewBox="0 0 84 84" width="84" height="84">
        <circle cx="42" cy="42" r={r} fill="none" stroke="var(--surface-3)" strokeWidth="7" />
        <circle
          cx="42" cy="42" r={r} fill="none" stroke="var(--text)" strokeWidth="7" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - Math.max(0, Math.min(1, value)))} transform="rotate(-90 42 42)"
          style={{ transition: 'stroke-dashoffset .3s' }}
        />
      </svg>
      <div className="ring-label">{label}</div>
    </div>
  );
}

/** Campo numérico grande con botones − y +. Permite vacío (null). */
export function Stepper({ value, onChange, step = 1, ariaLabel }: { value: number | null; onChange: (v: number | null) => void; step?: number; ariaLabel: string }) {
  const [text, setText] = useState(value === null ? '' : String(value));
  useEffect(() => setText(value === null ? '' : String(value)), [value]);
  return (
    <div className="stepper">
      <button aria-label="Restar" onClick={() => onChange(Math.max(0, (value ?? 0) - step))}>−</button>
      <input
        aria-label={ariaLabel}
        inputMode="numeric"
        pattern="[0-9]*"
        value={text}
        placeholder="0"
        onChange={(e) => {
          const t = e.target.value.replace(/[^0-9]/g, '').slice(0, 4);
          setText(t);
          onChange(t === '' ? null : Number(t));
        }}
        onFocus={(e) => e.target.select()}
      />
      <button aria-label="Sumar" onClick={() => onChange((value ?? 0) + step)}>+</button>
    </div>
  );
}

/** Campo numérico pequeño que admite vacío. Con `live`, informa cada cambio. */
export function NumberInput({ value, onCommit, placeholder, ariaLabel, live = false }: { value: number | null; onCommit: (v: number | null) => void; placeholder?: string; ariaLabel: string; live?: boolean }) {
  const [text, setText] = useState(value === null ? '' : String(value));
  useEffect(() => setText(value === null ? '' : String(value)), [value]);
  const commit = () => {
    const v = text.trim() === '' ? null : Number(text);
    if (v !== value) onCommit(v === null || Number.isNaN(v) ? null : v);
  };
  return (
    <input
      className="input"
      aria-label={ariaLabel}
      inputMode="numeric"
      value={text}
      placeholder={placeholder}
      onChange={(e) => {
        const t = e.target.value.replace(/[^0-9]/g, '').slice(0, 5);
        setText(t);
        if (live) onCommit(t === '' ? null : Number(t));
      }}
      onBlur={live ? undefined : commit}
      onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
    />
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}
