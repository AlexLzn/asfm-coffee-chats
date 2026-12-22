// Themed wrappers around the React Bits components, so every screen uses the same look.
import GlideSelect from './reactbits/GlideSelect.jsx';
import SpringCheck from './reactbits/SpringCheck.jsx';
import RubberSegment from './reactbits/RubberSegment.jsx';
import StatusMark from './reactbits/StatusMark.jsx';
import SpecularButton from './reactbits/SpecularButton.jsx';

export const C = {
  bg: '#09090b',
  surf: '#121215',
  surf2: '#18181c',
  hi: '#27272d',
  ink: '#fafafa',
  mute: '#a1a1aa',
  accent: '#7cb4ff',
  ok: '#4ade80',
  warn: '#fbbf24',
  bad: '#f87171'
};

/** Dropdown. options: [{value, label, tag?}] with any value type; onChange gets the original value back. */
export function Select({ value, onChange, options, ariaLabel, size = 'md', menuWidth = 220, full = true, placeholder, align = 'left', disabled }) {
  const items = options.map(o => (typeof o === 'object' ? o : { value: o, label: String(o) }));
  return (
    <GlideSelect
      className={full ? 'gs-full' : ''}
      options={items.map(o => ({ value: String(o.value), label: o.label, tag: o.tag }))}
      value={value === undefined || value === null ? '' : String(value)}
      onChange={v => onChange(items.find(o => String(o.value) === v)?.value)}
      ariaLabel={ariaLabel}
      placeholder={placeholder}
      size={size}
      radius={12}
      menuWidth={menuWidth}
      align={align}
      disabled={disabled}
      accentColor={C.accent}
      surfaceColor={C.surf2}
      highlightColor={C.hi}
      textColor={C.ink}
    />
  );
}

export const Check = ({ label, checked, onChange, size = 14 }) => (
  <SpringCheck
    label={label}
    checked={checked}
    onChange={onChange}
    strike="none"
    doneOpacity={1}
    boxSize={20}
    boxRadius={6}
    fontSize={size}
    color={C.ink}
    fillColor={C.ink}
    checkColor={C.bg}
  />
);

export const Segment = ({ items, value, onChange, size = 'sm' }) => (
  <RubberSegment
    items={items}
    value={value}
    onChange={onChange}
    size={size}
    trackColor={C.surf2}
    thumbColor={C.ink}
    textColor={C.mute}
    activeTextColor={C.bg}
    equalSlots={false}
  />
);

export const Status = ({ status, label, size = 18, fontSize = 13.5, progress }) => (
  <StatusMark
    status={status}
    label={label}
    progress={progress}
    size={size}
    fontSize={fontSize}
    color={C.mute}
    doneColor={C.ok}
    errorColor={C.bad}
    strike={false}
  />
);

/** Big glass CTA with the moving edge light. Each one is a WebGL canvas: use for one or two key actions per screen. */
export const Shine = ({ children, size = 'md', ...rest }) => (
  <SpecularButton
    size={size}
    radius={999}
    tint="#ffffff"
    tintOpacity={0.06}
    textColor={C.ink}
    lineColor="#ffffff"
    baseColor="#3f3f46"
    idleIntensity={0.4}
    {...rest}
  >
    {children}
  </SpecularButton>
);
