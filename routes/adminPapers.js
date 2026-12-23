import express from 'express';
import Joi from 'joi';
import VerifyToken from '../middleware/index.js';
import requireRole from '../middleware/requireRole.js';
import uploadPastPaper from '../middleware/pastPaperUpload.js';
import { savePastPaper } from '../services/pastPapers.js';

const router = express.Router();

const uploadMetadataSchema = Joi.object({
    subject: Joi.string().trim().min(1).max(100).required(),
    year: Joi.number().integer().min(1900).max(new Date().getFullYear()).required(),
    session: Joi.string().trim().min(1).max(80).required(),
    title: Joi.string().trim().allow('').max(160).default(''),
    paperCode: Joi.string().trim().allow('').max(80).default('')
}).unknown(false);

router.use(VerifyToken, requireRole('admin'));

router.post('/', uploadPastPaper, async (req, res) => {
    if (!req.file) {
        return res.status(400).json({
            success: false,
            message: 'Upload one file using the multipart field `file`.'
        });
    }

    try {
        const paper = await uploadMetadataSchema.validateAsync(req.body, {
            abortEarly: false,
            convert: true
        });
        const data = await savePastPaper(req.file, paper, req.user?._id ?? null);
        return res.status(201).json({
            success: true,
            message: 'Past paper uploaded successfully.',
            data: {
                ...data,
                fileUrl: `/api/papers/uploads/${data._id}/file`
            }
        });
    } catch (error) {
        if (error.isJoi) {
            return res.status(400).json({ success: false, message: error.message });
        }
        console.error('Error uploading past paper:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to upload past paper.'
        });
    }
});

export default router;
