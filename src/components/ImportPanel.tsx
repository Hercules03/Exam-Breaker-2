import { useState, useRef, useCallback } from 'react';
import { Upload, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { ParseError } from '../types/index';
import { useImportCSV } from '../hooks/useImport';
import { SampleBankService, SAMPLE_BANK_LABEL } from '../services/SampleBankService';

export function describeParseError(err: ParseError): string {
  switch (err.type) {
    case 'missingFieldId':
      return 'missing question number';
    case 'missingFieldQuestion':
      return 'missing question text';
    case 'missingFieldAnswer':
      return 'missing one or more options';
    case 'missingFieldDomain':
      return 'missing domain';
    case 'invalidAnswerFormat':
      return `answer "${err.value}" is not A–D`;
    case 'malformedRow':
      return 'malformed quoting';
    case 'headerMismatch':
      return `header row is missing ${err.missing.join(', ')}`;
    case 'encodingError':
      return err.details;
  }
}

interface ImportPanelProps {
  onImported?: (result: { questionsImported: number; questionsSkipped: number }) => void;
  /** Offer the bundled sample bank alongside the file picker. */
  offerSample?: boolean;
}

export function ImportPanel({ onImported, offerSample = false }: ImportPanelProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [sampleLoading, setSampleLoading] = useState(false);
  const [sampleError, setSampleError] = useState<string | null>(null);
  const { importFromFile, importing, error, parseErrors, result, reset } = useImportCSV();

  const headerError = parseErrors.find((e) => e.type === 'headerMismatch');
  const rowErrors = parseErrors.filter((e) => e.type !== 'headerMismatch' && 'row' in e);

  const choose = useCallback(
    (next: File | null) => {
      setFile(next);
      setSampleError(null);
      reset();
    },
    [reset]
  );

  const runImport = useCallback(async () => {
    if (!file) return;
    try {
      const outcome = await importFromFile(file);
      if (outcome.questionsImported > 0) {
        onImported?.({
          questionsImported: outcome.questionsImported,
          questionsSkipped: outcome.questionsSkipped,
        });
      }
      setFile(null);
      if (inputRef.current) inputRef.current.value = '';
    } catch {
      // surfaced through `error`
    }
  }, [file, importFromFile, onImported]);

  const loadSample = useCallback(async () => {
    setSampleLoading(true);
    setSampleError(null);
    try {
      const outcome = await SampleBankService.load();
      onImported?.(outcome);
    } catch (err) {
      setSampleError(err instanceof Error ? err.message : 'The sample bank could not be loaded.');
    } finally {
      setSampleLoading(false);
    }
  }, [onImported]);

  return (
    <div className="flex flex-col gap-4">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const dropped = e.dataTransfer.files?.[0];
          if (dropped) choose(dropped);
        }}
        className={`rounded-card border border-dashed px-6 py-9 text-center transition-colors ${
          dragging || file ? 'border-accent bg-accent-wash' : 'border-chip-border bg-paper'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".csv"
          id="csv-file-upload"
          className="hidden"
          onChange={(e) => choose(e.target.files?.[0] ?? null)}
        />
        <label htmlFor="csv-file-upload" className="flex cursor-pointer flex-col items-center gap-2.5">
          <Upload className={`h-6 w-6 ${file ? 'text-accent' : 'text-faint'}`} />
          <span className="text-[14.5px] font-medium text-ink">
            {file ? file.name : 'Drop a CSV here, or choose a file'}
          </span>
          <span className="text-[12px] text-faint">v2 format · UTF-8</span>
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          onClick={runImport}
          disabled={!file || importing}
          className="rounded-ctl bg-accent px-4 py-2.5 text-[13px] font-semibold text-white hover:bg-accent-hover disabled:bg-chip disabled:text-faint"
        >
          {importing ? 'Importing…' : 'Import questions'}
        </button>
        <button
          onClick={() => SampleBankService.downloadTemplate()}
          className="text-[13px] font-semibold text-accent"
        >
          Download the template
        </button>
        {offerSample && (
          <>
            <span className="text-faint">·</span>
            <button
              onClick={loadSample}
              disabled={sampleLoading}
              className="text-[13px] font-semibold text-accent disabled:text-faint"
            >
              {sampleLoading ? 'Loading…' : `Start with the ${SAMPLE_BANK_LABEL}`}
            </button>
          </>
        )}
      </div>

      {sampleError && <ErrorNote title="The sample could not be loaded" detail={sampleError} />}

      {headerError && headerError.type === 'headerMismatch' && (
        <div className="rounded-card border border-alert-border bg-alert-wash p-5">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-[18px] w-[18px] flex-shrink-0 text-alert" />
            <div className="min-w-0">
              <h4 className="text-[15px] font-semibold text-ink">The file could not be read</h4>
              <p className="mt-1.5 text-[13.5px] leading-[1.6] text-muted">
                The header row does not match the v2 format.{' '}
                {headerError.missing.length === 1
                  ? 'One expected column is missing: '
                  : `${headerError.missing.length} expected columns are missing: `}
                {headerError.missing.map((column, i) => (
                  <span key={column}>
                    {i > 0 && ', '}
                    <span className="font-medium text-ink">{column}</span>
                  </span>
                ))}
                .
              </p>
            </div>
          </div>
          <div className="mt-4 rounded-ctl border border-line bg-card px-3.5 py-3">
            <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.09em] text-faint">
              Found in your file
            </div>
            <div className="overflow-x-auto">
              <code className="whitespace-nowrap font-mono text-[12.5px] text-muted">
                {headerError.found.join(', ')}
              </code>
            </div>
          </div>
        </div>
      )}

      {error && !headerError && <ErrorNote title="The import failed" detail={error} />}

      {result && (
        <div className="overflow-hidden rounded-card border border-line bg-card">
          <div className="flex items-center justify-between border-b border-line-hair px-4 py-3">
            <span className="flex items-center gap-2 text-[14px] font-medium text-ink">
              <CheckCircle2 className="h-[17px] w-[17px] text-accent" />
              {result.questionsImported} rows valid
            </span>
            {result.questionsSkipped > 0 && (
              <span className="text-[13px] text-muted">{result.questionsSkipped} skipped</span>
            )}
          </div>
          {rowErrors.length > 0 && (
            <div className="flex items-start gap-3 px-4 py-3.5">
              <AlertTriangle className="mt-0.5 h-[17px] w-[17px] flex-shrink-0 text-alert" />
              <div className="min-w-0">
                <div className="text-[13.5px] font-medium text-ink">
                  {rowErrors.length} row{rowErrors.length === 1 ? '' : 's'} skipped
                </div>
                <div className="mt-1 text-[12.5px] leading-[1.6] text-muted">
                  {rowErrors
                    .slice(0, 12)
                    .map((err) => `Row ${'row' in err ? err.row : '?'} — ${describeParseError(err)}`)
                    .join(' · ')}
                  {rowErrors.length > 12 && ` · and ${rowErrors.length - 12} more`}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function ErrorNote({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="flex items-start gap-3 rounded-card border border-alert-border bg-alert-wash px-4 py-3.5">
      <AlertTriangle className="mt-0.5 h-[17px] w-[17px] flex-shrink-0 text-alert" />
      <div className="min-w-0">
        <div className="text-[14px] font-semibold text-ink">{title}</div>
        <div className="mt-1 text-[13px] leading-[1.6] text-muted">{detail}</div>
      </div>
    </div>
  );
}
