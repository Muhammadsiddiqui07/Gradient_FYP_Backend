import mongoose from 'mongoose';

const { Schema } = mongoose;

const optionSchema = new Schema({
    key: {
        type: String,
        required: true
    },
    text: {
        type: String,
        required: true
    }
}, { _id: false });

const attemptedQuestionSchema = new Schema({
    questionId: {
        type: Schema.Types.ObjectId,
        required: true
    },
    prompt: {
        type: String,
        required: true
    },
    options: {
        type: [optionSchema],
        required: true
    },
    selectedOption: {
        type: String,
        default: null
    },
    correctOption: {
        type: String,
        required: true
    },
    marks: {
        type: Number,
        required: true,
        min: 0.01
    },
    isCorrect: {
        type: Boolean,
        default: false
    },
    awardedMarks: {
        type: Number,
        default: 0,
        min: 0
    }
}, { _id: false });

const quizAttemptSchema = new Schema({
    studentId: {
        type: Schema.Types.ObjectId,
        ref: 'Users',
        required: true,
        index: true
    },
    quizId: {
        type: Schema.Types.ObjectId,
        ref: 'Quiz',
        required: true,
        index: true
    },
    quizTitle: {
        type: String,
        required: true
    },
    subject: {
        type: String,
        required: true
    },
    topic: {
        type: String,
        required: true
    },
    passingPercentage: {
        type: Number,
        required: true,
        min: 0,
        max: 100
    },
    totalMarks: {
        type: Number,
        required: true,
        min: 0.01
    },
    obtainedMarks: {
        type: Number,
        default: null,
        min: 0
    },
    percentage: {
        type: Number,
        default: null,
        min: 0,
        max: 100
    },
    passed: {
        type: Boolean,
        default: null
    },
    correctCount: {
        type: Number,
        default: 0,
        min: 0
    },
    incorrectCount: {
        type: Number,
        default: 0,
        min: 0
    },
    unansweredCount: {
        type: Number,
        default: 0,
        min: 0
    },
    questions: {
        type: [attemptedQuestionSchema],
        required: true,
        validate: {
            validator(questions) {
                return questions.length > 0;
            },
            message: 'A quiz attempt must include at least one question.'
        }
    },
    status: {
        type: String,
        enum: ['submitted', 'graded'],
        default: 'submitted',
        required: true
    },
    submittedAt: {
        type: Date,
        default: Date.now,
        required: true
    },
    gradedAt: {
        type: Date,
        default: null
    }
}, {
    timestamps: true
});

quizAttemptSchema.index({ studentId: 1, submittedAt: -1 });
quizAttemptSchema.index({ status: 1, submittedAt: -1 });
quizAttemptSchema.index({ status: 1, subject: 1, submittedAt: -1 });

quizAttemptSchema.pre('validate', function () {
    if (this.status === 'graded' && (
        this.obtainedMarks === null ||
        this.percentage === null ||
        this.passed === null ||
        !this.gradedAt
    )) {
        this.invalidate('status', 'A graded attempt must include its calculated result.');
    }
});

const QuizAttempt = mongoose.model('QuizAttempt', quizAttemptSchema);

export default QuizAttempt;
