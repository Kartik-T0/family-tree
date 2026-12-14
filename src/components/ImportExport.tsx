import { useEffect, useId, useRef, useState } from 'react';
import { getNodesBounds, getViewportForBounds } from '@xyflow/react';
import { toPng, toSvg } from 'html-to-image';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileCode2,
  FileJson,
  Image as ImageIcon,
  Upload,
  X,
} from 'lucide-react';
import type { AppFlowNode, FamilyTreeData } from '../types/family';
import { serializeFamilyJson, validateAndParseFamilyJson } from '../utils/validation';

export type ImportExportMode = 'import' | 'export' | null;

interface ImportExportProps {
  mode: ImportExportMode;
  activeTreeName: string;
  treeData: FamilyTreeData;
  nodes: AppFlowNode[];
  flowContainerRef: React.RefObject<HTMLDivElement>;
  onClose: () => void;
  onImportSuccess: (newData: FamilyTreeData, suggestedName?: string) => void;
  onNotify: (message: string) => void;
}

function triggerDownload(url: string, filename: string) {
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function ImportExport({
  mode,
  activeTreeName,
  treeData,
  nodes,
  flowContainerRef,
  onClose,
  onImportSuccess,
  onNotify,
}: ImportExportProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const titleId = useId();
  const textareaId = useId();

  const [rawJsonInput, setRawJsonInput] = useState('');
  const [selectedFileName, setSelectedFileName] = useState('');
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [parsedPreview, setParsedPreview] = useState<FamilyTreeData | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [exportBusy, setExportBusy] = useState<'png' | 'svg' | null>(null);
  const [exportError, setExportError] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (!mode) {
      if (dialog.open) dialog.close();
      return;
    }

    setRawJsonInput('');
    setSelectedFileName('');
    setValidationErrors([]);
    setParsedPreview(null);
    setExportError('');
    setExportBusy(null);

    if (!dialog.open) {
      dialog.showModal();
    }
  }, [mode]);

  // Light-dismiss fallback for browsers without native closedby support
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = '';
      onClose();
    };
    dialog.addEventListener('close', handleClose);

    const supportsClosedBy = 'closedBy' in HTMLDialogElement.prototype;
    const handleBackdropClick = (event: MouseEvent) => {
      if (supportsClosedBy) return;
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      const inside =
        rect.top <= event.clientY &&
        event.clientY <= rect.top + rect.height &&
        rect.left <= event.clientX &&
        event.clientX <= rect.left + rect.width;
      if (!inside) dialog.close();
    };

    dialog.addEventListener('click', handleBackdropClick);
    return () => {
      dialog.removeEventListener('close', handleClose);
      dialog.removeEventListener('click', handleBackdropClick);
    };
  }, [onClose]);

  const evaluateJsonText = (text: string, filename = '') => {
    setRawJsonInput(text);
    if (filename) setSelectedFileName(filename);

    if (!text.trim()) {
      setValidationErrors([]);
      setParsedPreview(null);
      return;
    }

    const result = validateAndParseFamilyJson(text);
    if (result.valid && result.data) {
      setValidationErrors([]);
      setParsedPreview(result.data);
    } else {
      setParsedPreview(null);
      setValidationErrors(result.errors);
    }
  };

  const handleFileRead = (file: File) => {
    if (!file.name.toLowerCase().endsWith('.json') && file.type !== 'application/json') {
      setValidationErrors(['Please select a valid .json file.']);
      setParsedPreview(null);
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => {
      setValidationErrors(['Unable to read the selected file. Please try again.']);
      setParsedPreview(null);
    };
    reader.onload = () => {
      evaluateJsonText(String(reader.result ?? ''), file.name);
    };
    reader.readAsText(file);
  };

  const handleConfirmImport = () => {
    if (!rawJsonInput.trim()) {
      setValidationErrors(['Please choose a JSON file or paste JSON archive data before importing.']);
      return;
    }
    const result = validateAndParseFamilyJson(rawJsonInput);
    if (!result.valid || !result.data) {
      setValidationErrors(result.errors);
      setParsedPreview(null);
      return;
    }
    const suggestedName =
      result.title ||
      (selectedFileName ? selectedFileName.replace(/\.json$/i, '').trim() : undefined);
    onImportSuccess(result.data, suggestedName);
    dialogRef.current?.close();
    onNotify(
      `Imported ${result.data.members.length} member${
        result.data.members.length === 1 ? '' : 's'
      }.`
    );
  };

  const getFileSlug = () => {
    const slug = activeTreeName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    return slug || 'family-tree';
  };

  const handleExportJson = () => {
    const jsonString = serializeFamilyJson(treeData, activeTreeName);
    const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const dateStamp = new Date().toISOString().slice(0, 10);
    triggerDownload(url, `${getFileSlug()}-${dateStamp}.json`);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    dialogRef.current?.close();
    onNotify('Downloaded JSON.');
  };

  const handleExportVisual = async (format: 'png' | 'svg') => {
    if (nodes.length === 0) {
      setExportError('Add at least one family member before exporting an image.');
      return;
    }

    const viewportEl = flowContainerRef.current?.querySelector<HTMLElement>(
      '.react-flow__viewport'
    );
    if (!viewportEl) {
      setExportError('Unable to locate the family tree canvas.');
      return;
    }

    setExportBusy(format);
    setExportError('');

    try {
      const bounds = getNodesBounds(nodes);
      const imageWidth = Math.max(900, Math.ceil(bounds.width + 180));
      const imageHeight = Math.max(600, Math.ceil(bounds.height + 180));
      const exportViewport = getViewportForBounds(
        bounds,
        imageWidth,
        imageHeight,
        0.2,
        1.5,
        0.12
      );

      const commonOptions = {
        backgroundColor: '#FAF9F6',
        width: imageWidth,
        height: imageHeight,
        filter: (domNode: HTMLElement) =>
          !(domNode instanceof HTMLElement && domNode.dataset?.exportIgnore === 'true'),
        style: {
          width: `${imageWidth}px`,
          height: `${imageHeight}px`,
          transform: `translate(${exportViewport.x}px, ${exportViewport.y}px) scale(${exportViewport.zoom})`,
        },
      };

      const renderFn = format === 'png' ? toPng : toSvg;
      let dataUrl: string;
      try {
        dataUrl = await renderFn(viewportEl, {
          ...commonOptions,
          pixelRatio: format === 'png' ? 2 : 1,
        });
      } catch {
        // Graceful fallback skipping external webfont stylesheet embedding if blocked by CORS
        dataUrl = await renderFn(viewportEl, {
          ...commonOptions,
          pixelRatio: format === 'png' ? 2 : 1,
          skipFonts: true,
        });
      }

      const dateStamp = new Date().toISOString().slice(0, 10);
      triggerDownload(dataUrl, `${getFileSlug()}-${dateStamp}.${format}`);
      dialogRef.current?.close();
      onNotify(`Exported family tree as ${format.toUpperCase()}.`);
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : `Failed to export ${format.toUpperCase()} image.`
      );
    } finally {
      setExportBusy(null);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby={titleId}
      className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-2xl border border-canvas-border bg-canvas p-0 text-ink shadow-floating"
    >
      {mode === 'import' && (
        <div className="flex max-h-[88vh] flex-col">
          <div className="flex items-center justify-between border-b border-canvas-border px-6 py-4">
            <div>
              <h1 id={titleId} className="font-serif text-xl font-medium text-ink">
                Import JSON
              </h1>
              <p className="mt-0.5 text-xs text-ink-subtle">
                Upload a .json tree file or paste JSON below.
              </p>
            </div>
            <button
              type="button"
              aria-label="Close dialog"
              onClick={() => dialogRef.current?.close()}
              className="flex h-8 w-8 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-canvas-subtle hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="overflow-y-auto px-6 py-5">
            {/* File Dropzone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                const file = e.dataTransfer.files?.[0];
                if (file) handleFileRead(file);
              }}
              className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-6 text-center transition-colors ${
                isDragging
                  ? 'border-union-accent bg-union-surface/50'
                  : 'border-canvas-border bg-white/80 hover:border-stone-300'
              }`}
            >
              <Upload className="mb-2 h-6 w-6 text-ink-muted" strokeWidth={1.7} />
              <p className="text-xs font-medium text-ink">
                {selectedFileName
                  ? `Selected: ${selectedFileName}`
                  : 'Drop a .json file here'}
              </p>

              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFileRead(file);
                  e.target.value = '';
                }}
                className="sr-only"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="mt-3 rounded-lg border border-canvas-border bg-canvas px-3.5 py-1.5 text-xs font-semibold text-ink transition-colors hover:bg-canvas-subtle active:scale-95"
              >
                Choose JSON File
              </button>
            </div>

            {/* Direct JSON Paste / Inspector */}
            <div className="mt-4">
              <label
                htmlFor={textareaId}
                className="mb-1.5 block text-xs font-semibold text-ink"
              >
                Or paste / inspect JSON data
              </label>
              <textarea
                id={textareaId}
                rows={5}
                spellCheck={false}
                placeholder='{"members": [...], "relationships": [...]}'
                value={rawJsonInput}
                onChange={(e) => evaluateJsonText(e.target.value)}
                className="w-full rounded-xl border border-canvas-border bg-white p-3 font-mono text-xs text-ink placeholder:text-ink-subtle/60"
              />
            </div>

            {/* Validation Feedback */}
            {validationErrors.length > 0 && (
              <div
                role="alert"
                className="mt-4 rounded-xl border border-rose-200 bg-rose-50/90 p-3.5 text-rose-800"
              >
                <div className="flex items-center gap-2 text-xs font-semibold">
                  <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
                  <span>Unable to import file</span>
                </div>
                <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs leading-relaxed">
                  {validationErrors.slice(0, 5).map((err, idx) => (
                    <li key={idx}>{err}</li>
                  ))}
                  {validationErrors.length > 5 && (
                    <li>...and {validationErrors.length - 5} more validation issue(s).</li>
                  )}
                </ul>
              </div>
            )}

            {parsedPreview && validationErrors.length === 0 && (
              <div
                role="status"
                className="mt-4 flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/80 px-3.5 py-2.5 text-xs text-emerald-900"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                <span>
                  Found <strong>{parsedPreview.members.length}</strong> member
                  {parsedPreview.members.length === 1 ? '' : 's'} and{' '}
                  <strong>{parsedPreview.relationships.length}</strong> relationship
                  {parsedPreview.relationships.length === 1 ? '' : 's'}.
                </span>
              </div>
            )}

            <div className="mt-6 flex items-center justify-end gap-2.5 border-t border-canvas-border pt-4">
              <button
                type="button"
                onClick={() => dialogRef.current?.close()}
                className="rounded-xl border border-canvas-border bg-white px-4 py-2 text-xs font-semibold text-ink-muted transition-colors hover:bg-canvas-subtle hover:text-ink"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmImport}
                className="rounded-xl bg-ink px-5 py-2 text-xs font-semibold text-canvas shadow-sm transition-colors hover:bg-stone-800 active:scale-[0.98]"
              >
                Import Family Tree
              </button>
            </div>
          </div>
        </div>
      )}

      {mode === 'export' && (
        <div className="flex flex-col">
          <div className="flex items-center justify-between border-b border-canvas-border px-6 py-4">
            <div>
              <h1 id={titleId} className="font-serif text-xl font-medium text-ink">
                Export Tree
              </h1>
              <p className="mt-0.5 text-xs text-ink-subtle">
                Download as JSON data or an image.
              </p>
            </div>
            <button
              type="button"
              aria-label="Close dialog"
              onClick={() => dialogRef.current?.close()}
              className="flex h-8 w-8 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-canvas-subtle hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="space-y-2.5 px-6 py-5">
            {/* JSON Export */}
            <button
              type="button"
              onClick={handleExportJson}
              className="flex w-full items-center justify-between rounded-xl border border-canvas-border bg-white p-4 text-left transition-all hover:border-stone-400 hover:shadow-sm active:scale-[0.99]"
            >
              <div className="flex items-center gap-3.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-union-surface text-union-deep">
                  <FileJson className="h-5 w-5" strokeWidth={1.8} />
                </div>
                <div>
                  <p className="text-sm font-semibold text-ink">JSON File (.json)</p>
                  <p className="mt-0.5 text-xs text-ink-subtle">
                    Saves all {treeData.members.length} members, photos, notes, and relationships
                    so you can import them again later.
                  </p>
                </div>
              </div>
              <Download className="h-4 w-4 shrink-0 text-ink-muted" />
            </button>

            {/* PNG Export */}
            <button
              type="button"
              disabled={exportBusy !== null || treeData.members.length === 0}
              onClick={() => handleExportVisual('png')}
              className="flex w-full items-center justify-between rounded-xl border border-canvas-border bg-white p-4 text-left transition-all hover:border-stone-400 hover:shadow-sm active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <div className="flex items-center gap-3.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-male-surface text-male-text">
                  <ImageIcon className="h-5 w-5" strokeWidth={1.8} />
                </div>
                <div>
                  <p className="text-sm font-semibold text-ink">
                    {exportBusy === 'png' ? 'Rendering PNG...' : 'PNG Image (.png)'}
                  </p>
                  <p className="mt-0.5 text-xs text-ink-subtle">
                    2x resolution image of the full tree.
                  </p>
                </div>
              </div>
              <Download className="h-4 w-4 shrink-0 text-ink-muted" />
            </button>

            {/* SVG Export */}
            <button
              type="button"
              disabled={exportBusy !== null || treeData.members.length === 0}
              onClick={() => handleExportVisual('svg')}
              className="flex w-full items-center justify-between rounded-xl border border-canvas-border bg-white p-4 text-left transition-all hover:border-stone-400 hover:shadow-sm active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <div className="flex items-center gap-3.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-female-surface text-female-text">
                  <FileCode2 className="h-5 w-5" strokeWidth={1.8} />
                </div>
                <div>
                  <p className="text-sm font-semibold text-ink">
                    {exportBusy === 'svg' ? 'Rendering SVG...' : 'SVG Vector (.svg)'}
                  </p>
                  <p className="mt-0.5 text-xs text-ink-subtle">
                    Scalable vector file for printing or editing.
                  </p>
                </div>
              </div>
              <Download className="h-4 w-4 shrink-0 text-ink-muted" />
            </button>

            {exportError && (
              <p role="alert" className="pt-1 text-xs text-rose-600">
                {exportError}
              </p>
            )}
          </div>
        </div>
      )}
    </dialog>
  );
}
