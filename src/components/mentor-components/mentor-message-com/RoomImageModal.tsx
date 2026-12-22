
import { useState, useRef } from 'react';
import { X, Camera, Check } from 'lucide-react';
import { updateRoomImage } from '../../../services/Roomchatservice';
import { getAssetUrl } from '../../../config/env';
import { validateUpload, getAcceptAttribute } from '../../../utils/uploadValidation';

interface Props {
  roomId: string;
  roomName:      string;
  currentImage?: string;
  onClose:       () => void;
  onUpdated:     (newImageUrl: string) => void;
}

const RoomImageModal = ({ roomId, roomName, currentImage, onClose, onUpdated }: Props) => {
  const [preview, setPreview] = useState<string | null>(currentImage ?? null);
  const [file,    setFile   ] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error,   setError  ] = useState<string | null>(null);
  const inputRef    = useRef<HTMLInputElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const result = validateUpload(f, 'chatroom-avatar');
    if (!result.valid) {
      setError(result.error ?? 'Invalid file.');
      e.target.value = '';
      return;
    }
    setFile(f);
    setError(null);
    const reader = new FileReader();
    reader.onload = () => setPreview(reader.result as string);
    reader.readAsDataURL(f);
  };

  const handleSave = async () => {
    if (!file) return;
    setLoading(true);
    setError(null);
    try {
      const res = await updateRoomImage(roomId, file) as {
        apiResponse?: { imageUrl?: string }
      };
      // Build full URL from relative path returned by backend
      const relativePath = res?.apiResponse?.imageUrl ?? '';
      const newUrl = relativePath
        ? getAssetUrl(relativePath) ?? ''
        : (preview ?? '');
      onUpdated(newUrl);  // ← passes full URL to parent
    } catch {
      setError('Failed to upload image. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const displaySrc = preview
    ? (/^(https?:\/\/|data:)/i.test(preview) ? preview : getAssetUrl(preview))
    : null;

  return (
    <div
      ref={backdropRef}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm"
      role="presentation"
      onClick={(e) => { if (e.target === backdropRef.current) onClose(); }}
    >
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm mx-4 overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h2 className="text-lg font-bold text-gray-900">Change Group Photo</h2>
          <button onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-gray-100 text-gray-500 transition">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 py-6 flex flex-col items-center gap-4">
          {/* Preview circle */}
          <div
            role="button"
            tabIndex={0}
            aria-label="Select group photo"
            className="relative w-28 h-28 rounded-full overflow-hidden border-4 border-[#2D9CDB]/20 cursor-pointer group"
            onClick={() => inputRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                inputRef.current?.click();
              }
            }}
          >
            {displaySrc ? (
              <img src={displaySrc} alt={roomName}
                className="w-full h-full object-cover"
                onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
            ) : (
              <div className="w-full h-full bg-[#E8F3FF] flex items-center justify-center text-4xl font-bold text-[#2D9CDB]">
                {roomName.charAt(0).toUpperCase()}
              </div>
            )}
            <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
              <Camera className="w-8 h-8 text-white" />
            </div>
          </div>

          <p className="text-sm text-gray-500 text-center">
            Click the image to select a new photo<br />
            <span className="text-xs text-gray-400">PNG, JPG up to 5MB</span>
          </p>

          <input ref={inputRef} type="file" accept={getAcceptAttribute('chatroom-avatar')}
            className="hidden" onChange={handleFileChange} />

          <button onClick={() => inputRef.current?.click()}
            className="w-full py-2.5 rounded-xl border-2 border-dashed border-[#2D9CDB]/40 text-[#2D9CDB] text-sm font-medium hover:bg-[#E8F3FF] transition">
            Choose from device
          </button>

          {error && (
            <div className="w-full px-4 py-2.5 bg-red-50 border border-red-100 rounded-xl text-sm text-red-600 text-center">
              {error}
            </div>
          )}
        </div>

        <div className="flex gap-3 px-6 py-4 border-t border-gray-100 bg-gray-50">
          <button onClick={onClose} disabled={loading}
            className="flex-1 py-2.5 rounded-xl border border-gray-200 text-sm font-medium text-gray-600 hover:bg-gray-100 transition disabled:opacity-50">
            Cancel
          </button>
          <button onClick={handleSave} disabled={loading || !file}
            className="flex-1 py-2.5 rounded-xl bg-[#2D9CDB] text-white text-sm font-medium hover:bg-[#2589c3] transition disabled:opacity-40 flex items-center justify-center gap-2">
            {loading
              ? <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              : <Check className="w-4 h-4" />} Save Photo
          </button>
        </div>
      </div>
    </div>
  );
};

export default RoomImageModal;