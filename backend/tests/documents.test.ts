import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import JSZip from 'jszip';
import { createApp } from '../src/app.js';

async function createSamplePptxBuffer(): Promise<Buffer> {
  const zip = new JSZip();
  zip.file(
    'ppt/slides/slide1.xml',
    '<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:cSld><p:spTree><p:sp><p:txBody><a:p><a:r><a:t>Dynamic Programming</a:t></a:r></a:p><a:p><a:r><a:t>Memoization stores subproblem results top down.</a:t></a:r></a:p></p:txBody></p:sp></p:spTree></p:cSld></p:sld>'
  );
  zip.file(
    'ppt/slides/slide2.xml',
    '<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:cSld><p:spTree><p:sp><p:txBody><a:p><a:r><a:t>Tabulation builds solutions bottom up.</a:t></a:r></a:p></p:txBody></p:sp></p:spTree></p:cSld></p:sld>'
  );
  return zip.generateAsync({ type: 'nodebuffer' });
}

async function createSampleDocxBuffer(): Promise<Buffer> {
  const zip = new JSZip();
  zip.file(
    '[Content_Types].xml',
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'
  );
  zip.file(
    '_rels/.rels',
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'
  );
  zip.file(
    'word/document.xml',
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Operating Systems Scheduling</w:t></w:r></w:p><w:p><w:r><w:t>Round Robin gives every ready process a fixed time quantum.</w:t></w:r></w:p></w:body></w:document>'
  );
  return zip.generateAsync({ type: 'nodebuffer' });
}

