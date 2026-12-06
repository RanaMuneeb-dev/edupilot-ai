import fs from 'fs/promises';
import path from 'path';
import pdfParse from 'pdf-parse';
import mammoth from 'mammoth';
import JSZip from 'jszip';
import { AppError } from '../../utils/AppError.js';

export interface PageText {
  pageNumber: number;
  text: string;
}

export interface TextChunk {
  chunkIndex: number;
  pageNumber: number;
  content: string;
  tokenEstimate: number;
}

export interface ParsedPdfResult {
  pageCount: number;
  pages: PageText[];
  chunks: TextChunk[];
  extractedTopics: string[];
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'into', 'your', 'about',
  'chapter', 'lecture', 'notes', 'page', 'section', 'summary', 'introduction',
  'overview', 'example', 'examples', 'using', 'based', 'between', 'which',
  'where', 'when', 'what', 'there', 'their', 'these', 'those', 'have', 'will',
  'can', 'are', 'was', 'were', 'been', 'being', 'more', 'also', 'such', 'than',
  'then', 'only', 'other', 'some', 'each', 'both', 'most', 'study', 'course',
]);

export function splitTextIntoChunks(
  pages: PageText[],
  chunkSize = 800,
  overlap = 120
): TextChunk[] {
  const chunks: TextChunk[] = [];
  let chunkIndex = 0;

  for (const page of pages) {
    const clean = page.text.replace(/\s+/g, ' ').trim();
    if (!clean) continue;

    if (clean.length <= chunkSize) {
      chunks.push({
        chunkIndex: chunkIndex++,
        pageNumber: page.pageNumber,
        content: clean,
        tokenEstimate: Math.ceil(clean.length / 4),
      });
      continue;
    }

    let start = 0;
    while (start < clean.length) {
      let end = Math.min(start + chunkSize, clean.length);
      if (end < clean.length) {
        const lastSpace = clean.lastIndexOf(' ', end);
        if (lastSpace > start + chunkSize * 0.5) {
          end = lastSpace;
        }
      }
      const slice = clean.slice(start, end).trim();
      if (slice.length > 20) {
        chunks.push({
          chunkIndex: chunkIndex++,
          pageNumber: page.pageNumber,
          content: slice,
          tokenEstimate: Math.ceil(slice.length / 4),
        });
      }
      if (end >= clean.length) break;
      start = Math.max(end - overlap, start + 1);
    }
  }

  return chunks;
}

export function extractTopicsHeuristically(pages: PageText[], fallbackSubject: string): string[] {
  const candidates = new Map<string, number>();

  for (const page of pages) {
    const lines = page.text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length >= 4 && l.length <= 65);

    for (const line of lines) {
      const cleaned = line
        .replace(/^(\d+(\.\d+)*|[IVX]+|#+\s*)\s*[\.\):\-]?\s*/i, '')
        .replace(/[^\w\s\-&/]/g, '')
        .trim();

      const words = cleaned.split(/\s+/).filter(Boolean);
      if (words.length >= 1 && words.length <= 5) {
        const meaningful = words.filter((w) => !STOP_WORDS.has(w.toLowerCase()) && w.length > 2);
        if (meaningful.length >= 1 && /^[A-Z]/.test(cleaned)) {
          candidates.set(cleaned, (candidates.get(cleaned) || 0) + 2);
        }
      }
    }
  }

  if (candidates.size < 3) {
    const freq = new Map<string, number>();
    const allText = pages.map((p) => p.text).join(' ');
    const tokens = allText.match(/\b[A-Za-z][a-zA-Z\-]{3,}\b/g) || [];
    for (const tok of tokens) {
      const lower = tok.toLowerCase();
      if (!STOP_WORDS.has(lower)) {
        const normalized = tok.charAt(0).toUpperCase() + tok.slice(1).toLowerCase();
        freq.set(normalized, (freq.get(normalized) || 0) + 1);
      }
    }
    const topTerms = [...freq.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([term]) => term);
    for (const t of topTerms) {
      if (!candidates.has(t)) candidates.set(t, 1);
    }
  }

  const ranked = [...candidates.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([topic]) => topic)
    .slice(0, 8);

  if (ranked.length === 0 && fallbackSubject) {
    return [fallbackSubject];
  }
  return ranked;
}

function splitLongTextIntoPages(rawText: string, sectionSize = 2400): PageText[] {
  const normalized = rawText.replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];

  const paragraphs = normalized.split(/\n{2,}/);
  const pages: PageText[] = [];
  let current = '';
  let pageNum = 1;

  for (const para of paragraphs) {
    const p = para.trim();
    if (!p) continue;
    if (current && current.length + p.length + 2 > sectionSize) {
      pages.push({ pageNumber: pageNum++, text: current.trim() });
      current = p;
    } else {
      current = current ? `${current}\n\n${p}` : p;
    }
  }

  if (current.trim()) {
    pages.push({ pageNumber: pageNum, text: current.trim() });
  }

  return pages;
}

function decodeXmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'");
}

