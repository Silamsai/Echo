interface ToggleProps {
  on: boolean;
  onClick: () => void;
  disabled?: boolean;
  label?: string;
}

const Toggle = ({ on, onClick, disabled, label }: ToggleProps) => (
  <button
    type="button"
    role="switch"
    aria-checked={!!on}
    aria-label={label}
    onClick={onClick}
    disabled={disabled}
    className={`switch ${on ? 'is-on' : ''}`}
  />
);

export default Toggle;
