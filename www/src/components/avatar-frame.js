import { useState } from 'endr';

export default ({ item }) => {
  const [failedFrame, setFailedFrame] = useState();
  const attributes = item?.attributes ?? {};
  const { frame } = attributes;
  if (!frame) {
    const style = /^\d+$/.test(attributes.borderWidth)
      ? { ...attributes, borderWidth: `${attributes.borderWidth}px` }
      : attributes;
    return <div aria-hidden='true' className='avatar-frame' style={style} />;
  }
  const available =
    typeof frame === 'string' &&
    /^[a-z0-9-]+$/.test(frame) &&
    failedFrame !== frame;
  return (
    <div aria-hidden='true' className='avatar-frame'>
      {available ? (
        <img
          className='avatar-frame-art'
          alt=''
          src={`/frames/${frame}.svg`}
          onerror={() => setFailedFrame(frame)}
        />
      ) : (
        <div className='avatar-frame-fallback' />
      )}
    </div>
  );
};
