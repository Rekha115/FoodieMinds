import { useState } from 'react';
import { FOOD_IMAGES } from '../assets/media';
import { IconCamera } from './Icons';

interface PhotoSlotProps {
  imageKey: string;
  imageUrl?: string;
  label: string;
  className?: string;
  allowReplace?: boolean;
}

export function PhotoSlot({
  imageKey,
  imageUrl,
  label,
  className = ''
}: PhotoSlotProps) {
  const [externalBroken, setExternalBroken] = useState(false);

  const validExternal = imageUrl && !externalBroken ? imageUrl : undefined;
  const src = validExternal || FOOD_IMAGES[imageKey];

  return (
    <div
      className={`ph ${className} ${src ? 'has' : ''}`.trim()}
      style={src ? { backgroundImage: `url('${src}')` } : undefined}
      aria-label={label}
    >
      {imageUrl && !externalBroken && (
        <img
          src={imageUrl}
          alt=""
          style={{ display: 'none' }}
          onError={() => setExternalBroken(true)}
        />
      )}
      <span>{label}</span>
      <IconCamera />
    </div>
  );
}
