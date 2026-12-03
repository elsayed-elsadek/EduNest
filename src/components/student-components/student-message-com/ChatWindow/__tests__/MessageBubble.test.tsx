import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import MessageBubble from '../MessageBubble';
import type { Message } from '../../../../../types/mentor-meaasges.types';

const baseMessage = (overrides: Partial<Message> = {}): Message => ({
  id: 'msg-1',
  chatId: 'chat-1',
  senderId: 'student@example.com',
  senderName: 'Student One',
  content: 'Hello world',
  timestamp: '2026-01-01T10:00:00Z',
  isRead: true,
  ...overrides,
});

describe('BC-05 Batch 3 - student MessageBubble', () => {
  it('renders ordinary text messages as text', () => {
    render(<MessageBubble message={baseMessage({ content: 'Just a normal message' })} isOwn={false} />);

    expect(screen.getByText('Just a normal message')).toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it('does not render filename-like content as an image or file link', () => {
    const { container } = render(
      <MessageBubble message={baseMessage({ content: 'photo.png' })} isOwn={false} />,
    );

    expect(screen.getByText('photo.png')).toBeInTheDocument();
    expect(container.querySelector('a')).toBeNull();
    expect(container.querySelector('img')).toBeNull();

    render(<MessageBubble message={baseMessage({ id: 'msg-2', content: 'document.pdf' })} isOwn />);

    expect(screen.getByText('document.pdf')).toBeInTheDocument();
    expect(container.querySelector('a')).toBeNull();
  });

  it('does not create a private URL or request for path-like attachment content', () => {
    const { container } = render(
      <MessageBubble message={baseMessage({ content: 'uploads/secret.pdf' })} isOwn={false} />,
    );

    expect(screen.getByText('uploads/secret.pdf')).toBeInTheDocument();
    expect(container.querySelector('a[href*="/uploads"]')).toBeNull();
    expect(container.querySelector('img[src*="/uploads"]')).toBeNull();
    expect(container.innerHTML).not.toContain('/uploads/secret.pdf');

    const { container: c2 } = render(
      <MessageBubble message={baseMessage({ id: 'm2', content: '/uploads/secret.png' })} isOwn={false} />,
    );
    expect(screen.getByText('/uploads/secret.png')).toBeInTheDocument();
    expect(c2.querySelector('a[href*="/uploads"]')).toBeNull();
    expect(c2.querySelector('img[src*="/uploads"]')).toBeNull();
  });

  it('does not turn a URL message into an inferred private-file attachment', () => {
    const url = 'https://example.com/files/report.pdf';
    const { container } = render(
      <MessageBubble message={baseMessage({ content: url })} isOwn={false} />,
    );

    expect(screen.getByText(url)).toBeInTheDocument();
    expect(container.querySelector('a')).toBeNull();
    expect(container.querySelector('img')).toBeNull();
  });

  it('preserves existing message rendering behavior (sender, timestamp, group/own styling metadata)', () => {
    const { container } = render(
      <MessageBubble
        message={baseMessage({
          senderName: 'Mentor Name',
          content: 'Visible content',
          timestamp: '2026-01-01T10:00:00Z',
          edited: true,
        })}
        isOwn={false}
        isGroupChat
      />,
    );

    expect(screen.getByText('Mentor Name')).toBeInTheDocument();
    expect(screen.getByText('Visible content')).toBeInTheDocument();
    // timestamp is rendered (formatted); assert some time-like text exists
    expect(container.textContent).toMatch(/ago|now|Jan|\d/);
    // edited state should not crash and should not create attachment UI
    expect(container.querySelector('a')).toBeNull();
    expect(container.querySelector('img')).toBeNull();
  });

  it('does not expose attachment preview/download actions for text-only message DTOs', () => {
    const { container } = render(
      <MessageBubble
        message={baseMessage({ content: '📎 report.pdf' })}
        isOwn
      />,
    );

    expect(screen.getByText('📎 report.pdf')).toBeInTheDocument();
    expect(container.querySelector('a')).toBeNull();
    expect(container.querySelector('img')).toBeNull();
    expect(screen.queryByRole('button', { name: /download|view file|open/i })).not.toBeInTheDocument();
  });
});
