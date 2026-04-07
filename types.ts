
export interface UploadedImage {
  file: File;
  previewUrl: string;
  base64: string;
  mimeType: string;
}

export type AspectRatio = '16:9' | '9:16';

export interface GenerationConfig {
  prompt: string;
  aspectRatio: AspectRatio;
  startImage?: UploadedImage;
  endImage?: UploadedImage;
  captions?: string;
  renderStart?: number;
}

export enum GenerationStatus {
  IDLE = 'IDLE',
  GENERATING = 'GENERATING',
  COMPLETE = 'COMPLETE',
  ERROR = 'ERROR',
}

export interface VideoResult {
  videoUri: string;
  expiresAt?: Date;
  captions?: string;
}

export interface HistoryItem {
  id: string;
  timestamp: number;
  prompt: string;
  aspectRatio: AspectRatio;
  videoUri: string;
  captions?: string;
  renderStart?: number;
}