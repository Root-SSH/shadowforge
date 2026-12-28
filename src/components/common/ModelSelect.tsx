import React from 'react';
import { useShadowStore } from '../../stores/useShadowStore';
import { ModelTarget } from '../../types';

interface ModelSelectProps {
  value: ModelTarget | null;
  onChange: (target: ModelTarget | null) => void;
  className?: string;
}

export const ModelSelect: React.FC<ModelSelectProps> = ({ value, onChange, className = '' }) => {
  const providers = useShadowStore((s) => s.providers);
  const catalog = useShadowStore((s) => s.catalog);
  const activeModel = useShadowStore((s) => s.activeModel);

  const enabled = providers.filter((p) => p.enabled);
  const known = new Set<string>();
  const groups: React.ReactNode[] = [];

  for (const p of enabled) {
    const ids = new Set<string>();
    for (const m of catalog[p.id]?.models ?? []) ids.add(m.id);
    if (p.defaultModel) ids.add(p.defaultModel);
    if (value?.providerId === p.id) ids.add(value.modelId);
    const sorted = Array.from(ids).sort((a, b) => a.localeCompare(b));
    if (sorted.length === 0) continue;
    for (const id of sorted) known.add(`${p.id}::${id}`);
    groups.push(
      <optgroup key={p.id} label={p.name}>
        {sorted.map((id) => (
          <option key={id} value={`${p.id}::${id}`}>
            {id}
          </option>
        ))}
      </optgroup>
    );
  }

  const currentValue = value ? `${value.providerId}::${value.modelId}` : '';
  const missingValue = value && !known.has(currentValue);

  const handleChange = (raw: string) => {
    if (!raw) {
      onChange(null);
      return;
    }
    const idx = raw.indexOf('::');
    if (idx <= 0) return;
    onChange({ providerId: raw.slice(0, idx), modelId: raw.slice(idx + 2) });
  };

  return (
    <select
      value={currentValue}
      onChange={(e) => handleChange(e.target.value)}
      className={`w-full min-w-0 rounded-lg bg-black/70 border border-white/15 px-2.5 py-2 text-base sm:text-xs font-mono text-slate-200 focus:outline-none focus:border-[#00F5FF] ${className}`}
    >
      <option value="">{activeModel ? `Use default (${activeModel.modelId})` : 'Use default model'}</option>
      {missingValue && (
        <option value={currentValue}>{value!.modelId} (provider missing)</option>
      )}
      {groups}
    </select>
  );
};
