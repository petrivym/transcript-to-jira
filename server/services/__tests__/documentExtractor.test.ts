import { describe, expect, it } from 'vitest'
import {
  DocumentExtractionError,
  extractTextFromUploadedFile,
  MAX_UPLOAD_BYTES,
  resolveTranscriptInput,
} from '../documentExtractor.ts'

describe('documentExtractor service', () => {
  it('extracts UTF-8 text from a .txt buffer', async () => {
    const txtResult = await extractTextFromUploadedFile({
      originalname: 'sprint-planning.txt',
      mimetype: 'text/plain',
      size: 32,
      buffer: Buffer.from('Line 1\r\nLine 2\r\n', 'utf-8'),
    })
    expect(txtResult).toBe('Line 1\nLine 2')
  })

  it('rejects .md, .docx, and .pdf uploads', async () => {
    const rejectedFiles = [
      { originalname: 'notes.md', mimetype: 'text/markdown' },
      {
        originalname: 'meeting.docx',
        mimetype:
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      },
      { originalname: 'notes.pdf', mimetype: 'application/pdf' },
    ]

    for (const file of rejectedFiles) {
      await expect(
        extractTextFromUploadedFile({
          ...file,
          size: 16,
          buffer: Buffer.from('meeting notes', 'utf-8'),
        }),
      ).rejects.toMatchObject({
        name: 'DocumentExtractionError',
        statusCode: 415,
      })
    }
  })

  it('rejects empty files with 400 DocumentExtractionError', async () => {
    await expect(
      extractTextFromUploadedFile({
        originalname: 'empty.txt',
        mimetype: 'text/plain',
        size: 0,
        buffer: Buffer.alloc(0),
      }),
    ).rejects.toMatchObject({
      name: 'DocumentExtractionError',
      statusCode: 400,
    })
  })

  it('rejects files larger than 10 MB with 413 DocumentExtractionError', async () => {
    await expect(
      extractTextFromUploadedFile({
        originalname: 'huge.txt',
        mimetype: 'text/plain',
        size: MAX_UPLOAD_BYTES + 1,
        buffer: Buffer.from('oversized'),
      }),
    ).rejects.toMatchObject({
      name: 'DocumentExtractionError',
      statusCode: 413,
    })
  })

  it('rejects unsupported file extensions with 415 DocumentExtractionError', async () => {
    await expect(
      extractTextFromUploadedFile({
        originalname: 'malware.exe',
        mimetype: 'application/octet-stream',
        size: 64,
        buffer: Buffer.from('binary'),
      }),
    ).rejects.toMatchObject({
      name: 'DocumentExtractionError',
      statusCode: 415,
    })
  })

  it('combines pasted transcriptText and uploaded file text in resolveTranscriptInput', async () => {
    const result = await resolveTranscriptInput({
      transcriptText: 'Additional user note',
      file: {
        originalname: 'attached.txt',
        mimetype: 'text/plain',
        size: 18,
        buffer: Buffer.from('From attached file', 'utf-8'),
      },
    })

    expect(result.text).toBe('From attached file\n\nAdditional user note')
    expect(result.sourceFileName).toBe('attached.txt')
    expect(result.characterCount).toBe(result.text.length)
  })

  it('throws 400 DocumentExtractionError when both transcriptText and file are missing', async () => {
    await expect(resolveTranscriptInput({ transcriptText: '   ' })).rejects.toBeInstanceOf(
      DocumentExtractionError,
    )
  })
})
