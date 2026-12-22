import { useEffect, useRef } from 'endr';

export default fn => {
  const ref = useRef(fn);
  useEffect(() => void (ref.current = fn), [fn]);
  return ref.current;
};
