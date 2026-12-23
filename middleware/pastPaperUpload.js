import multer from 'multer';

const allowedImageTypes = new Set([
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif'
]);

const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024, files: 1 },
    fileFilter(req, file, callback) {
        if (file.mimetype === 'application/pdf' || allowedImageTypes.has(file.mimetype)) {
            return callback(null, true);
        }

        return callback(new Error('Only PDF, JPEG, PNG, WebP, and GIF files are allowed.'));
    }
});

export default function uploadPastPaper(req, res, next) {
    upload.single('file')(req, res, (error) => {
        if (!error) return next();

        if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
            return res.status(413).json({
                success: false,
                message: 'The paper file must be 10 MB or smaller.'
            });
        }

        return res.status(400).json({
            success: false,
            message: error.message || 'Invalid paper upload.'
        });
    });
}
