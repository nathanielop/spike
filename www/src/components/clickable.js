import clsx from 'clsx';

const Clickable = ({ onClick, to, children, resetColor, resetDisplay }) => {
  const Component = onClick ? 'button' : 'a';
  return (
    <Component
      onclick={onClick}
      to={to}
      className={clsx(
        'cursor-pointer',
        resetDisplay ? 'block' : 'inline-block',
        !resetColor && 'text-orange-500 hover:text-orange-600'
      )}
    >
      {children}
    </Component>
  );
};

export default Clickable;
