import multer from "multer";

import { TRANSCRIPT_MAX_FILE_SIZE_BYTES } from "../constants/transcript.js";

export const uploadTranscriptFile = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: TRANSCRIPT_MAX_FILE_SIZE_BYTES,
    files: 1,
  },
}).single("file");
