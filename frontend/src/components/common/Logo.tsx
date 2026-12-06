import React, { useId } from 'react';

interface LogoProps {
  collapsed?: boolean;
  size?: 'sm' | 'md' | 'lg';
  variant?: 'default' | 'sidebar';
  showTagline?: boolean;
}

export const LogoMark: React.FC<{
  size?: 'sm' | 'md' | 'lg';
  variant?: 'default' | 'sidebar';
}> = ({ size = 'md', variant = 'default' }) => {
  const uid = useId().replace(/:/g, '');
  const bgId = `ep-bg-${uid}`;
  const wingId = `ep-wing-${uid}`;
  const dimensions =
    size === 'sm' ? 'w-8 h-8' : size === 'lg' ? 'w-11 h-11' : 'w-9 h-9';
  const isSidebar = variant === 'sidebar';

  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`${dimensions} shrink-0 drop-shadow-xs`}
    >
      <defs>
        <linearGradient id={bgId} x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={isSidebar ? '#7C74FF' : '#635BFF'} />
          <stop offset="100%" stopColor={isSidebar ? '#4F46C8' : '#3730A3'} />
        </linearGradient>
        <linearGradient id={wingId} x1="18" y1="12" x2="26" y2="31" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#EEF2FF" />
          <stop offset="100%" stopColor="#C7D2FE" />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="38" height="38" rx="11" fill={`url(#${bgId})`} />
      <rect
        x="1.5"
        y="1.5"
        width="37"
        height="37"
        rx="10.5"
        stroke="#FFFFFF"
        strokeOpacity={isSidebar ? '0.32' : '0.22'}
      />
      {/* Upper Pilot Wing */}
      <path d="M9.5 19.5L29.5 10.5L17.8 22.2L9.5 19.5Z" fill="#FFFFFF" />
      {/* Lower Pilot Wing */}
      <path d="M29.5 10.5L20.5 30.5L17.8 22.2L29.5 10.5Z" fill={`url(#${wingId})`} />
      {/* Precision Fold Accent */}
      <path d="M17.8 22.2L29.5 10.5L19.4 23.6L17.8 22.2Z" fill="#A5B4FC" fillOpacity="0.45" />
      {/* AI North Star Glint */}
      <path
        d="M11.5 8.2C11.85 10.05 12.95 11.15 14.8 11.5C12.95 11.85 11.85 12.95 11.5 14.8C11.15 12.95 10.05 11.85 8.2 11.5C10.05 11.15 11.15 10.05 11.5 8.2Z"
        fill="#DDD6FE"
      />
    </svg>
  );
};

export const Logo: React.FC<LogoProps> = ({
  collapsed = false,
  size = 'md',
  variant = 'default',
  showTagline = true,
}) => {
  const textSize =
    size === 'sm' ? 'text-base' : size === 'lg' ? 'text-xl' : 'text-lg';
  const isSidebar = variant === 'sidebar';

  return (
    <div className="flex items-center gap-2.5 select-none">
      <LogoMark size={size} variant={variant} />
      {!collapsed && (
        <div className="flex flex-col leading-none">
          <div className="flex items-center gap-1.5">
            <span
              className={`${textSize} font-bold tracking-tight ${
                isSidebar ? 'text-white' : 'text-text'
              }`}
              style={{ fontFamily: 'var(--font-display)' }}
            >
              EduPilot
            </span>
            <span
              className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold tracking-wider uppercase ${
                isSidebar
                  ? 'bg-white/15 text-white border border-white/20'
                  : 'bg-primary-soft text-primary border border-primary/20'
              }`}
            >
              AI
            </span>
          </div>
          {showTagline && (
            <span
              className={`text-[11px] font-medium mt-0.5 ${
                isSidebar ? 'text-sidebar-text/80' : 'text-muted'
              }`}
            >
              Adaptive study engine
            </span>
          )}
        </div>
      )}
    </div>
  );
};
