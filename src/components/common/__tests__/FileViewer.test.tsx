import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { Mock } from 'vitest';
import FileViewer from '../FileViewer';
import { PrivateFileRequestError } from '../../../services/privateFileTransport';

const { getPrivateFileBlob, convertToHtml, toastLoading, toastSuccess, toastError } = vi.hoisted(
  () => ({
    getPrivateFileBlob: vi.fn(),
    convertToHtml: vi.fn(),
    toastLoading: vi.fn(() => 'toast-id'),
    toastSuccess: vi.fn(),
    toastError: vi.fn(),
  }),
);

vi.mock('mammoth', () => ({
  default: { convertToHtml },
}));

vi.mock('react-hot-toast', () => ({
  default: {
    loading: toastLoading,
    success: toastSuccess,
    error: toastError,
  },
}));

vi.mock('../../../utils/logger', () => ({
  default: { warn: vi.fn(), error: vi.fn(), info: vi.fn(), debug: vi.fn() },
}));

vi.mock('../../../services/privateFileTransport', () => {
  class PrivateFileRequestError extends Error {
    readonly status: number;
    readonly details?: Record<string, unknown>;

    constructor(status: number, message: string, details?: Record<string, unknown>) {
      super(message);
      this.name = 'PrivateFileRequestError';
      this.status = status;
      this.details = details;
    }
  }

  return {
    getPrivateFileBlob: (...args: unknown[]) => getPrivateFileBlob(...args),
    PrivateFileRequestError,
  };
});

const urlStatics = URL as typeof URL & {
  createObjectURL?: (blob: Blob) => string;
  revokeObjectURL?: (url: string) => void;
};

const originalCreateObjectURL = urlStatics.createObjectURL;
const originalRevokeObjectURL = urlStatics.revokeObjectURL;

let createObjectURLMock: Mock<(blob: Blob) => string>;
let revokeObjectURLMock: Mock<(url: string) => void>;
let objectUrlCounter = 0;

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

const PDF_RESOURCE = { kind: 'task-submission' as const, submissionId: 41 };
const PROJECT_RESOURCE = { kind: 'project-attachment' as const, projectId: 44 };

function pdfBlob(content = 'pdf-bytes'): Blob {
  return new Blob([content], { type: 'application/pdf' });
}

beforeEach(() => {
  objectUrlCounter = 0;
  createObjectURLMock = vi.fn(() => `blob:test-${++objectUrlCounter}`);
  revokeObjectURLMock = vi.fn(() => undefined);
  urlStatics.createObjectURL = createObjectURLMock;
  urlStatics.revokeObjectURL = revokeObjectURLMock;

  getPrivateFileBlob.mockReset();
  convertToHtml.mockReset();
  toastLoading.mockClear();
  toastSuccess.mockClear();
  toastError.mockClear();
});

