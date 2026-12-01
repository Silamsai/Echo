import {
  File, FileArchive, FileAudio, FileCode, FileImage, FileSpreadsheet, FileText, FileVideo, Presentation,
} from 'lucide-react';
import { createElement } from 'react';
import type { LucideIcon } from 'lucide-react';

/** Same limit as the server (backend/src/middleware/upload.ts). */
export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

/** Programs and scripts the server refuses; checked here too so the user hears it before uploading. */
const BLOCKED_EXTENSIONS = new Set([
  'exe', 'msi', 'msp', 'bat', 'cmd', 'com', 'scr', 'pif', 'cpl', 'vbs', 'vbe', 'js', 'jse',
  'wsf', 'wsh', 'ps1', 'psm1', 'hta', 'lnk', 'reg', 'jar', 'dll', 'sys', 'appx', 'msix',
]);

export type AttachmentKind = 'image' | 'video' | 'file';

export const fileExtension = (name = '') => {
  const dot = name.lastIndexOf('.');
  return dot === -1 ? '' : name.slice(dot + 1).toLowerCase();
};

export const formatFileSize = (bytes = 0) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10 * 1024 ? 1 : 0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

/** How a picked file will be sent; mirrors the server's choice. */
export const attachmentKind = (file: { type: string }): AttachmentKind => {
  const mime = file.type.toLowerCase();
  if (mime.startsWith('image/') && mime !== 'image/svg+xml') return 'image';
  if (mime.startsWith('video/')) return 'video';
  return 'file';
};

/** Returns a message to show when the file can't be sent, or null when it can. */
export const attachmentProblem = (file: File): string | null => {
  if (file.size === 0) return 'That file is empty.';
  if (file.size > MAX_UPLOAD_BYTES) return 'Files must be 25 MB or smaller.';
  if (BLOCKED_EXTENSIONS.has(fileExtension(file.name))) return 'Programs and scripts can’t be sent for safety reasons.';
  return null;
};

const ARCHIVES = new Set(['zip', 'rar', '7z', 'tar', 'gz', 'tgz', 'bz2', 'xz']);
const SHEETS = new Set(['xls', 'xlsx', 'csv', 'ods', 'numbers']);
const SLIDES = new Set(['ppt', 'pptx', 'odp', 'key']);
const DOCS = new Set(['pdf', 'doc', 'docx', 'odt', 'rtf', 'txt', 'md', 'pages']);
const CODE = new Set(['json', 'xml', 'html', 'css', 'ts', 'tsx', 'jsx', 'py', 'java', 'c', 'cpp', 'go', 'rs', 'sql', 'yml', 'yaml']);

/** Icon for a file card, from its MIME type and name. */
export const fileIcon = (mime = '', name = ''): LucideIcon => {
  const ext = fileExtension(name);
  if (mime.startsWith('image/')) return FileImage;
  if (mime.startsWith('video/')) return FileVideo;
  if (mime.startsWith('audio/')) return FileAudio;
  if (ARCHIVES.has(ext)) return FileArchive;
  if (SHEETS.has(ext)) return FileSpreadsheet;
  if (SLIDES.has(ext)) return Presentation;
  if (DOCS.has(ext)) return FileText;
  if (CODE.has(ext)) return FileCode;
  return File;
};

/** The file-type icon as an element (keeps components from being created during render). */
export const renderFileIcon = (mime = '', name = '', size = 18) => createElement(fileIcon(mime, name), { size });
