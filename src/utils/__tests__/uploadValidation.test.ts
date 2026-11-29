import { describe, expect, it } from 'vitest';
import { validateUpload, getAcceptAttribute } from '../uploadValidation';

function makeFile(name: string, size: number, type: string): File {
  const content = new Uint8Array(size);
  return new File([content], name, { type });
}

describe('uploadValidation', () => {
  it('accepts 5 MB image for profile/cover', () => {
    const file = makeFile('a.jpg', 5 * 1024 * 1024, 'image/jpeg');
    expect(validateUpload(file, 'profile-avatar').valid).toBe(true);
    expect(validateUpload(file, 'mentorship-cover').valid).toBe(true);
  });

  it('rejects image over 5 MB', () => {
    const file = makeFile('a.jpg', 5 * 1024 * 1024 + 1, 'image/jpeg');
    expect(validateUpload(file, 'profile-avatar').valid).toBe(false);
  });

  it('accepts WebP for profile/cover', () => {
    const file = makeFile('a.webp', 100, 'image/webp');
    expect(validateUpload(file, 'profile-avatar').valid).toBe(true);
  });

  it('rejects WebP for chatroom avatar', () => {
    const file = makeFile('a.webp', 100, 'image/webp');
    expect(validateUpload(file, 'chatroom-avatar').valid).toBe(false);
  });

  it('accepts JPG/PNG for chatroom avatar', () => {
    expect(validateUpload(makeFile('a.jpg', 100, 'image/jpeg'), 'chatroom-avatar').valid).toBe(true);
    expect(validateUpload(makeFile('a.png', 100, 'image/png'), 'chatroom-avatar').valid).toBe(true);
  });

  it('rejects GIF/BMP/SVG on all surfaces', () => {
    for (const surface of ['profile-avatar', 'chatroom-avatar', 'task-attachment'] as const) {
      expect(validateUpload(makeFile('a.gif', 100, 'image/gif'), surface).valid).toBe(false);
      expect(validateUpload(makeFile('a.bmp', 100, 'image/bmp'), surface).valid).toBe(false);
      expect(validateUpload(makeFile('a.svg', 100, 'image/svg+xml'), surface).valid).toBe(false);
    }
  });

  it('accepts document types on document surfaces', () => {
    const surface = 'task-attachment' as const;
    for (const [name, mime] of [
      ['a.pdf', 'application/pdf'],
      ['a.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
      ['a.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
      ['a.pptx', 'application/vnd.openxmlformats-officedocument.presentationml.presentation'],
      ['a.txt', 'text/plain'],
      ['a.zip', 'application/zip'],
    ] as const) {
      expect(validateUpload(makeFile(name, 100, mime), surface).valid).toBe(true);
    }
  });

  it('rejects DOC and RAR', () => {
    expect(validateUpload(makeFile('a.doc', 100, 'application/msword'), 'task-attachment').valid).toBe(false);
    expect(validateUpload(makeFile('a.rar', 100, 'application/x-rar-compressed'), 'task-attachment').valid).toBe(false);
  });

  it('rejects extension/MIME mismatch', () => {
    const file = makeFile('a.pdf', 100, 'image/png');
    expect(validateUpload(file, 'task-attachment').valid).toBe(false);
  });

  it('handles empty MIME with valid extension', () => {
    const file = makeFile('a.pdf', 100, '');
    expect(validateUpload(file, 'task-attachment').valid).toBe(true);
  });

  it('handles case-insensitive extensions', () => {
    const file = makeFile('a.PDF', 100, 'application/pdf');
    expect(validateUpload(file, 'task-attachment').valid).toBe(true);
  });

  it('rejects empty/invalid filename', () => {
    const file = makeFile('', 100, 'application/pdf');
    expect(validateUpload(file, 'task-attachment').valid).toBe(false);
  });

  it('accepts exactly 10 MB document', () => {
    const file = makeFile('a.pdf', 10 * 1024 * 1024, 'application/pdf');
    expect(validateUpload(file, 'task-attachment').valid).toBe(true);
  });

  it('rejects document over 10 MB', () => {
    const file = makeFile('a.pdf', 10 * 1024 * 1024 + 1, 'application/pdf');
    expect(validateUpload(file, 'task-attachment').valid).toBe(false);
  });

  it('getAcceptAttribute returns a string', () => {
    expect(typeof getAcceptAttribute('profile-avatar')).toBe('string');
    expect(getAcceptAttribute('chatroom-avatar')).not.toContain('webp');
  });

  it('rejects executables and scripts', () => {
    expect(validateUpload(makeFile('a.exe', 100, 'application/x-msdownload'), 'task-attachment').valid).toBe(false);
    expect(validateUpload(makeFile('a.sh', 100, 'application/x-sh'), 'task-attachment').valid).toBe(false);
    expect(validateUpload(makeFile('a.js', 100, 'text/javascript'), 'task-submission').valid).toBe(false);
  });

  it('rejects unsupported MIME with allowed-looking extension', () => {
    expect(validateUpload(makeFile('a.pdf', 100, 'text/html'), 'task-attachment').valid).toBe(false);
  });

  it('rejects empty file object', () => {
    expect(validateUpload(makeFile('a.pdf', 0, 'application/pdf'), 'task-attachment').valid).toBe(false);
  });

  it('rejects missing extension', () => {
    expect(validateUpload(makeFile('file', 100, 'application/pdf'), 'task-attachment').valid).toBe(false);
  });

  it('applies correct per-surface rules', () => {
    const webp = makeFile('a.webp', 100, 'image/webp');
    expect(validateUpload(webp, 'profile-avatar').valid).toBe(true);
    expect(validateUpload(webp, 'mentorship-cover').valid).toBe(true);
    expect(validateUpload(webp, 'chatroom-avatar').valid).toBe(false);
    expect(validateUpload(makeFile('a.pdf', 100, 'application/pdf'), 'profile-avatar').valid).toBe(false);
  });
});
