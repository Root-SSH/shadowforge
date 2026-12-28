import React from 'react';

interface HologramOrbProps {
  color?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  active?: boolean;
  pulse?: boolean;
}

export const HologramOrb: React.FC<HologramOrbProps> = ({
  color = '#00F5FF',
  size = 'md',
  active = true,
  pulse = true,
}) => {
  const sizeClasses = {
    sm: 'w-6 h-6',
    md: 'w-8 h-8',
    lg: 'w-12 h-12',
    xl: 'w-20 h-20',
  }[size];

  const ringSizes = {
    sm: 'border-[1px]',
    md: 'border-[1.5px]',
    lg: 'border-2',
    xl: 'border-[3px]',
  }[size];

  return (
    <div className={`relative flex items-center justify-center ${sizeClasses} select-none pointer-events-none`}>
      {/* Core ambient bloom */}
      <div
        className="absolute inset-0 rounded-full blur-md opacity-60"
        style={{ backgroundColor: color }}
      />

      {/* Rotating Outer Gyro Ring */}
      <div
        className={`absolute inset-0 rounded-full ${ringSizes} border-dashed animate-spin`}
        style={{
          borderColor: color,
          animationDuration: active ? '8s' : '20s',
          animationTimingFunction: 'linear',
          opacity: 0.8,
        }}
      />

      {/* Inner Counter-Rotating Orbit Ring */}
      <div
        className={`absolute inset-[15%] rounded-full ${ringSizes} animate-spin`}
        style={{
          borderTopColor: color,
          borderRightColor: 'transparent',
          borderBottomColor: color,
          borderLeftColor: 'transparent',
          animationDuration: active ? '5s' : '12s',
          animationDirection: 'reverse',
          animationTimingFunction: 'linear',
          opacity: 0.9,
        }}
      />

      {/* Glowing Central Nucleus */}
      <div
        className={`w-[40%] h-[40%] rounded-full shadow-[0_0_15px_${color}] ${
          pulse && active ? 'animate-pulse' : ''
        }`}
        style={{ backgroundColor: color }}
      />

      {/* Micro tech crosshairs overlay */}
      <div className="absolute inset-0 flex items-center justify-center opacity-30">
        <div className="w-full h-[1px] bg-white absolute" />
        <div className="h-full w-[1px] bg-white absolute" />
      </div>
    </div>
  );
};
