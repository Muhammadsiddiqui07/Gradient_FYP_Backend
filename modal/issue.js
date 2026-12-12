import mongoose from 'mongoose';

const { Schema } = mongoose;

const issueSchema = new Schema({
    studentId: {
        type: Schema.Types.ObjectId,
        ref: 'Users',
        required: true
    },
    title: {
        type: String,
        required: true,
        trim: true,
        maxlength: 160
    },
    description: {
        type: String,
        required: true,
        trim: true,
        maxlength: 5000
    },
    category: {
        type: String,
        enum: ['quiz', 'account', 'ai_response', 'technical', 'other'],
        required: true
    },
    priority: {
        type: String,
        enum: ['low', 'medium', 'high', 'urgent'],
        default: 'medium',
        required: true
    },
    status: {
        type: String,
        enum: ['open', 'assigned', 'in_progress', 'resolved', 'closed'],
        default: 'open',
        required: true
    },
    assigneeId: {
        type: Schema.Types.ObjectId,
        ref: 'Admin',
        default: null
    },
    assignedBy: {
        type: Schema.Types.ObjectId,
        ref: 'Admin',
        default: null
    },
    assignedAt: {
        type: Date,
        default: null
    },
    resolutionNote: {
        type: String,
        default: '',
        trim: true,
        maxlength: 3000
    },
    resolvedBy: {
        type: Schema.Types.ObjectId,
        ref: 'Admin',
        default: null
    },
    resolvedAt: {
        type: Date,
        default: null
    },
    closedAt: {
        type: Date,
        default: null
    }
}, {
    timestamps: true
});

issueSchema.index({ studentId: 1, createdAt: -1 });
issueSchema.index({ status: 1, priority: 1, updatedAt: -1 });
issueSchema.index({ assigneeId: 1, status: 1, updatedAt: -1 });

issueSchema.pre('validate', function () {
    if (this.status === 'assigned' && !this.assigneeId) {
        this.invalidate('assigneeId', 'An assigned issue must have an admin assignee.');
    }

    if (this.status === 'resolved' && (
        !this.resolutionNote ||
        !this.resolvedBy ||
        !this.resolvedAt
    )) {
        this.invalidate('resolutionNote', 'A resolved issue must include its resolution details.');
    }

    if (this.status === 'closed' && !this.closedAt) {
        this.invalidate('closedAt', 'A closed issue must include its close timestamp.');
    }
});

const Issue = mongoose.model('Issue', issueSchema);

export default Issue;
