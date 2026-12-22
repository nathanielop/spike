import clsx from 'clsx';

export default ({ className, elRef, ...props }) => (
  <input ref={elRef} className={clsx('field', className)} {...props} />
);
