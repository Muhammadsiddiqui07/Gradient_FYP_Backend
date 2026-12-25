import mongoose from 'mongoose';

const { Schema } = mongoose;

const pastPaperSchema = new Schema({
    subject: {
        type: String,
        required: true,
        trim: true,
        maxlength: 100
    },
    year: {
        type: Number,
        required: true,
        min: 1900,
        max: new Date().getFullYear()
    },
    filename: {
        type: String,
        required: true
    },
    contentType: {
        type: String,
        required: true
    },
    size: {
        type: Number,
        required: true
    },
    cloudinaryUrl: {
        type: String,
        required: true
    },
    cloudinaryPublicId: {
        type: String,
        required: true
    },
    uploadedBy: {
        type: Schema.Types.ObjectId,
        default: null
    }
}, {
    timestamps: true,
    collection: 'pastPapers'
});

pastPaperSchema.index({ subject: 1, year: 1 });

const PastPaper = mongoose.models.PastPaper
    || mongoose.model('PastPaper', pastPaperSchema);

export default PastPaper;