afterEach(() => {
  cleanup();
  urlStatics.createObjectURL = originalCreateObjectURL;
  urlStatics.revokeObjectURL = originalRevokeObjectURL;
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('FileViewer — private preview', () => {
  it('loads a private PDF through the resource descriptor in preview mode', async () => {
    const blob = pdfBlob();
    getPrivateFileBlob.mockResolvedValue(blob);

    const { container } = render(<FileViewer resource={PDF_RESOURCE} />);

    expect(screen.getByText('Loading preview...')).toBeInTheDocument();
    await waitFor(() => expect(container.querySelector('iframe')).not.toBeNull());

    expect(getPrivateFileBlob).toHaveBeenCalledWith(PDF_RESOURCE, { mode: 'preview' });
    expect(createObjectURLMock).toHaveBeenCalledWith(blob);
    expect(container.querySelector('iframe')?.getAttribute('src')).toBe('blob:test-1');
  });

  it.each([
    { resource: { kind: 'task-submission' as const, submissionId: 41 } },
    { resource: { kind: 'project-submission' as const, submissionId: 42 } },
    { resource: { kind: 'task-attachment' as const, taskId: 43 } },
    { resource: { kind: 'project-attachment' as const, projectId: 44 } },
  ])('passes $resource.kind to the transport unchanged', async ({ resource }) => {
    getPrivateFileBlob.mockResolvedValue(pdfBlob());

    render(<FileViewer resource={resource} />);

    await waitFor(() => expect(getPrivateFileBlob).toHaveBeenCalledWith(resource, { mode: 'preview' }));
  });

  it('makes no request when the resource descriptor is invalid', async () => {
    const { container } = render(
      <FileViewer resource={{ kind: 'task-submission', submissionId: '' }} />,
    );

    expect(await screen.findByText('This file reference is invalid.')).toBeInTheDocument();
    expect(getPrivateFileBlob).not.toHaveBeenCalled();
    expect(createObjectURLMock).not.toHaveBeenCalled();
    expect(container.querySelector('iframe, img, video, audio')).toBeNull();
  });

  it('renders a safe error and creates no object URL when the request fails', async () => {
    getPrivateFileBlob.mockRejectedValue(
      new PrivateFileRequestError(403, "You don't have access to this file."),
    );

    render(<FileViewer resource={PDF_RESOURCE} />);

    expect(await screen.findByText("You don't have access to this file.")).toBeInTheDocument();
    expect(createObjectURLMock).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: /retry/i })).toBeInTheDocument();
  });

  it.each([
    [401, 'Your session has expired. Please log in again.'],
    [403, "You don't have access to this file."],
    [404, 'File not found.'],
    [409, 'This file request conflicts with the current state. Please try again.'],
    [500, 'Unable to load the file. Please try again.'],
  ])('presents the safe message for HTTP %i without leaking backend details', async (status, message) => {
    getPrivateFileBlob.mockRejectedValue(
      new PrivateFileRequestError(status, message, {
        backendDetail: '<html>raw backend payload</html>',
      }),
    );

    const { container } = render(<FileViewer resource={PDF_RESOURCE} />);

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(container.textContent).not.toContain('raw backend payload');
    expect(createObjectURLMock).not.toHaveBeenCalled();
  });

  it('revokes the previous object URL when the resource changes', async () => {
    getPrivateFileBlob
      .mockResolvedValueOnce(pdfBlob('first'))
      .mockResolvedValueOnce(pdfBlob('second'));

    const { container, rerender } = render(<FileViewer resource={PDF_RESOURCE} />);

    await waitFor(() =>
      expect(container.querySelector('iframe')?.getAttribute('src')).toBe('blob:test-1'),
    );

    rerender(<FileViewer resource={PROJECT_RESOURCE} />);

    await waitFor(() =>
      expect(container.querySelector('iframe')?.getAttribute('src')).toBe('blob:test-2'),
    );

    expect(getPrivateFileBlob).toHaveBeenNthCalledWith(2, PROJECT_RESOURCE, { mode: 'preview' });
    expect(revokeObjectURLMock).toHaveBeenCalledWith('blob:test-1');
  });

  it('revokes the object URL on unmount', async () => {
    getPrivateFileBlob.mockResolvedValue(pdfBlob());

    const { container, unmount } = render(<FileViewer resource={PDF_RESOURCE} />);

    await waitFor(() =>
      expect(container.querySelector('iframe')?.getAttribute('src')).toBe('blob:test-1'),
    );

    unmount();

    expect(revokeObjectURLMock).toHaveBeenCalledWith('blob:test-1');
  });

  it('ignores a stale response that arrives after a newer resource', async () => {
    const first = deferred<Blob>();
    const second = deferred<Blob>();

    getPrivateFileBlob
      .mockImplementationOnce(() => first.promise)
      .mockImplementationOnce(() => second.promise);

    const { container, rerender } = render(<FileViewer resource={PDF_RESOURCE} />);
    rerender(<FileViewer resource={PROJECT_RESOURCE} />);

    await act(async () => {
      second.resolve(pdfBlob('new'));
      await second.promise;
    });

    await waitFor(() =>
      expect(container.querySelector('iframe')?.getAttribute('src')).toBe('blob:test-1'),
    );

    await act(async () => {
      first.resolve(pdfBlob('old'));
      await first.promise;
    });

    await waitFor(() => expect(getPrivateFileBlob).toHaveBeenCalledTimes(2));

    expect(container.querySelector('iframe')?.getAttribute('src')).toBe('blob:test-1');
    expect(createObjectURLMock).toHaveBeenCalledTimes(1);
    expect(createObjectURLMock).toHaveBeenCalledWith(expect.objectContaining({ type: 'application/pdf' }));
  });

  it('does not create an object URL or update state after unmount', async () => {
    const pending = deferred<Blob>();
    getPrivateFileBlob.mockReturnValue(pending.promise);

    const { unmount } = render(<FileViewer resource={PDF_RESOURCE} />);
    unmount();

    await act(async () => {
      pending.resolve(pdfBlob());
      await pending.promise;
    });

    expect(createObjectURLMock).not.toHaveBeenCalled();
    expect(revokeObjectURLMock).not.toHaveBeenCalled();
  });

  it('retries through the same authenticated transport without looping', async () => {
    getPrivateFileBlob
      .mockRejectedValueOnce(
        new PrivateFileRequestError(500, 'Unable to load the file. Please try again.'),
      )
      .mockResolvedValueOnce(pdfBlob());

    const { container } = render(<FileViewer resource={PDF_RESOURCE} />);

    expect(
      await screen.findByText('Unable to load the file. Please try again.'),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /retry/i }));

    await waitFor(() => expect(container.querySelector('iframe')).not.toBeNull());

    expect(getPrivateFileBlob).toHaveBeenCalledTimes(2);
    expect(getPrivateFileBlob).toHaveBeenNthCalledWith(1, PDF_RESOURCE, { mode: 'preview' });
    expect(getPrivateFileBlob).toHaveBeenNthCalledWith(2, PDF_RESOURCE, { mode: 'preview' });
  });
});

