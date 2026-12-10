import multer from 'multer';

const MAX_FILE_SIZE_BYTES = 16 * 1024;

export const uploadTranscriptFile = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: 1,
  },
}).single('file');
