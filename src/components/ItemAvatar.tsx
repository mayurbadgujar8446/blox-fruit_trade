'use client';

import { useState } from 'react';
import { fruitEmoji, rarityColor } from '@/lib/format';

interface ItemAvatarProps {
  name: string;
  image?: string | null;
  rarity?: string | null;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_MAP = {
  sm: 'w-8 h-8 text-base rounded-lg',
  md: 'w-11 h-11 text-xl rounded-xl',
  lg: 'w-14 h-14 text-2xl rounded-xl',
  xl: 'w-20 h-20 text-4xl rounded-2xl',
};

export function ItemAvatar({
  name,
  image,
  rarity,
  size = 'md',
  className = '',
}: ItemAvatarProps) {
  const [failed, setFailed] = useState(false);
  const accent = rarityColor(rarity);
  const src =
    image && image.startsWith('https://bloxfruitsvalues.com/media/')
      ? `/api/image?url=${encodeURIComponent(image)}`
      : image;

  return (
    <div
      className={`relative shrink-0 overflow-hidden flex items-center justify-center bg-inset border ${SIZE_MAP[size]} ${className}`}
      style={{
        borderColor: `${accent}88`,
        boxShadow: `inset 0 0 18px ${accent}22`,
      }}
    >
      {src && !failed ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={name}
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
          className="w-full h-full object-contain p-1"
        />
      ) : (
        <span aria-hidden="true" className="leading-none select-none">
          {fruitEmoji(name)}
        </span>
      )}
    </div>
  );
}
