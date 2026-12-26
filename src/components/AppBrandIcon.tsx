import React from "react";

export const AppBrandIcon: React.FC<{ className?: string }> = ({
  className = "h-8 w-8 shrink-0",
}) => {
  return (
    <svg viewBox="0 0 1024 1024" className={className} aria-hidden="true">
      <path
        d="M 64.00 170.00 A 714.14 714.14 0 0 0 960.00 170.00 L 960.00 672.00 A 152.00 152.00 0 0 1 808.00 824.00 L 216.00 824.00 A 152.00 152.00 0 0 1 64.00 672.00 Z"
        fill="#0EA5E9"
      />
      <rect
        x="274.00"
        y="480.00"
        width="476.00"
        height="204.00"
        rx="102.00"
        fill="#FFFFFF"
      />
      <circle cx="512.00" cy="582.00" r="66.00" fill="#09090B" />
    </svg>
  );
};
