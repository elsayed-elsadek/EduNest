import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Download, ExternalLink, FileText, RefreshCw } from 'lucide-react';
import mammoth from 'mammoth';
import toast from 'react-hot-toast';
import logger from '../../utils/logger';
import { isSafeExternalUrl } from '../../utils/safeExternalUrl';
import { sanitizeHtml } from '../../utils/sanitizeHtml';
import { buildPrivateFilePath, type PrivateFileResource } from '../../services/fileApi';
import {
  PrivateFileRequestError,
  getPrivateFileBlob,
} from '../../services/privateFileTransport';

const DOCX_MIME =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

const IMAGE_EXT = ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'];
const VIDEO_EXT = ['mp4', 'webm', 'ogg'];
const AUDIO_EXT = ['mp3', 'wav', 'ogg'];
const PDF_EXT = ['pdf'];
const DOCX_EXT = ['docx'];

type PreviewKind = 'image' | 'video' | 'audio' | 'pdf' | 'docx' | 'none';
type ViewerStatus = 'idle' | 'loading' | 'ready' | 'error';

interface FileViewerCommonProps {
  className?: string;
  height?: string;
  /**
   * Optional, trusted display metadata. It is used only as a preview hint and
   * as the download filename; it is sanitised before it reaches the DOM and is
   * never used to build a request URL or to infer a resource ID.
   */
  fileName?: string;
}

interface PrivateFileViewerProps extends FileViewerCommonProps {
  /** Descriptor for a private backend file. This is the only way to load private content. */
  resource: PrivateFileResource;
  url?: never;
  externalUrl?: never;
}

interface ExternalFileViewerProps extends FileViewerCommonProps {
  /** A genuinely external http(s) link. It is rendered as a link and never fetched. */
  externalUrl: string;
  resource?: never;
  url?: never;
}

interface LegacyUrlFileViewerProps extends FileViewerCommonProps {
  /**
   * @deprecated Transitional prop for callers that have not migrated yet.
   *
   * This prop can never trigger a private-file request:
   *  - a genuinely external http(s) URL is rendered as an external link only;
   *  - a private-looking path (`/uploads/**`, `/files/**`, `filePath=...`) or a
   *    relative path renders a migration notice with no link and no fetch.
   *
   * New code must pass `resource` (private) or `externalUrl` (public/external).
   */
  url: string;
  resource?: never;
  externalUrl?: never;
}

type FileViewerProps =
  | PrivateFileViewerProps
  | ExternalFileViewerProps
  | LegacyUrlFileViewerProps;

type UrlClassification =
  | { kind: 'external'; url: string }
  | { kind: 'private' }
  | { kind: 'invalid' };

/**
 * Classifies a non-resource URL.
 *
 * Private-looking references are deliberately rejected instead of being
 * rendered as links: a physical `/uploads/**` path, a `/files/**` endpoint, the
 * legacy `filePath` query, or a relative path all indicate backend-private
 * content that must be loaded through a resource descriptor.
 */