function extractTextFromSlideXml(xml: string): string {
  // Preserve paragraph breaks between <a:p> blocks and collect <a:t> runs
  const paragraphs: string[] = [];
  const pMatches = xml.match(/<a:p\b[^>]*>[\s\S]*?<\/a:p>/g) || [xml];
  for (const pBlock of pMatches) {
    const texts: string[] = [];
    const tRegex = /<a:t\b[^>]*>([\s\S]*?)<\/a:t>/g;
    let match: RegExpExecArray | null;
    while ((match = tRegex.exec(pBlock)) !== null) {
      const val = decodeXmlEntities(match[1]).trim();
      if (val) texts.push(val);
    }
    if (texts.length > 0) {
      paragraphs.push(texts.join(' '));
    }
  }
  return paragraphs.join('\n').trim();
}

async function parsePptxBuffer(buffer: Buffer): Promise<{ pages: PageText[]; pageCount: number }> {
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(buffer);
  } catch {
    throw new AppError(
      'Invalid or corrupted PPTX file. Please verify the presentation and try again.',
      400,
      'INVALID_DOCUMENT'
    );
  }

  const slideFiles = Object.keys(zip.files)
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
    .sort((a, b) => {
      const numA = parseInt(a.match(/slide(\d+)\.xml/i)?.[1] || '0', 10);
      const numB = parseInt(b.match(/slide(\d+)\.xml/i)?.[1] || '0', 10);
      return numA - numB;
    });

  if (slideFiles.length === 0) {
    throw new AppError(
      'No slides were found inside this PPTX presentation.',
      400,
      'EMPTY_DOCUMENT'
    );
  }

  const pages: PageText[] = [];
  for (const slidePath of slideFiles) {
    const slideNum = parseInt(slidePath.match(/slide(\d+)\.xml/i)?.[1] || '1', 10);
    const xml = await zip.files[slidePath].async('string');
    const slideText = extractTextFromSlideXml(xml);
    if (slideText) {
      pages.push({ pageNumber: slideNum, text: slideText });
    }
  }

  return { pages, pageCount: slideFiles.length };
}

async function parseDocxBuffer(buffer: Buffer): Promise<{ pages: PageText[]; pageCount: number }> {
  try {
    const result = await mammoth.extractRawText({ buffer });
    const pages = splitLongTextIntoPages(result.value || '');
    return { pages, pageCount: pages.length };
  } catch {
    throw new AppError(
      'Invalid or corrupted DOCX file. Please verify the document and try again.',
      400,
      'INVALID_DOCUMENT'
    );
  }
}

export async function parsePdfFile(
  filePath: string,
  subject: string
): Promise<ParsedPdfResult> {
  return parseDocumentFile(filePath, '.pdf', subject);
}

export async function parseDocumentFile(
  filePath: string,
  originalFileNameOrExt: string,
  subject: string
): Promise<ParsedPdfResult> {
  const buffer = await fs.readFile(filePath);
  if (!buffer || buffer.length === 0) {
    throw new AppError('The uploaded file is empty.', 400, 'EMPTY_DOCUMENT');
  }

  const ext = originalFileNameOrExt.startsWith('.')
    ? originalFileNameOrExt.toLowerCase()
    : path.extname(originalFileNameOrExt).toLowerCase();

  let pages: PageText[] = [];
  let pageCount = 0;

  if (ext === '.pdf') {
    let pageCounter = 0;
    try {
      const data = await pdfParse(Uint8Array.from(buffer) as unknown as Buffer, {
        pagerender: async (pageData: {
          getTextContent: () => Promise<{ items: Array<{ str?: string }> }>;
        }) => {
          pageCounter += 1;
          const textContent = await pageData.getTextContent();
          const pageStrings = textContent.items
            .map((item) => item.str || '')
            .join(' ')
            .replace(/\s+/g, ' ')
            .trim();
          pages.push({
            pageNumber: pageCounter,
            text: pageStrings,
          });
          return pageStrings;
        },
      });
      pageCount = data.numpages || pages.length;
    } catch (err) {
      if (err instanceof AppError) throw err;
      throw new AppError(
        'Invalid or corrupted PDF file. Please verify the file and try again.',
        400,
        'INVALID_PDF'
      );
    }
  } else if (ext === '.docx') {
    const res = await parseDocxBuffer(buffer);
    pages = res.pages;
    pageCount = res.pageCount;
  } else if (ext === '.pptx') {
    const res = await parsePptxBuffer(buffer);
    pages = res.pages;
    pageCount = res.pageCount;
  } else if (ext === '.txt' || ext === '.md') {
    const text = buffer.toString('utf8');
    pages = splitLongTextIntoPages(text);
    pageCount = pages.length;
  } else {
    throw new AppError(
      'Unsupported file format. Please upload a PDF, DOCX, PPTX, TXT, or MD file.',
      400,
      'INVALID_FILE_TYPE'
    );
  }

  const totalText = pages.map((p) => p.text).join('').trim();
  if (!totalText) {
    throw new AppError(
      'No extractable text was found in this file. For PDFs or slides, ensure they contain selectable text rather than scanned images only.',
      400,
      'NO_TEXT_IN_PDF'
    );
  }

  const chunks = splitTextIntoChunks(pages);
  if (chunks.length === 0) {
    throw new AppError(
      'Could not extract meaningful text chunks from this document.',
      400,
      'NO_TEXT_IN_PDF'
    );
  }

  const extractedTopics = extractTopicsHeuristically(pages, subject);

  return {
    pageCount: pageCount || pages.length,
    pages,
    chunks,
    extractedTopics,
  };
}
