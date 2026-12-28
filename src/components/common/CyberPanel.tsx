import React from 'react';

interface CyberPanelProps {
  children: React.ReactNode;
  className?: string;
  variant?: 'default' | 'interactive' | 'danger' | 'amber' | 'cyan';
  corners?: boolean;
  scanlines?: boolean;
  onClick?: () => void;
  title?: string;
  subtitle?: string;
  badge?: React.ReactNode;
  headerAction?: React.ReactNode;
}

export const CyberPanel: React.FC<CyberPanelProps> = ({
  children,
  className = '',
  variant = 'default',
  corners = false,
  scanlines = false,
  onClick,
  title,
  subtitle,
  badge,
  headerAction,
}) => {
  let baseStyle = 'obsidian-glass rounded-xl text-slate-200 relative overflow-hidden transition-all duration-300';

  if (variant === 'interactive') {
    baseStyle += ' obsidian-glass-interactive cursor-pointer';
  } else if (variant === 'danger') {
    baseStyle += ' obsidian-glass-danger';
  } else if (variant === 'amber') {
    baseStyle = 'rounded-xl text-slate-200 relative overflow-hidden transition-all duration-300 bg-[#15120B]/80 border border-[#F59E0B]/30 shadow-[0_8px_32px_0_rgba(0,0,0,0.6)]';
  } else if (variant === 'cyan') {
    baseStyle = 'rounded-xl text-slate-200 relative overflow-hidden transition-all duration-300 bg-[#0A1A1E]/80 border border-[#00F5FF]/40 shadow-[0_8px_32px_0_rgba(0,245,255,0.1)]';
  }

  return (
    <div className={`${baseStyle} ${className}`} onClick={onClick}>
      {scanlines && <div className="absolute inset-0 scanline-bg pointer-events-none opacity-40 z-0" />}

      {/* Hardware Corner Accent Accents */}
      {corners && (
        <>
          <div className="absolute top-0 left-0 w-3 h-3 border-t-2 border-l-2 border-[#00F5FF]/60 pointer-events-none z-10" />
          <div className="absolute top-0 right-0 w-3 h-3 border-t-2 border-r-2 border-[#00F5FF]/60 pointer-events-none z-10" />
          <div className="absolute bottom-0 left-0 w-3 h-3 border-b-2 border-l-2 border-[#00F5FF]/60 pointer-events-none z-10" />
          <div className="absolute bottom-0 right-0 w-3 h-3 border-b-2 border-r-2 border-[#00F5FF]/60 pointer-events-none z-10" />
        </>
      )}

      {/* Optional Card Header */}
      {(title || badge || headerAction) && (
        <div className="relative z-10 px-5 py-3.5 border-b border-white/5 flex items-center justify-between bg-black/20">
          <div className="flex items-center gap-3">
            <div>
              {title && <h3 className="text-sm font-cyber font-bold tracking-wider text-white flex items-center gap-2">{title}</h3>}
              {subtitle && <p className="text-xs text-slate-400 mt-0.5 font-mono">{subtitle}</p>}
            </div>
            {badge}
          </div>
          {headerAction && <div>{headerAction}</div>}
        </div>
      )}

      {/* Panel Body Content */}
      <div className="relative z-10">{children}</div>
    </div>
  );
};
