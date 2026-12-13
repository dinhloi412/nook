import { useId, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
export function PasswordField({
  label,
  name,
  minLength = 1,
  autoComplete,
  describedBy,
  disabled,
}: {
  label: string;
  name: string;
  minLength?: number;
  autoComplete: string;
  describedBy?: string;
  disabled?: boolean;
}) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  return (
    <div className="password-field">
      <label htmlFor={id}>{label}</label>
      <div className="password-control">
        <input
          id={id}
          name={name}
          type={visible ? 'text' : 'password'}
          required
          minLength={minLength}
          maxLength={128}
          autoComplete={autoComplete}
          aria-describedby={describedBy}
          disabled={disabled}
        />
        <button
          type="button"
          className="password-toggle"
          disabled={disabled}
          aria-controls={id}
          aria-pressed={visible}
          aria-label={`${visible ? 'Ẩn' : 'Hiện'} ${label.toLowerCase()}`}
          onClick={() => setVisible(!visible)}
        >
          {visible ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}
        </button>
      </div>
    </div>
  );
}
