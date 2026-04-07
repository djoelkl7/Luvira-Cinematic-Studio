import React, { useRef } from 'react';
import { Upload, X, Image as ImageIcon } from 'lucide-react';
import { UploadedImage } from '../types';

interface ImageUploaderProps {
  label: string;
  image?: UploadedImage;
  onChange: (image: UploadedImage | undefined) => void;
  required?: boolean;
}

export const ImageUploader: React.FC<ImageUploaderProps> = ({ label, image, onChange, required }) => {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64String = reader.result as string;
        // Extract base64 data and mime type
        const matches = base64String.match(/^data:(.+);base64,(.+)$/);
        if (matches) {
           onChange({
            file,
            previewUrl: URL.createObjectURL(file),
            mimeType: matches[1],
            base64: matches[2],
          });
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleRemove = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange(undefined);
    if (inputRef.current) inputRef.current.value = '';
  };

  return (
    <div className="flex flex-col gap-2">
      <label className="text-sm font-medium text-stone-700 flex justify-between">
        <span>{label} {required && <span className="text-rose-500">*</span>}</span>
      </label>

      <div 
        onClick={() => inputRef.current?.click()}
        className={`
          group relative w-full aspect-video rounded-xl border-2 border-dashed transition-all cursor-pointer overflow-hidden
          ${image ? 'border-rose-200 bg-rose-50' : 'border-stone-300 hover:border-rose-400 hover:bg-stone-50'}
        `}
      >
        <input 
          ref={inputRef}
          type="file" 
          accept="image/*" 
          className="hidden" 
          onChange={handleFileChange}
        />

        {image ? (
          <>
            <img 
              src={image.previewUrl} 
              alt="Preview" 
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
               <button 
                onClick={handleRemove}
                className="p-2 bg-white rounded-full text-rose-600 hover:bg-rose-50 shadow-lg transform scale-90 group-hover:scale-100 transition-transform"
              >
                <X size={20} />
              </button>
            </div>
            <div className="absolute bottom-2 right-2 px-2 py-1 bg-black/50 text-white text-[10px] rounded backdrop-blur-sm">
              {image.mimeType.split('/')[1].toUpperCase()}
            </div>
          </>
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-stone-400 gap-2">
            <div className="p-3 bg-white rounded-full shadow-sm group-hover:shadow-md transition-shadow">
               <ImageIcon size={24} className="text-rose-300" />
            </div>
            <span className="text-xs font-medium">Click to upload image</span>
          </div>
        )}
      </div>
    </div>
  );
};