function createSamplePdfBuffer(lines: string[]): Buffer {
  // Construct a minimal, valid 1-page PDF containing extractable text
  const textOps = lines
    .map((line, i) => `BT /F1 12 Tf 50 ${740 - i * 24} Td (${line.replace(/[()\\]/g, '')}) Tj ET`)
    .join('\n');

  const objects: string[] = [];
  objects.push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  objects.push('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');
  objects.push(
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n'
  );
  objects.push(
    `4 0 obj\n<< /Length ${Buffer.byteLength(textOps, 'utf8')} >>\nstream\n${textOps}\nendstream\nendobj\n`
  );
  objects.push(
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n'
  );

  let pdf = '%PDF-1.4\n';
  for (const obj of objects) {
    pdf += obj;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n0\n%%EOF`;
  return Buffer.from(pdf, 'utf8');
}

describe('Phase 3 Documents & Dashboard Overview API', () => {
  let mongod: MongoMemoryServer;
  const app = createApp();
  let user1Token = '';
  let user2Token = '';
  let uploadedDocId = '';

  before(async () => {
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());

    const u1 = await request(app).post('/api/auth/register').send({
      fullName: 'Student One',
      email: 'student1@uni.edu',
      password: 'Password123',
    });
    user1Token = u1.body.token;

    const u2 = await request(app).post('/api/auth/register').send({
      fullName: 'Student Two',
      email: 'student2@uni.edu',
      password: 'Password123',
    });
    user2Token = u2.body.token;
  });

  after(async () => {
    await mongoose.disconnect();
    await mongod.stop();
  });

  it('rejects unsupported file uploads', async () => {
    const res = await request(app)
      .post('/api/documents/upload')
      .set('Authorization', `Bearer ${user1Token}`)
      .attach('file', Buffer.from('binary payload'), 'program.exe');

    assert.equal(res.status, 400);

    const legacy = await request(app)
      .post('/api/documents/upload')
      .set('Authorization', `Bearer ${user1Token}`)
      .attach('file', Buffer.from('legacy'), 'slides.ppt');

    assert.equal(legacy.status, 400);
  });

  it('uploads and extracts text from TXT, PPTX slides, and DOCX documents', async () => {
    const txtRes = await request(app)
      .post('/api/documents/upload')
      .set('Authorization', `Bearer ${user1Token}`)
      .field('title', 'Quick Study Notes')
      .field('subject', 'Algorithms')
      .attach('file', Buffer.from('Greedy Algorithms\nDijkstra shortest path selects minimum distance vertex.'), 'notes.txt');
    assert.equal(txtRes.status, 201, JSON.stringify(txtRes.body));
    assert.equal(txtRes.body.document.status, 'ready');
    assert.ok(txtRes.body.document.chunkCount >= 1);

    const pptxBuf = await createSamplePptxBuffer();
    const pptxRes = await request(app)
      .post('/api/documents/upload')
      .set('Authorization', `Bearer ${user1Token}`)
      .field('subject', 'Algorithms')
      .attach('file', pptxBuf, 'dp-slides.pptx');
    assert.equal(pptxRes.status, 201, JSON.stringify(pptxRes.body));
    assert.equal(pptxRes.body.document.pageCount, 2);
    assert.equal(pptxRes.body.document.chunkCount, 2);

    const docxBuf = await createSampleDocxBuffer();
    const docxRes = await request(app)
      .post('/api/documents/upload')
      .set('Authorization', `Bearer ${user1Token}`)
      .field('subject', 'Operating Systems')
      .attach('file', docxBuf, 'os-notes.docx');
    assert.equal(docxRes.status, 201, JSON.stringify(docxRes.body));
    assert.equal(docxRes.body.document.status, 'ready');
    assert.ok(docxRes.body.document.chunkCount >= 1);

    // Clean up extra test documents so subsequent count assertions remain deterministic
    for (const id of [txtRes.body.document._id, pptxRes.body.document._id, docxRes.body.document._id]) {
      await request(app)
        .delete(`/api/documents/${id}`)
        .set('Authorization', `Bearer ${user1Token}`);
    }
  });

  it('uploads and extracts text, page numbers, chunks, and topics from a valid PDF', async () => {
    const pdfBuf = createSamplePdfBuffer([
      'Binary Trees and Traversal',
      'A binary tree is a hierarchical data structure where each node has at most two children.',
      'Preorder inorder and postorder traversals visit nodes systematically.',
      'Graph Algorithms',
      'Breadth First Search uses a queue for level order traversal.',
    ]);

    const res = await request(app)
      .post('/api/documents/upload')
      .set('Authorization', `Bearer ${user1Token}`)
      .field('title', 'Data Structures Lecture 4')
      .field('subject', 'Data Structures')
      .attach('file', pdfBuf, 'ds-lecture4.pdf');

    assert.equal(res.status, 201, JSON.stringify(res.body));
    assert.equal(res.body.document.status, 'ready');
    assert.equal(res.body.document.pageCount, 1);
    assert.ok(res.body.document.chunkCount >= 1);
    assert.ok(res.body.document.extractedTopics.length >= 1);
    uploadedDocId = res.body.document._id;
  });

  it('prevents cross-user access to uploaded documents', async () => {
    const res = await request(app)
      .get(`/api/documents/${uploadedDocId}`)
      .set('Authorization', `Bearer ${user2Token}`);
    assert.equal(res.status, 404);

    const del = await request(app)
      .delete(`/api/documents/${uploadedDocId}`)
      .set('Authorization', `Bearer ${user2Token}`);
    assert.equal(del.status, 404);
  });

  it('returns real dashboard statistics matching uploaded documents', async () => {
    const res = await request(app)
      .get('/api/learning/overview')
      .set('Authorization', `Bearer ${user1Token}`);

    assert.equal(res.status, 200);
    assert.equal(res.body.stats.documentsUploaded, 1);
    assert.equal(res.body.continueLearning.length, 1);
    assert.ok(res.body.recommendations.length >= 1);
  });

  it('deletes user document cleanly', async () => {
    const del = await request(app)
      .delete(`/api/documents/${uploadedDocId}`)
      .set('Authorization', `Bearer ${user1Token}`);
    assert.equal(del.status, 200);

    const list = await request(app)
      .get('/api/documents')
      .set('Authorization', `Bearer ${user1Token}`);
    assert.equal(list.body.documents.length, 0);
  });
});
