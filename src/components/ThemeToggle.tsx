/**
 * CSCI 2720 / ESTR 2106 Course Project
 * Group Members (Group 32):
 *   32 LAU Yiu Yeung Jamie 1155233901
 *   32 RIDWAN Arib 1155229420
 *   32 WICKLINE Gabriel John Niswonger 1155284084
 *
 * Accessible Light / Dark / System Theme Selector
 */
import { useTheme, type ThemePreference } from '../context/ThemeContext';

const OPTIONS: Array<{ value: ThemePreference; label: string; icon: string }> = [
  { value: 'system', label: 'System', icon: '◐' },
  { value: 'light', label: 'Light', icon: '☀' },
  { value: 'dark', label: 'Dark', icon: '☾' },
];

export function ThemeToggle() {
  const { preference, setPreference } = useTheme();

  return (
    <div
      className="btn-group btn-group-sm"
      role="group"
      aria-label="Theme selection"
    >
      {OPTIONS.map((opt) => {
        const active = preference === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            className={`btn ${active ? 'btn-teal' : 'btn-outline-secondary'}`}
            aria-pressed={active}
            onClick={() => setPreference(opt.value)}
            title={`Use ${opt.label} theme`}
          >
            <span aria-hidden="true">{opt.icon}</span>{' '}
            <span className="d-none d-xl-inline">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
