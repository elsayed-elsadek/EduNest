/**
 * INT-02 — Client-side upload validation matrix.
 *
 * Client-side validation is advisory only. The backend remains authoritative
 * (magic bytes, structural checks, size limits) and answers 400
 * ERR_BUSINESS_RULE for anything that slips through.
 */

export type UploadSurface =
  | 'profile-avatar'
  | 'mentorship-cover'
  | 'chatroom-avatar'
  | 'task-attachment'
  | 'project-attachment'
  | 'task-submission'
  | 'project-submission';

export interface UploadValidationResult {
  valid: boolean;
  error?: string;
}

interface SurfaceRule {
  maxSizeBytes: number;
  /** Allowed canonical extensions (lowercase, without dot). */
  allowedExtensions: string[];
  /** Map from canonical extension to accepted MIME types (lowercase). */
  mimeByExtension: Record<string, string[]>;
}

const MB = 1024 * 1024;

const IMAGE_MIME: Record<string, string[]> = {
  jpg: ['image/jpeg', 'image/jpg', 'image/pjpeg'],
  jpeg: ['image/jpeg', 'image/jpg', 'image/pjpeg'],
  png: ['image/png', 'image/apng'],
  webp: ['image/webp'],
};

const DOCUMENT_MIME: Record<string, string[]> = {
  pdf: ['application/pdf'],
  docx: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/zip'],
  xlsx: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/zip'],
  pptx: ['application/vnd.openxmlformats-officedocument.presentationml.presentation', 'application/zip'],
  txt: ['text/plain', 'application/octet-stream', ''],
  zip: ['application/zip', 'application/x-zip-compressed', 'application/octet-stream'],
};

const IMAGE_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp'];
const CHAT_IMAGE_EXTENSIONS = ['jpg', 'jpeg', 'png'];
const DOCUMENT_EXTENSIONS = ['pdf', 'docx', 'xlsx', 'pptx', 'txt', 'zip'];

const RULES: Record<UploadSurface, SurfaceRule> = {
  'profile-avatar': {
    maxSizeBytes: 5 * MB,
    allowedExtensions: IMAGE_EXTENSIONS,
    mimeByExtension: IMAGE_MIME,
  },
  'mentorship-cover': {
    maxSizeBytes: 5 * MB,
    allowedExtensions: IMAGE_EXTENSIONS,
    mimeByExtension: IMAGE_MIME,
  },
  'chatroom-avatar': {
    maxSizeBytes: 5 * MB,
    allowedExtensions: CHAT_IMAGE_EXTENSIONS,
    mimeByExtension: IMAGE_MIME,
  },
  'task-attachment': {
    maxSizeBytes: 10 * MB,
    allowedExtensions: DOCUMENT_EXTENSIONS,
    mimeByExtension: DOCUMENT_MIME,
  },
  'project-attachment': {
    maxSizeBytes: 10 * MB,
    allowedExtensions: DOCUMENT_EXTENSIONS,
    mimeByExtension: DOCUMENT_MIME,
  },
  'task-submission': {
    maxSizeBytes: 10 * MB,
    allowedExtensions: DOCUMENT_EXTENSIONS,
    mimeByExtension: DOCUMENT_MIME,
  },
  'project-submission': {
    maxSizeBytes: 10 * MB,
    allowedExtensions: DOCUMENT_EXTENSIONS,
    mimeByExtension: DOCUMENT_MIME,
  },
};

function getExtension(fileName: string): string {
  const base = fileName.split(/[\\/]/).pop() ?? '';
  const dot = base.lastIndexOf('.');
  if (dot < 0 || dot === base.length - 1) return '';
  return base.slice(dot + 1).toLowerCase();
}

export function validateUpload(file: File | null | undefined, surface: UploadSurface): UploadValidationResult {
  if (!file) {
    return { valid: false, error: 'No file was provided.' };
  }
  if (!(file instanceof File) || file.size === 0) {
    return { valid: false, error: 'No file was provided.' };
  }

  const rule = RULES[surface];
  const ext = getExtension(file.name);

  if (!ext) {
    return { valid: false, error: 'The file must have a supported extension.' };
  }
  if (!rule.allowedExtensions.includes(ext)) {
    return {
      valid: false,
      error: `Unsupported file type. Allowed: ${rule.allowedExtensions.map((e) => '.' + e).join(', ')}.`,
    };
  }

  if (file.size > rule.maxSizeBytes) {
    const limitMb = rule.maxSizeBytes / MB;
    return {
      valid: false,
      error: `File exceeds the ${limitMb} MB size limit.`,
    };
  }

  const mime = (file.type || '').trim().toLowerCase();
  if (mime && mime !== 'application/octet-stream') {
    const accepted = rule.mimeByExtension[ext] ?? [];
    if (!accepted.includes(mime)) {
      return {
        valid: false,
        error: 'The file content type does not match its extension.',
      };
    }
  }

  return { valid: true };
}

export function getAcceptAttribute(surface: UploadSurface): string {
  const rule = RULES[surface];
  const exts = rule.allowedExtensions.map((e) => '.' + e).join(',');
  const mimes = Array.from(
    new Set(
      rule.allowedExtensions.flatMap((ext) => rule.mimeByExtension[ext] ?? [])
    )
  )
    .filter((m) => m && m !== 'application/octet-stream')
    .join(',');
  return `${mimes},${exts}`;
}