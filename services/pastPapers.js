import { randomUUID } from 'node:crypto';
import { extname } from 'node:path';
import mongoose from 'mongoose';
import { v2 as cloudinary } from 'cloudinary';
import PastPaper from '../modal/pastPaper.js';

function formatPastPaper(paper) {
    return {
        _id: paper._id,
        filename: paper.filename,
        contentType: paper.contentType,
        size: paper.size,
        uploadedAt: paper.createdAt,
        subject: paper.subject,
        year: paper.year,
        fileUrl: `/api/papers/uploads/${paper._id}/file`
    };
}

function configureCloudinary() {
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
    const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
    const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();

    if (!cloudName || !apiKey || !apiSecret) {
        throw new Error(
            'CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET must be configured.'
        );
    }

    cloudinary.config({ cloud_name: cloudName, api_key: apiKey, api_secret: apiSecret });
}

function uploadToCloudinary(file) {
    configureCloudinary();

    const extension = extname(file.originalname).toLowerCase() || '.pdf';
    const publicId = `${randomUUID()}${extension}`;

    return new Promise((resolve, reject) => {
        const uploadStream = cloudinary.uploader.upload_stream({
            resource_type: 'raw',
            folder: 'past-papers',
            public_id: publicId
        }, (error, result) => {
            if (error) return reject(error);
            if (!result) return reject(new Error('Cloudinary returned no upload result.'));
            return resolve(result);
        });

        uploadStream.end(file.buffer);
    });
}

export async function savePastPaper(file, paper, adminId) {
    const uploadedFile = await uploadToCloudinary(file);

    try {
        const savedPaper = await PastPaper.create({
            subject: paper.subject,
            year: paper.year,
            filename: file.originalname,
            contentType: file.mimetype,
            size: uploadedFile.bytes,
            cloudinaryUrl: uploadedFile.secure_url,
            cloudinaryPublicId: uploadedFile.public_id,
            uploadedBy: adminId
        });

        return {
            _id: savedPaper._id,
            filename: savedPaper.filename,
            contentType: savedPaper.contentType,
            size: savedPaper.size,
            uploadedAt: savedPaper.createdAt,
            subject: savedPaper.subject,
            year: savedPaper.year
        };
    } catch (error) {
        try {
            await cloudinary.uploader.destroy(uploadedFile.public_id, {
                resource_type: 'raw'
            });
        } catch (cleanupError) {
            console.error('Failed to remove orphaned Cloudinary paper:', cleanupError);
        }
        throw error;
    }
}

export async function listPastPapers(filters) {
    const query = {};

    if (filters.subject) query.subject = filters.subject;
    if (filters.year) query.year = filters.year;

    const skip = (filters.page - 1) * filters.limit;
    const [papers, total] = await Promise.all([
        PastPaper.find(query)
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(filters.limit)
            .lean(),
        PastPaper.countDocuments(query)
    ]);

    return {
        total,
        page: filters.page,
        limit: filters.limit,
        data: papers.map(formatPastPaper)
    };
}

export async function getPastPaperById(paperId) {
    if (!mongoose.isValidObjectId(paperId)) return null;

    const paper = await PastPaper.findById(paperId)
        .select('_id filename contentType size createdAt subject year')
        .lean();

    return paper ? formatPastPaper(paper) : null;
}

export async function getPastPaperFile(paperId) {
    if (!mongoose.isValidObjectId(paperId)) return null;

    return PastPaper.findById(paperId)
        .select('cloudinaryUrl contentType')
        .lean();
}
