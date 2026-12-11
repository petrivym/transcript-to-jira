import { describe, expect, it, vi } from 'vitest'
import {
  DocumentExtractionError,
  extractTextFromUploadedFile,
  MAX_UPLOAD_BYTES,
  resolveTranscriptInput,
  type DocumentExtractors,
} from '../documentExtractor.ts'

const mockExtractors: DocumentExtractors = {
  extractDocxText: vi.fn(async () => 'Extracted DOCX meeting notes'),
  extractPdfText: vi.fn(async () => 'Extracted PDF meeting notes'),
}

describe('documentExtractor service', () => {
  it('extracts UTF-8 text from .txt and .md buffers', async () => {
    const txtResult = await extractTextFromUploadedFile(
      {
        originalname: 'sprint-planning.txt',
        mimetype: 'text/plain',
        size: 32,
        buffer: Buffer.from('Line 1\r\nLine 2\r\n', 'utf-8'),
      },
      mockExtractors,
    )
    expect(txtResult).toBe('Line 1\nLine 2')

    const mdResult = await extractTextFromUploadedFile(
      {
        originalname: 'notes.md',
        mimetype: 'text/markdown',
        size: 20,
        buffer: Buffer.from('# Action Items\n- Task A', 'utf-8'),
      },
      mockExtractors,
    )
    expect(mdResult).toBe('# Action Items\n- Task A')
  })

  it('extracts text from .docx and .pdf files via dedicated extractors', async () => {
    const docxText = await extractTextFromUploadedFile(
      {
        originalname: 'meeting.docx',
        mimetype:
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        size: 128,
        buffer: Buffer.from('fake-docx-binary'),
      },
      mockExtractors,
    )
    expect(docxText).toBe('Extracted DOCX meeting notes')
    expect(mockExtractors.extractDocxText).toHaveBeenCalledOnce()

    const pdfText = await extractTextFromUploadedFile(
      {
        originalname: 'meeting.pdf',
        mimetype: 'application/pdf',
        size: 128,
        buffer: Buffer.from('fake-pdf-binary'),
      },
      mockExtractors,
    )
    expect(pdfText).toBe('Extracted PDF meeting notes')
    expect(mockExtractors.extractPdfText).toHaveBeenCalledOnce()
  })

  it('rejects empty files with 400 DocumentExtractionError', async () => {
    await expect(
      extractTextFromUploadedFile(
        {
          originalname: 'empty.txt',
          mimetype: 'text/plain',
          size: 0,
          buffer: Buffer.alloc(0),
        },
        mockExtractors,
      ),
    ).rejects.toMatchObject({
      name: 'DocumentExtractionError',
      statusCode: 400,
    })
  })

  it('rejects files larger than 10 MB with 413 DocumentExtractionError', async () => {
    await expect(
      extractTextFromUploadedFile(
        {
          originalname: 'huge.pdf',
          mimetype: 'application/pdf',
          size: MAX_UPLOAD_BYTES + 1,
          buffer: Buffer.from('oversized'),
        },
        mockExtractors,
      ),
    ).rejects.toMatchObject({
      name: 'DocumentExtractionError',
      statusCode: 413,
    })
  })

  it('rejects unsupported file extensions with 415 DocumentExtractionError', async () => {
    await expect(
      extractTextFromUploadedFile(
        {
          originalname: 'malware.exe',
          mimetype: 'application/octet-stream',
          size: 64,
          buffer: Buffer.from('binary'),
        },
        mockExtractors,
      ),
    ).rejects.toMatchObject({
      name: 'DocumentExtractionError',
      statusCode: 415,
    })
  })

  it('combines pasted transcriptText and uploaded file text in resolveTranscriptInput', async () => {
    const result = await resolveTranscriptInput(
      {
        transcriptText: 'Additional user note',
        file: {
          originalname: 'attached.txt',
          mimetype: 'text/plain',
          size: 18,
          buffer: Buffer.from('From attached file', 'utf-8'),
        },
      },
      mockExtractors,
    )

    expect(result.text).toBe('From attached file\n\nAdditional user note')
    expect(result.sourceFileName).toBe('attached.txt')
    expect(result.characterCount).toBe(result.text.length)
  })

  it('throws 400 DocumentExtractionError when both transcriptText and file are missing', async () => {
    await expect(
      resolveTranscriptInput({ transcriptText: '   ' }, mockExtractors),
    ).rejects.toBeInstanceOf(DocumentExtractionError)
  })
})
