/**
 * PasswordInput - password field with a show/hide toggle (eye icon).
 * @module PasswordInput
 */
import { useState } from 'react';

/**
 * A password `<input>` with a small eye-icon button at its right edge that
 * toggles between masked and plain text, per the app's accessibility
 * convention for password fields. The toggle is a real button (44x44
 * minimum touch target, visible focus ring), not an emoji.
 *
 * @param {object} props
 * @param {string} props.id
 * @param {string} props.value
 * @param {Function} props.onChange
 * @param {string} [props.autoComplete]
 * @param {boolean} [props.required]
 * @param {string} [props.placeholder]
 */
export function PasswordInput({ id, value, onChange, autoComplete, required, placeholder }) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="password-input-wrapper">
      <input
        id={id}
        type={visible ? 'text' : 'password'}
        value={value}
        onChange={onChange}
        autoComplete={autoComplete}
        required={required}
        placeholder={placeholder}
      />
      <button
        type="button"
        className="password-toggle"
        onClick={() => setVisible(v => !v)}
        aria-label={visible ? 'Hide password' : 'Show password'}
        aria-pressed={visible}
      >
        {visible ? (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M3 3l18 18" strokeLinecap="round" />
            <path d="M10.58 10.58a2 2 0 0 0 2.83 2.83" strokeLinecap="round" />
            <path d="M9.88 5.09A10.7 10.7 0 0 1 12 5c6 0 10 7 10 7a17.7 17.7 0 0 1-3.17 4.1M6.6 6.6C3.9 8.3 2 12 2 12s4 7 10 7a9.6 9.6 0 0 0 4.1-.9" strokeLinecap="round" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7Z" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="12" cy="12" r="3" />
          </svg>
        )}
      </button>
    </div>
  );
}

export default PasswordInput;
