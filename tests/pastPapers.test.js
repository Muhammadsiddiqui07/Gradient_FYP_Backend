import { jest } from '@jest/globals';

const uploadStream = jest.fn();
const destroy = jest.fn();
const create = jest.fn();

jest.unstable_mockModule('cloudinary', () => ({
    v2: {
        config: jest.fn(),
        uploader: { upload_stream: uploadStream, destroy }
    }
}));

jest.unstable_mockModule('../modal/pastPaper.js', () => ({
    default: { create }
}));

const { savePastPaper } = await import('../services/pastPapers.js');

describe('savePastPaper', () => {
    beforeEach(() => {
        process.env.CLOUDINARY_CLOUD_NAME = 'test-cloud';
        process.env.CLOUDINARY_API_KEY = 'test-key';
        process.env.CLOUDINARY_API_SECRET = 'test-secret';
        uploadStream.mockImplementation((options, callback) => ({
            end(buffer) {
                callback(null, {
                    bytes: buffer.length,
                    secure_url: 'https://res.cloudinary.com/test-cloud/raw/upload/paper.pdf',
                    public_id: `past-papers/${options.public_id}`
                });
            }
        }));
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    test('uploads file bytes to Cloudinary and saves only metadata in MongoDB', async () => {
        const file = {
            originalname: 'paper.pdf',
            mimetype: 'application/pdf',
            buffer: Buffer.from('pdf content')
        };
        const paper = {
            subject: 'Math',
            year: 2025
        };
        const id = '507f1f77bcf86cd799439011';
        create.mockResolvedValue({
            _id: id,
            ...paper,
            filename: file.originalname,
            contentType: file.mimetype,
            size: file.buffer.length,
            createdAt: new Date('2025-01-01T00:00:00.000Z')
        });

        const result = await savePastPaper(file, paper, null);

        expect(uploadStream).toHaveBeenCalledWith(
            expect.objectContaining({
                resource_type: 'raw',
                folder: 'past-papers'
            }),
            expect.any(Function)
        );
        expect(create).toHaveBeenCalledWith(expect.objectContaining({
            ...paper,
            filename: file.originalname,
            contentType: file.mimetype,
            cloudinaryUrl: expect.stringContaining('cloudinary.com'),
            cloudinaryPublicId: expect.stringContaining('past-papers/')
        }));
        expect(create.mock.calls[0][0]).not.toHaveProperty('buffer');
        expect(result._id).toBe(id);
    });

    test('removes the Cloudinary upload if saving metadata fails', async () => {
        const file = {
            originalname: 'paper.pdf',
            mimetype: 'application/pdf',
            buffer: Buffer.from('pdf content')
        };
        const saveError = new Error('MongoDB unavailable');
        create.mockRejectedValue(saveError);

        await expect(savePastPaper(file, {
            subject: 'Math',
            year: 2025
        }, null)).rejects.toBe(saveError);

        expect(destroy).toHaveBeenCalledWith(
            expect.stringMatching(/^past-papers\//),
            { resource_type: 'raw' }
        );
    });
});
