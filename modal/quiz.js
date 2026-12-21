import mongoose from 'mongoose';

const { Schema } = mongoose;

const optionSchema = new Schema({
    key: {
        type: String,
        required: true,
        uppercase: true,
        trim: true,
        match: /^[A-F]$/
    },
    text: {
        type: String,
        required: true,
        trim: true
    }
}, { _id: false });

const questionSchema = new Schema({
    prompt: {
        type: String,
        required: true,
        trim: true
    },
    options: {
        type: [optionSchema],
        required: true,
        validate: {
            validator(options) {
                if (options.length < 2 || options.length > 6) return false;
                const keys = options.map(option => option.key);
                return new Set(keys).size === keys.length;
            },
            message: 'Each question must have 2 to 6 options with unique keys.'
        }
    },
    correctOption: {
        type: String,
        required: true,
        uppercase: true,
        trim: true,
        match: /^[A-F]$/
    },
    marks: {
        type: Number,
        required: true,
        min: 0.01
    }
});

const quizSchema = new Schema({
    title: {
        type: String,
        required: true,
        trim: true,
        maxlength: 160
    },
    description: {
        type: String,
        default: '',
        trim: true,
        maxlength: 2000
    },
    subject: {
        type: String,
        required: true,
        trim: true,
        maxlength: 100
    },
    topic: {
        type: String,
        required: true,
        trim: true,
        maxlength: 160
    },
    instructions: {
        type: String,
        default: '',
        trim: true,
        maxlength: 2000
    },
    durationMinutes: {
        type: Number,
        min: 1,
        max: 600,
        default: null
    },
    passingPercentage: {
        type: Number,
        min: 0,
        max: 100,
        default: 50
    },
    status: {
        type: String,
        enum: ['draft', 'published'],
        default: 'draft'
    },
    questions: {
        type: [questionSchema],
        default: []
    },
    totalMarks: {
        type: Number,
        default: 0,
        min: 0
    },
    createdBy: {
        type: Schema.Types.ObjectId,
        ref: 'Admin',
        default: null
    },
    ownerId: {
        type: Schema.Types.ObjectId,
        ref: 'Users',
        default: null
    },
    updatedBy: {
        type: Schema.Types.ObjectId,
        ref: 'Admin',
        default: null
    }
}, {
    timestamps: true
});

quizSchema.pre('validate', function () {
    this.totalMarks = this.questions.reduce((total, question) => total + question.marks, 0);

    if (this.status === 'published' && this.questions.length === 0) {
        this.invalidate('questions', 'A quiz must contain at least one question before it can be published.');
    }

    for (const [index, question] of this.questions.entries()) {
        if (!question.options.some(option => option.key === question.correctOption)) {
            this.invalidate(
                `questions.${index}.correctOption`,
                'The correct option must match one of the question options.'
            );
        }
    }
});

quizSchema.index({ status: 1, subject: 1, updatedAt: -1 });

const Quiz = mongoose.model('Quiz', quizSchema);

export default Quiz;
