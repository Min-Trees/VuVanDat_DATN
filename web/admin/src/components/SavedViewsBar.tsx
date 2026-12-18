import { useState } from 'react';
import { Button, Input } from '@vdbus/design-system';
import { SavedView } from '../hooks/useServerTable';

export interface ActiveChip {
  key: string;
  label: string;
  onRemove: () => void;
}

interface SavedViewsBarProps<F> {
  chips: ActiveChip[];
  savedViews: SavedView<F>[];
  onResetAll: () => void;
  onSaveView: (name: string) => void;
  onApplyView: (view: SavedView<F>) => void;
  onDeleteView: (id: string) => void;
}

export function SavedViewsBar<F>({
  chips,
  savedViews,
  onResetAll,
  onSaveView,
  onApplyView,
  onDeleteView,
}: SavedViewsBarProps<F>) {
  const [viewName, setViewName] = useState('');
  const [showSave, setShowSave] = useState(false);

  const handleSave = () => {
    if (!viewName.trim()) return;
    onSaveView(viewName);
    setViewName('');
    setShowSave(false);
  };

  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--vdbus-space-2)', marginBottom: 'var(--vdbus-space-3)' }}>
      {savedViews.map((v) => (
        <span
          key={v.id}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            padding: '3px 10px',
            borderRadius: 'var(--vdbus-radius-full)',
            border: '1px solid var(--vdbus-color-border-default)',
            backgroundColor: 'var(--vdbus-color-bg-surface)',
            fontSize: 'var(--vdbus-font-size-xs)',
          }}
        >
          <button
            type="button"
            onClick={() => onApplyView(v)}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--vdbus-color-primary)', fontWeight: 600, padding: 0 }}
          >
            {v.name}
          </button>
          <button
            type="button"
            onClick={() => onDeleteView(v.id)}
            aria-label={`Xóa chế độ xem ${v.name}`}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--vdbus-color-text-muted)', padding: 0 }}
          >
            ×
          </button>
        </span>
      ))}

      {chips.map((c) => (
        <span
          key={c.key}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            padding: '3px 10px',
            borderRadius: 'var(--vdbus-radius-full)',
            backgroundColor: 'var(--vdbus-color-primary-subtle)',
            color: 'var(--vdbus-color-primary)',
            fontSize: 'var(--vdbus-font-size-xs)',
            fontWeight: 500,
          }}
        >
          {c.label}
          <button
            type="button"
            onClick={c.onRemove}
            aria-label={`Bỏ lọc ${c.label}`}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--vdbus-color-primary)', padding: 0 }}
          >
            ×
          </button>
        </span>
      ))}

      {chips.length > 0 && (
        <Button variant="ghost" size="sm" onClick={onResetAll}>
          Xóa tất cả
        </Button>
      )}

      {showSave ? (
        <div style={{ display: 'inline-flex', gap: '6px', alignItems: 'center' }}>
          <Input
            size="sm"
            placeholder="Tên chế độ xem..."
            value={viewName}
            onChange={(e) => setViewName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSave()}
          />
          <Button variant="primary" size="sm" onClick={handleSave}>
            Lưu
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setShowSave(false)}>
            Hủy
          </Button>
        </div>
      ) : (
        <Button variant="outline" size="sm" onClick={() => setShowSave(true)}>
          Lưu chế độ xem
        </Button>
      )}
    </div>
  );
}
