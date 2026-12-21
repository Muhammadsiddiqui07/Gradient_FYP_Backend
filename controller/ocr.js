import express from 'express';
import upload from '../middleware/upload.js';
import { extractText } from '../services/ocr.js';
import VerifyToken from '../middleware/index.js';

const router = express.Router();

router.post('/extract', VerifyToken, upload.single('image'), async (req, res) => {
    if (!req.file) {
        return res.status(400).json({ detail: 'Image file is required.' });
    }

    try {
        const token = req.headers.authorization.split(' ')[1];
        const result = await extractText(req.file, token, req.body.mode || 'auto');
        return res.json(result);
    } catch (error) {
        console.error('OCR extraction failed:', error.response?.data || error.message);
        if (error.response) {
            return res.status(error.response.status).json(error.response.data);
        }
        return res.status(error.statusCode || 502).json({
            detail: error.message || 'OCR extraction failed.'
        });
    }
});

export default router;
