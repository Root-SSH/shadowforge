import React from 'react';
import { RiskLevel } from '../../types';

interface CyberBadgeProps {
  level?: RiskLevel;
  text?: string;
  size?: 'sm' | 'md';
  pulse?: boolean;
  variant?: 'cyan' | 'magenta' | 'amber' | 'emerald' | 'default';
  icon?: React.ReactNode;
}

export const CyberBadge: React.FC<CyberBadgeProps> = ({
  level,
  text,
  size = 'sm',
  pulse = false,
  variant,
  icon
}) => {
  const displayLabel = text || level || 'INFO';
  
  let themeStyle = 'bg-[#00F5FF]/10 text-[#00F5FF] border-[#00F5FF]/30';

  if (level === 'CRITICAL' || variant === 'magenta') {
    themeStyle = 'bg-[#FF007A]/15 text-[#FF3399] border-[#FF007A]/40 shadow-[0_0_12px_rgba(255,0,122,0.25)]';
  } else if (level === 'HIGH' || variant === 'amber') {
    themeStyle = 'bg-[#F59E0B]/15 text-[#F59E0B] border-[#F59E0B]/40 shadow-[0_0_10px_rgba(245,158,11,0.2)]';
  } else if (level === 'MEDIUM') {
    themeStyle = 'bg-[#EAB308]/15 text-[#EAB308] border-[#EAB308]/30';
  } else if (level === 'LOW') {
    themeStyle = 'bg-[#3B82F6]/15 text-[#60A5FA] border-[#3B82F6]/30';
  } else if (level === 'SECURE' || variant === 'emerald') {
    themeStyle = 'bg-[#10B981]/15 text-[#34D399] border-[#10B981]/40 shadow-[0_0_10px_rgba(16,185,129,0.2)]';
  } else if (variant === 'cyan') {
    themeStyle = 'bg-[#00F5FF]/15 text-[#00F5FF] border-[#00F5FF]/40 shadow-[0_0_10px_rgba(0,245,255,0.2)]';
  }

  const sizeStyle = size === 'sm' ? 'px-2 py-0.5 text-[10px]' : 'px-3 py-1 text-xs';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded font-mono uppercase tracking-wider font-semibold border backdrop-blur-sm ${sizeStyle} ${themeStyle}`}
    >
      {pulse && (
        <span className="relative flex h-2 w-2">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 bg-current"></span>
          <span className="relative inline-flex rounded-full h-2 w-2 bg-current"></span>
        </span>
      )}
      {icon && <span className="w-3.5 h-3.5 flex items-center justify-center">{icon}</span>}
      {displayLabel}
    </span>
  );
};