describe('FileViewer — private download', () => {
  function mockPreviewWithoutObjectUrl() {
    getPrivateFileBlob.mockImplementation((_resource: unknown, options?: { mode?: string }) =>
      options?.mode === 'download'
        ? Promise.resolve(pdfBlob())
        : Promise.resolve(new Blob(['preview'], { type: 'application/zip' })),
    );
  }

  it('requests download mode and triggers a temporary anchor', async () => {
    mockPreviewWithoutObjectUrl();
    const clickedAnchors: HTMLAnchorElement[] = [];
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(function (this: HTMLAnchorElement) {
        clickedAnchors.push(this);
        expect(document.body.contains(this)).toBe(true);
      });

    render(<FileViewer resource={PDF_RESOURCE} fileName="report.pdf" />);
    fireEvent.click(screen.getByRole('button', { name: /^download$/i }));

    await waitFor(() =>
      expect(getPrivateFileBlob).toHaveBeenCalledWith(PDF_RESOURCE, { mode: 'download' }),
    );
    await waitFor(() => expect(clickSpy).toHaveBeenCalledTimes(1));

    expect(clickedAnchors).toHaveLength(1);
    const anchor = clickedAnchors[0];
    expect(anchor.download).toBe('report.pdf');
    expect(anchor.href).toBe('blob:test-1');
    expect(document.body.contains(anchor)).toBe(false);
    expect(createObjectURLMock).toHaveBeenCalledWith(expect.objectContaining({ type: 'application/pdf' }));
  });

  it('revokes the temporary object URL after the browser consumes it', async () => {
    mockPreviewWithoutObjectUrl();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);

    render(<FileViewer resource={PDF_RESOURCE} fileName="report.pdf" />);
    fireEvent.click(screen.getByRole('button', { name: /^download$/i }));

    await waitFor(() => expect(revokeObjectURLMock).toHaveBeenCalledWith('blob:test-1'));
  });

  it('sanitises the caller-provided filename', async () => {
    mockPreviewWithoutObjectUrl();
    const clickedAnchors: HTMLAnchorElement[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      clickedAnchors.push(this);
    });

    render(<FileViewer resource={PDF_RESOURCE} fileName="../../evil<script>.pdf" />);
    fireEvent.click(screen.getByRole('button', { name: /^download$/i }));

    await waitFor(() => expect(clickedAnchors).toHaveLength(1));

    const download = clickedAnchors[0].download;
    expect(download).toBe('evil_script_.pdf');
    expect(download).not.toContain('/');
    expect(download).not.toContain('<');
    expect(download).not.toContain('>');
    expect(download.startsWith('.')).toBe(false);
  });

  it('does not create a URL or trigger an anchor when the download fails', async () => {
    getPrivateFileBlob.mockImplementation((_resource: unknown, options?: { mode?: string }) =>
      options?.mode === 'download'
        ? Promise.reject(new PrivateFileRequestError(404, 'File not found.'))
        : Promise.resolve(new Blob(['preview'], { type: 'application/zip' })),
    );
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click');

    render(<FileViewer resource={PDF_RESOURCE} />);
    fireEvent.click(screen.getByRole('button', { name: /^download$/i }));

    await waitFor(() =>
      expect(toastError).toHaveBeenCalledWith('File not found.', { id: 'toast-id' }),
    );

    expect(clickSpy).not.toHaveBeenCalled();
    expect(createObjectURLMock).not.toHaveBeenCalled();
  });
});

