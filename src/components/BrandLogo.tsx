import React from 'react';

interface BrandLogoProps {
  className?: string;
  size?: number;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ className = '', size = 34 }) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M20 3L34.72 11.5V28.5L20 37L5.28 28.5V11.5L20 3Z"
        className="fill-[#131916] dark:fill-white stroke-[#0A0E0C]/10 dark:stroke-white/15"
        strokeWidth="1"
      />
      <path
        d="M11.5 25.5V17.2L16.4 20.1L22.1 13.8L28.5 17.5V25.5L23.9 28.1V20.9L21.9 19.7L16.5 25.7L11.5 25.5Z"
        className="fill-[#7CF499] dark:fill-[#0A0E0C]"
      />
      <path
        d="M20 7.2L29.6 12.7L26.1 14.8L20 11.3L13.9 14.8L10.4 12.7L20 7.2Z"
        className="fill-[#7CF499] dark:fill-[#0A0E0C]"
      />
      <circle cx="28.5" cy="12.5" r="2.1" className="fill-[#D6E865] dark:fill-[#5BE486]" />
    </svg>
  );
};
