import path from 'node:path'

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024 // 10 MB

export const SUPPORTED_EXTENSIONS = ['.txt'] as const
export type SupportedExtension = (typeof SUPPORTED_EXTENSIONS)[number]

export interface UploadedDocumentFile {
  readonly originalname: string
  readonly mimetype: string
  readonly size: number
  readonly buffer: Buffer
}

export interface ExtractTranscriptInput {
  readonly transcriptText?: string
  readonly file?: UploadedDocumentFile
}

export interface ExtractedTranscriptResult {
  readonly text: string
  readonly sourceFileName?: string
  readonly characterCount: number
}

export class DocumentExtractionError extends Error {
  readonly statusCode: number

  constructor(message: string, statusCode = 400) {
    super(message)
    this.name = 'DocumentExtractionError'
    this.statusCode = statusCode
  }
}

export function isSupportedExtension(ext: string): ext is SupportedExtension {
  return (SUPPORTED_EXTENSIONS as readonly string[]).includes(ext.toLowerCase())
}

export async function extractTextFromUploadedFile(
  file: UploadedDocumentFile,
): Promise<string> {
  if (file.size > MAX_UPLOAD_BYTES || file.buffer.byteLength > MAX_UPLOAD_BYTES) {
    throw new DocumentExtractionError(
      `Attached file "${file.originalname}" exceeds the maximum allowed size of 10 MB.`,
      413,
    )
  }

  if (file.size === 0 || file.buffer.byteLength === 0) {
    throw new DocumentExtractionError(`Attached file "${file.originalname}" is empty.`, 400)
  }

  const extension = path.extname(file.originalname).toLowerCase()
  if (!isSupportedExtension(extension)) {
    throw new DocumentExtractionError(
      `Unsupported file format "${extension || file.mimetype}". Supported formats: .txt.`,
      415,
    )
  }

  const normalized = file.buffer.toString('utf-8').replace(/\r\n/g, '\n').trim()
  if (!normalized) {
    throw new DocumentExtractionError(
      `No readable text could be extracted from "${file.originalname}".`,
      422,
    )
  }

  return normalized
}

export async function resolveTranscriptInput(
  input: ExtractTranscriptInput,
): Promise<ExtractedTranscriptResult> {
  const inlineText = (input.transcriptText ?? '').replace(/\r\n/g, '\n').trim()
  const fileText = input.file ? await extractTextFromUploadedFile(input.file) : ''

  const combinedText = [fileText, inlineText].filter(Boolean).join('\n\n').trim()

  if (!combinedText) {
    throw new DocumentExtractionError(
      'Please provide a meeting transcript by pasting text or attaching a .txt file.',
      400,
    )
  }

  return {
    text: combinedText,
    sourceFileName: input.file?.originalname,
    characterCount: combinedText.length,
  }
}
