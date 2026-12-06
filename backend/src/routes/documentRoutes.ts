import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { pdfUpload } from '../middleware/upload.js';
import {
  uploadDocument,
  listDocuments,
  getDocumentById,
  updateDocument,
  deleteDocument,
} from '../controllers/documentController.js';

const router = Router();

router.use(requireAuth);

router.post('/upload', pdfUpload.single('file'), uploadDocument);
router.get('/', listDocuments);
router.get('/:id', getDocumentById);
router.patch('/:id', updateDocument);
router.delete('/:id', deleteDocument);

export default router;