describe('FileViewer — security regressions', () => {
  it('never uses Google Docs Viewer or Office Online for private files', async () => {
    convertToHtml.mockRejectedValue(new Error('conversion failed'));
    getPrivateFileBlob.mockResolvedValue(
      new Blob([new Uint8Array(8)], {
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      }),
    );

    const { container } = render(<FileViewer resource={PDF_RESOURCE} fileName="document.docx" />);

    expect(
      await screen.findByText(/Preview unavailable for this document/i),
    ).toBeInTheDocument();

    const html = container.innerHTML;
    expect(html).not.toContain('docs.google.com');
    expect(html).not.toContain('view.officeapps.live.com');
    expect(container.querySelector('iframe')).toBeNull();
  });

  it('shows a download-only message for private Office types without an online viewer', async () => {
    getPrivateFileBlob.mockResolvedValue(new Blob(['office'], { type: 'application/msword' }));

    const { container } = render(<FileViewer resource={PDF_RESOURCE} fileName="legacy.doc" />);

    expect(await screen.findByText('Preview not available')).toBeInTheDocument();
    expect(container.innerHTML).not.toContain('view.officeapps.live.com');
    expect(container.querySelector('iframe')).toBeNull();
  });

  it('never falls back to a physical /uploads path', async () => {
    const { container } = render(
      <FileViewer url="https://api.example.com/uploads/private.pdf" />,
    );

    expect(
      screen.getByText(/must be opened through its resource identifier/i),
    ).toBeInTheDocument();
    expect(container.querySelector('a[href*="/uploads/"]')).toBeNull();
    expect(container.querySelector('img, iframe, video, audio')).toBeNull();
    expect(getPrivateFileBlob).not.toHaveBeenCalled();
  });

  it('never requests the legacy filePath endpoint', async () => {
    const { container } = render(
      <FileViewer url="https://api.example.com/files?filePath=secret.pdf" />,
    );

    expect(
      screen.getByText(/must be opened through its resource identifier/i),
    ).toBeInTheDocument();
    expect(container.querySelector('a[href*="filePath"]')).toBeNull();
    expect(getPrivateFileBlob).not.toHaveBeenCalled();
  });

  it('never performs an unauthenticated fetch for a private resource', async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    getPrivateFileBlob.mockResolvedValue(pdfBlob());

    render(<FileViewer resource={PDF_RESOURCE} />);

    await waitFor(() => expect(getPrivateFileBlob).toHaveBeenCalled());
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('never renders a direct link to the private endpoint', async () => {
    getPrivateFileBlob.mockResolvedValue(pdfBlob());

    const { container } = render(<FileViewer resource={PDF_RESOURCE} />);

    await waitFor(() => expect(container.querySelector('iframe')).not.toBeNull());

    expect(container.querySelector('a[href*="/files/"]')).toBeNull();
    expect(container.querySelector('a[href*="/uploads/"]')).toBeNull();
  });

  it('renders a genuinely external URL as a link and never sends it to the transport', () => {
    const { container } = render(
      <FileViewer externalUrl="https://example.com/public-guide.pdf" />,
    );

    expect(screen.getByText('External Link')).toBeInTheDocument();
    expect(container.querySelector('a')?.getAttribute('href')).toBe(
      'https://example.com/public-guide.pdf',
    );
    expect(getPrivateFileBlob).not.toHaveBeenCalled();
  });

  it('keeps the legacy url prop safe by rendering an external URL as a link only', () => {
    const { container } = render(<FileViewer url="https://example.com/public-guide.pdf" />);

    expect(screen.getByText('External Link')).toBeInTheDocument();
    expect(container.querySelector('a')?.getAttribute('href')).toBe(
      'https://example.com/public-guide.pdf',
    );
    expect(getPrivateFileBlob).not.toHaveBeenCalled();
  });
});
