import path from 'node:path'
import * as mammoth from 'mammoth'
import { PDFParse } from 'pdf-parse'

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024 // 10 MB

export const SUPPORTED_EXTENSIONS = ['.txt', '.md', '.docx', '.pdf'] as const
export type SupportedExtension = (typeof SUPPORTED_EXTENSIONS)[number]

export interface UploadedDocumentFile {
  readonly originalname: string
  readonly mimetype: string
  readonly size: number
  readonly buffer: Buffer
}

export interface DocumentExtractors {
  readonly extractDocxText: (buffer: Buffer) => Promise<string>
  readonly extractPdfText: (buffer: Buffer) => Promise<string>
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

const defaultExtractors: DocumentExtractors = {
  async extractDocxText(buffer: Buffer): Promise<string> {
    const result = await mammoth.extractRawText({ buffer })
    return result.value
  },
  async extractPdfText(buffer: Buffer): Promise<string> {
    const parser = new PDFParse({ data: buffer })
    try {
      const result = await parser.getText()
      return result.text
    } finally {
      await parser.destroy()
    }
  },
}

export function isSupportedExtension(ext: string): ext is SupportedExtension {
  return (SUPPORTED_EXTENSIONS as readonly string[]).includes(ext.toLowerCase())
}

export async function extractTextFromUploadedFile(
  file: UploadedDocumentFile,
  extractors: DocumentExtractors = defaultExtractors,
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
      `Unsupported file format "${extension || file.mimetype}". Supported formats: .txt, .md, .docx, .pdf.`,
      415,
    )
  }

  let rawText = ''
  try {
    switch (extension) {
      case '.txt':
      case '.md':
        rawText = file.buffer.toString('utf-8')
        break
      case '.docx':
        rawText = await extractors.extractDocxText(file.buffer)
        break
      case '.pdf':
        rawText = await extractors.extractPdfText(file.buffer)
        break
    }
  } catch (error: unknown) {
    if (error instanceof DocumentExtractionError) {
      throw error
    }
    const reason = error instanceof Error ? error.message : 'Unknown document parsing failure'
    throw new DocumentExtractionError(
      `Failed to read "${file.originalname}": ${reason}`,
      422,
    )
  }

  const normalized = rawText.replace(/\r\n/g, '\n').trim()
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
  extractors: DocumentExtractors = defaultExtractors,
): Promise<ExtractedTranscriptResult> {
  const inlineText = (input.transcriptText ?? '').replace(/\r\n/g, '\n').trim()
  const fileText = input.file
    ? await extractTextFromUploadedFile(input.file, extractors)
    : ''

  const combinedText = [fileText, inlineText].filter(Boolean).join('\n\n').trim()

  if (!combinedText) {
    throw new DocumentExtractionError(
      'Please provide a meeting transcript by pasting text or attaching a document (.txt, .md, .docx, .pdf).',
      400,
    )
  }

  return {
    text: combinedText,
    sourceFileName: input.file?.originalname,
    characterCount: combinedText.length,
  }
}
