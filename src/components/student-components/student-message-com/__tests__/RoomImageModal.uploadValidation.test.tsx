/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import RoomImageModal from '../RoomImageModal';

const toastError = vi.fn();
vi.mock('react-hot-toast', () => ({
  default: { error: (...args: any[]) => toastError(...args), success: vi.fn() },
}));

const updateRoomImage = vi.fn();
vi.mock('../../../../services/Roomchatservice', () => ({
  updateRoomImage: (...args: any[]) => updateRoomImage(...args),
}));
vi.mock('../../../../config/env', () => ({ getAssetUrl: (v: string) => v }));

describe('RoomImageModal upload validation', () => {
  beforeEach(() => vi.clearAllMocks());

  it('rejects WebP for chatroom avatar and does not call upload API', () => {
    render(<RoomImageModal roomId={"1"} roomName="Room" onClose={() => {}} onUpdated={() => {}} />);

    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    const webp = new File(['img'], 'avatar.webp', { type: 'image/webp' });
    fireEvent.change(input, { target: { files: [webp] } });

    expect(screen.getByText(/Unsupported file type/i)).toBeInTheDocument();
    expect(updateRoomImage).not.toHaveBeenCalled();
  });
});