function classifyUrl(raw: string | null | undefined): UrlClassification {
  const value = (raw ?? '').trim();
  if (!value || !isSafeExternalUrl(value)) return { kind: 'invalid' };

  let parsed: URL;
  try {
    parsed = new URL(value, window.location.href);
  } catch {
    return { kind: 'invalid' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { kind: 'invalid' };
  }

  const path = parsed.pathname.toLowerCase();
  const isAbsolute = /^https?:\/\//i.test(value);
  const isPrivate =
    !isAbsolute ||
    path.includes('/uploads/') ||
    path.includes('/files/') ||
    parsed.searchParams.has('filePath');

  return isPrivate ? { kind: 'private' } : { kind: 'external', url: parsed.toString() };
}

function normalizeMimeType(value: string | null | undefined): string {
  return (value ?? '').split(';')[0].trim().toLowerCase();
}

function extensionOf(fileName: string | undefined): string {
  if (!fileName) return '';
  const base = fileName.split(/[\\/]/).pop() ?? '';
  const dot = base.lastIndexOf('.');
  return dot > 0 ? base.slice(dot + 1).toLowerCase() : '';
}

function resolvePreviewKind(type: string, fileName: string | undefined): PreviewKind {
  const ext = extensionOf(fileName);
  const unknownMime = !type || type === 'application/octet-stream';

  if (type === DOCX_MIME || (unknownMime && DOCX_EXT.includes(ext))) return 'docx';
  if (type === 'application/pdf' || (unknownMime && PDF_EXT.includes(ext))) return 'pdf';
  if (type.startsWith('image/') || (unknownMime && IMAGE_EXT.includes(ext))) return 'image';
  if (type.startsWith('video/') || (unknownMime && VIDEO_EXT.includes(ext))) return 'video';
  if (type.startsWith('audio/') || (unknownMime && AUDIO_EXT.includes(ext))) return 'audio';
  return 'none';
}

/**
 * Builds a safe download filename.
 *
 * Directory components are discarded, control characters and characters that
 * are invalid in Windows filenames are replaced, leading dots are removed so a
 * download cannot become a hidden/traversal-looking name, and the result is
 * length-limited.
 */
function sanitizeFilename(raw: string | null | undefined, fallback: string): string {
  const base = (raw ?? '').split(/[\\/]/).pop() ?? '';
  const cleaned = base
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/[<>:"/\\|?*]/g, '_')
    .replace(/^\.+/, '')
    .trim()
    .slice(0, 200);

  return cleaned || fallback;
}

const MIME_EXTENSIONS: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/gif': 'gif',
  'image/webp': 'webp',
  'image/svg+xml': 'svg',
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/ogg': 'ogv',
  'audio/mpeg': 'mp3',
  'audio/wav': 'wav',
  'audio/ogg': 'ogg',
};

function defaultFileName(kind: PreviewKind, type: string): string {
  switch (kind) {
    case 'pdf':
      return 'file.pdf';
    case 'docx':
      return 'file.docx';
    case 'image':
      return `image.${MIME_EXTENSIONS[type] ?? 'png'}`;
    case 'video':
      return `video.${MIME_EXTENSIONS[type] ?? 'mp4'}`;
    case 'audio':
      return `audio.${MIME_EXTENSIONS[type] ?? 'mp3'}`;
    default:
      return 'file';
  }
}

function safePreviewMessage(error: unknown): string {
  if (error instanceof PrivateFileRequestError) return error.message;
  return 'Unable to load the file preview. Please try again.';
}

function safeDownloadMessage(error: unknown): string {
  if (error instanceof PrivateFileRequestError) return error.message;
  return 'Download failed. Please try again.';
}

const FileViewer: React.FC<FileViewerProps> = (props) => {
  const { className = '', height = 'h-[420px]', fileName } = props;
  const resource = 'resource' in props ? props.resource : undefined;
  const explicitExternalUrl = 'externalUrl' in props ? props.externalUrl : undefined;
  const legacyUrl = 'url' in props ? props.url : undefined;

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [docxHtml, setDocxHtml] = useState<string | null>(null);
  const [previewKind, setPreviewKind] = useState<PreviewKind>('none');
  const [status, setStatus] = useState<ViewerStatus>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [downloading, setDownloading] = useState(false);

  const objectUrlRef = useRef<string | null>(null);
  const requestIdRef = useRef(0);
  const downloadInFlightRef = useRef(false);
  const mountedRef = useRef(true);
  const resourceRef = useRef(resource);
  resourceRef.current = resource;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const revokeObjectUrl = useCallback(() => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
  }, []);

  /**
   * Stable identity for the effect. Callers may pass a fresh descriptor object
   * on every render; the key only changes when the resource actually changes.
   */
  const resourceKey = useMemo(() => {
    if (!resource) return null;
    try {
      return buildPrivateFilePath(resource);
    } catch {
      return `invalid:${resource.kind}`;
    }
  }, [resource]);

  useEffect(() => {
    if (!resourceKey) return;

    const current = resourceRef.current;
    if (!current) return;

    let cancelled = false;
    const requestId = ++requestIdRef.current;

    // A new resource (or a retry) always starts from a clean slate. The
    // previous object URL is revoked before any new request is issued.
    revokeObjectUrl();
    setPreviewUrl(null);
    setDocxHtml(null);
    setPreviewKind('none');
    setErrorMessage(null);

    try {
      buildPrivateFilePath(current);
    } catch {
      setStatus('error');
      setErrorMessage('This file reference is invalid.');
      return;
    }

    setStatus('loading');

    const isCurrent = () => !cancelled && requestId === requestIdRef.current;

    const loadPreview = async () => {
      try {
        const blob = await getPrivateFileBlob(current, { mode: 'preview' });
        if (!isCurrent()) return;

        const type = normalizeMimeType(blob.type);
        const kind = resolvePreviewKind(type, fileName);
        setPreviewKind(kind);

        if (kind === 'docx') {
          try {
            const arrayBuffer = await blob.arrayBuffer();
            if (!isCurrent()) return;
            const { value } = await mammoth.convertToHtml({ arrayBuffer });
            if (!isCurrent()) return;
            setDocxHtml(sanitizeHtml(value, 'document'));
            setStatus('ready');
          } catch (conversionError) {
            if (!isCurrent()) return;
            logger.warn('DOCX conversion failed', conversionError);
            setStatus('error');
            setErrorMessage(
              'Preview unavailable for this document. You can download it to view it locally.',
            );
          }
          return;
        }

        if (kind === 'none') {
          setStatus('ready');
          return;
        }

        const objectUrl = URL.createObjectURL(blob);
        if (!isCurrent()) {
          // The response arrived after the resource changed or the component
          // unmounted: never publish it, and do not leak the object URL.
          URL.revokeObjectURL(objectUrl);
          return;
        }

        objectUrlRef.current = objectUrl;
        setPreviewUrl(objectUrl);
        setStatus('ready');
      } catch (error) {
        if (!isCurrent()) return;
        logger.warn('Private file preview failed', error);
        setStatus('error');
        setErrorMessage(safePreviewMessage(error));
      }
    };

    void loadPreview();

    return () => {
      cancelled = true;
      revokeObjectUrl();
    };
  }, [resourceKey, reloadToken, fileName, revokeObjectUrl]);

  const handleDownload = useCallback(async () => {
    const current = resourceRef.current;
    if (!current || downloadInFlightRef.current) return;

    downloadInFlightRef.current = true;
    setDownloading(true);
    const toastId = toast.loading('Starting download...');
    let objectUrl: string | null = null;

    try {
      const blob = await getPrivateFileBlob(current, { mode: 'download' });
      const type = normalizeMimeType(blob.type);
      const kind = resolvePreviewKind(type, fileName);
      objectUrl = URL.createObjectURL(blob);

      const anchor = document.createElement('a');
      try {
        anchor.href = objectUrl;
        anchor.download = sanitizeFilename(fileName, defaultFileName(kind, type));
        anchor.rel = 'noopener';
        anchor.style.display = 'none';
        document.body.appendChild(anchor);
        anchor.click();
      } finally {
        anchor.remove();
      }

      // Give the browser a chance to consume the object URL before revoking it.
      const urlToRevoke = objectUrl;
      window.setTimeout(() => URL.revokeObjectURL(urlToRevoke), 0);
      objectUrl = null;

      toast.success('Download complete', { id: toastId });
    } catch (error) {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      logger.warn('Private file download failed', error);
      toast.error(safeDownloadMessage(error), { id: toastId });
    } finally {
      downloadInFlightRef.current = false;
      if (mountedRef.current) setDownloading(false);
    }
  }, [fileName]);

  if (resource) {
    return (
      <div className={`w-full bg-white border border-slate-200 rounded-lg overflow-hidden ${className}`}>
        <div className={`w-full ${height} bg-black/5 flex items-center justify-center`}>
          {status === 'loading' && (
            <div className="text-center text-slate-500">Loading preview...</div>
          )}

          {status === 'error' && (
            <div className="p-6 text-center text-slate-700">
              <FileText className="mx-auto mb-3 w-8 h-8 text-slate-500" />
              <p className="font-semibold">Preview unavailable</p>
              <p className="text-sm text-slate-500">{errorMessage}</p>
              <button
                type="button"
                onClick={() => setReloadToken((value) => value + 1)}
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-white border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <RefreshCw className="w-4 h-4" />
                Retry
              </button>
            </div>
          )}

          {status === 'ready' && docxHtml && (
            <div className="w-full h-full overflow-y-auto p-6" style={{ maxHeight: '100%' }}>
              <div
                className="prose prose-sm max-w-none"
                style={{
                  fontFamily: 'Georgia, serif',
                  lineHeight: '1.8',
                  color: '#1a1a1a',
                }}
                dangerouslySetInnerHTML={{ __html: docxHtml }}
              />
            </div>
          )}

          {status === 'ready' && !docxHtml && previewUrl && previewKind === 'image' && (
            <img src={previewUrl} alt="attachment" className="max-w-full max-h-full object-contain" />
          )}

          {status === 'ready' && !docxHtml && previewUrl && previewKind === 'video' && (
            <video src={previewUrl} controls className="w-full h-full object-contain">
              <track kind="captions" srcLang="en" label="English" />
            </video>
          )}

          {status === 'ready' && !docxHtml && previewUrl && previewKind === 'audio' && (
            <audio src={previewUrl} controls className="w-full">
              <track kind="captions" srcLang="en" label="English" />
            </audio>
          )}

          {status === 'ready' && !docxHtml && previewUrl && previewKind === 'pdf' && (
            <iframe src={previewUrl} className="w-full h-full" title="Document preview" />
          )}

          {status === 'ready' && !docxHtml && !previewUrl && (
            <div className="p-6 text-center text-slate-600">
              <FileText className="mx-auto mb-3 w-8 h-8 text-slate-500" />
              <p className="font-semibold">Preview not available</p>
              <p className="text-sm">Download the file to view it.</p>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 p-3">
          <button
            type="button"
            onClick={handleDownload}
            disabled={downloading}
            className="inline-flex items-center gap-2 rounded-lg bg-white border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          >
            <Download className="w-4 h-4" />
            {downloading ? 'Downloading...' : 'Download'}
          </button>
        </div>
      </div>
    );
  }

  const rawUrl = explicitExternalUrl ?? legacyUrl ?? '';
  if (!rawUrl.trim()) return null;

  const classified = classifyUrl(rawUrl);

  if (classified.kind === 'invalid') {
    return (
      <div className={`w-full rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 ${className}`}>
        Invalid file URL.
      </div>
    );
  }

  if (classified.kind === 'private') {
    return (
      <div className={`w-full rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 ${className}`}>
        This file is not available in the viewer yet. It must be opened through its resource
        identifier.
      </div>
    );
  }

  return (
    <div className={`w-full bg-white border border-slate-200 rounded-lg overflow-hidden ${className}`}>
      <div className={`w-full ${height} bg-black/5 flex items-center justify-center`}>
        <div className="flex flex-col items-center justify-center h-full gap-4 p-6">
          <ExternalLink className="w-10 h-10 text-slate-400" />
          <div className="text-center">
            <p className="font-semibold text-slate-700">External Link</p>
            <p className="text-sm text-slate-500 mt-1 break-all max-w-xs">{classified.url}</p>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-end gap-3 p-3">
        <a
          href={classified.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-lg bg-[var(--primary-500)] text-white px-3 py-1.5 text-sm font-medium hover:opacity-95"
        >
          <ExternalLink className="w-4 h-4" />
          Open Link
        </a>
      </div>
    </div>
  );
};

export default FileViewer;
