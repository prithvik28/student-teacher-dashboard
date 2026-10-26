// One button style for the whole app. variant = 'primary' | 'secondary'.
// ...rest passes any other props (onClick, disabled, aria-label) straight to <button>.
export default function Button({ variant = 'primary', type = 'button', children, ...rest }) {
  return (
    <button type={type} className={`btn btn--${variant}`} {...rest}>
      {children}
    </button>
  );
}
