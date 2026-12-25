import Joi from 'joi';
import mongoose from 'mongoose';
import {
    getPastPaperById,
    getPastPaperFile,
    listPastPapers
} from '../services/pastPapers.js';

const listQuerySchema = Joi.object({
    subject: Joi.string().trim().min(1).max(100),
    year: Joi.number().integer().min(1900).max(new Date().getFullYear()),
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(100).default(20)
}).unknown(false);

export async function listPastPapersController(req, res) {
    try {
        const filters = await listQuerySchema.validateAsync(req.query, {
            abortEarly: false,
            convert: true
        });
        const result = await listPastPapers(filters);
        return res.status(200).json({ success: true, ...result });
    } catch (error) {
        if (error.isJoi) {
            return res.status(400).json({ success: false, message: error.message });
        }
        console.error('Error fetching uploaded past papers:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to fetch uploaded past papers.'
        });
    }
}

export async function getStudentPastPaper(req, res) {
    if (!mongoose.isValidObjectId(req.params.paperId)) {
        return res.status(400).json({ success: false, message: 'Invalid paper ID.' });
    }

    try {
        const paper = await getPastPaperById(req.params.paperId);
        if (!paper) {
            return res.status(404).json({ success: false, message: 'Past paper not found.' });
        }

        return res.status(200).json({ success: true, data: paper });
    } catch (error) {
        console.error('Error fetching past paper:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to fetch past paper.'
        });
    }
}

export async function downloadStudentPastPaper(req, res) {
    if (!mongoose.isValidObjectId(req.params.paperId)) {
        return res.status(400).json({ success: false, message: 'Invalid paper ID.' });
    }

    try {
        const paper = await getPastPaperFile(req.params.paperId);
        if (!paper) {
            return res.status(404).json({ success: false, message: 'Past paper not found.' });
        }

        return res.redirect(paper.cloudinaryUrl);
    } catch (error) {
        console.error('Error redirecting to uploaded past paper:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to load past paper.'
        });
    }
}
