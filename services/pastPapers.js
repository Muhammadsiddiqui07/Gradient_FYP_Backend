import mongoose from 'mongoose';

const bucketName = 'pastPapers';

function getBucket() {
    const database = mongoose.connection.db;
    if (!database) {
        throw new Error('MongoDB is not connected.');
    }
    return new mongoose.mongo.GridFSBucket(database, { bucketName });
}

export async function savePastPaper(file, paper, adminId) {
    const bucket = getBucket();
    const uploadStream = bucket.openUploadStream(file.originalname, {
        contentType: file.mimetype,
        metadata: {
            ...paper,
            uploadedBy: adminId
        }
    });

    await new Promise((resolve, reject) => {
        uploadStream.once('finish', resolve);
        uploadStream.once('error', reject);
        uploadStream.end(file.buffer);
    });

    const [storedFile] = await bucket.find({ _id: uploadStream.id }).limit(1).toArray();
    return {
        _id: storedFile._id,
        filename: storedFile.filename,
        contentType: storedFile.contentType,
        length: storedFile.length,
        uploadDate: storedFile.uploadDate,
        ...paper
    };
}

export async function listPastPapers(filters) {
    const bucket = getBucket();
    const query = {};

    if (filters.subject) query['metadata.subject'] = filters.subject;
    if (filters.year) query['metadata.year'] = filters.year;
    if (filters.session) query['metadata.session'] = filters.session;

    const skip = (filters.page - 1) * filters.limit;
    const [files, total] = await Promise.all([
        bucket.find(query)
            .sort({ uploadDate: -1 })
            .skip(skip)
            .limit(filters.limit)
            .toArray(),
        mongoose.connection.db.collection(`${bucketName}.files`).countDocuments(query)
    ]);

    return {
        total,
        page: filters.page,
        limit: filters.limit,
        data: files.map(file => ({
            _id: file._id,
            filename: file.filename,
            contentType: file.contentType,
            size: file.length,
            uploadedAt: file.uploadDate,
            subject: file.metadata?.subject,
            year: file.metadata?.year,
            session: file.metadata?.session,
            title: file.metadata?.title || '',
            paperCode: file.metadata?.paperCode || '',
            fileUrl: `/api/papers/uploads/${file._id}/file`
        }))
    };
}

export async function getPastPaperFile(paperId) {
    const bucket = getBucket();
    const _id = new mongoose.Types.ObjectId(paperId);
    const [file] = await bucket.find({ _id }).limit(1).toArray();
    if (!file) return null;

    return {
        file,
        stream: bucket.openDownloadStream(_id)
    };
}
