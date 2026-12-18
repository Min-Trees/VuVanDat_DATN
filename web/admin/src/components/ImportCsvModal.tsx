import React, { useState } from 'react';
import { Modal, Button, Badge, IconUpload, IconDownload } from '@vdbus/design-system';

export interface ImportRowPreview<T> {
  rowIndex: number;
  data: T;
  error?: string;
}

export interface ImportCsvModalProps<T> {
  isOpen: boolean;
  title: string;
  templateFileName: string;
  templateHeaders: string[];
  sampleRow: string[];
  parseRow: (cells: string[], rowIndex: number) => ImportRowPreview<T>;
  onCommit: (validRows: T[]) => Promise<void>;
  onClose: () => void;
}

function parseCsvLines(text: string): string[][] {
  const clean = text.replace(/^\ufeff/, '').trim();
  if (!clean) return [];
  return clean.split(/\r?\n/).map((line) => {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === ',' && !inQuotes) {
        result.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    result.push(current.trim());
    return result;
  });
}

export function ImportCsvModal<T>({
  isOpen,
  title,
  templateFileName,
  templateHeaders,
  sampleRow,
  parseRow,
  onCommit,
  onClose,
}: ImportCsvModalProps<T>) {
  const [rows, setRows] = useState<ImportRowPreview<T>[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleDownloadTemplate = () => {
    const csv = `\ufeff${templateHeaders.join(',')}\r\n${sampleRow.join(',')}`;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = templateFileName;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? '');
      const parsedLines = parseCsvLines(text);
      if (parsedLines.length <= 1) {
        setRows([]);
        return;
      }
      const preview = parsedLines.slice(1).map((cells, idx) => parseRow(cells, idx + 2));
      setRows(preview);
    };
    reader.readAsText(file, 'UTF-8');
  };

  const validRows = rows.filter((r) => !r.error).map((r) => r.data);
  const errorRows = rows.filter((r) => Boolean(r.error));

  const handleConfirm = async () => {
    if (validRows.length === 0) return;
    setIsSubmitting(true);
    try {
      await onCommit(validRows);
      setRows([]);
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      size="lg"
      footer={
        <>
          <Button variant="outline" size="sm" onClick={onClose}>
            Đóng
          </Button>
          <Button
            variant="primary"
            size="sm"
            disabled={validRows.length === 0 || errorRows.length > 0}
            isLoading={isSubmitting}
            onClick={handleConfirm}
          >
            <IconUpload size={14} /> Nhập {validRows.length} dòng hợp lệ
          </Button>
        </>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--vdbus-space-3)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 'var(--vdbus-space-2)' }}>
          <input type="file" accept=".csv" onChange={handleFileChange} aria-label="Chọn tệp CSV nhập dữ liệu" />
          <Button variant="outline" size="sm" onClick={handleDownloadTemplate}>
            <IconDownload size={14} /> Tải file mẫu CSV
          </Button>
        </div>

        {rows.length > 0 && (
          <>
            <div style={{ display: 'flex', gap: 'var(--vdbus-space-2)' }}>
              <Badge variant="success">Hợp lệ: {validRows.length}</Badge>
              {errorRows.length > 0 && <Badge variant="error">Lỗi: {errorRows.length}</Badge>}
            </div>

            <div style={{ maxHeight: '280px', overflow: 'auto', border: '1px solid var(--vdbus-color-border-subtle)', borderRadius: 'var(--vdbus-radius-md)' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 'var(--vdbus-font-size-xs)' }}>
                <thead>
                  <tr style={{ backgroundColor: 'var(--vdbus-color-bg-subtle)' }}>
                    <th style={{ padding: '6px 8px', textAlign: 'left' }}>Dòng</th>
                    <th style={{ padding: '6px 8px', textAlign: 'left' }}>Dữ liệu</th>
                    <th style={{ padding: '6px 8px', textAlign: 'left' }}>Kiểm tra</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.rowIndex} style={{ borderTop: '1px solid var(--vdbus-color-border-subtle)' }}>
                      <td style={{ padding: '6px 8px' }}>#{r.rowIndex}</td>
                      <td style={{ padding: '6px 8px' }}>{JSON.stringify(r.data)}</td>
                      <td style={{ padding: '6px 8px' }}>
                        {r.error ? <Badge variant="error">{r.error}</Badge> : <Badge variant="success">Đạt</Badge>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
