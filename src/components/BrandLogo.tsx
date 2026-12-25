import React from 'react';

interface BrandLogoProps {
  size?: number;
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ size = 40, className = '' }) => {
  const src = size > 96 ? '/icon-512.png' : '/icon-192.png';

  return (
    <div
      className={`relative shrink-0 overflow-hidden rounded-xl border border-[#2EE58B]/25 bg-[#070B0E] ${className}`}
      style={{ width: size, height: size }}
    >
      <img
        src={src}
        alt="VitaVenture Logo"
        width={size}
        height={size}
        className="block h-full w-full object-cover select-none"
        draggable={false}
      />
    </div>
  );
};
