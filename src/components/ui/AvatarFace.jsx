import { useState } from 'react';

/**
 * What goes inside an avatar circle: the user's picture, or the initial of their
 * name when there is none or it fails to load. The caller's element keeps the
 * size, shape and colours; the picture fills it.
 */
export default function AvatarFace({ name, src, fallback = 'U' }) {
  const [failedSrc, setFailedSrc] = useState(null);
  if (src && failedSrc !== src) {
    return (
      <img
        src={src}
        alt=""
        // Google's picture host may refuse requests that carry a referrer
        referrerPolicy="no-referrer"
        loading="lazy"
        draggable={false}
        onError={() => setFailedSrc(src)}
        className="w-full h-full object-cover rounded-[inherit]"
      />
    );
  }
  return name?.trim()?.charAt(0)?.toUpperCase() || fallback;
}
