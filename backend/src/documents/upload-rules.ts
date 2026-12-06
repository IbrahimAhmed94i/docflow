// What a document file may be. The type is detected from the file's first bytes,
// never taken from the name or from what the client says.
export const ALLOWED_TYPES = [
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
];
export const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MiB
