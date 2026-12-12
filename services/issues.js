import Issue from '../modal/issue.js';
import Admin from '../modal/admin.js';
import IssueServiceError from './issueServiceError.js';

const statusTransitions = {
    open: ['in_progress'],
    assigned: ['open', 'in_progress'],
    in_progress: ['open', 'assigned'],
    resolved: ['closed'],
    closed: []
};

function getCreatedAtFilter(filters) {
    const dateFilter = {};
    if (filters.fromDate) {
        dateFilter.$gte = new Date(`${filters.fromDate}T00:00:00.000Z`);
    }
    if (filters.toDate) {
        dateFilter.$lte = new Date(`${filters.toDate}T23:59:59.999Z`);
    }
    return Object.keys(dateFilter).length ? { createdAt: dateFilter } : {};
}

export async function createStudentIssue(payload, studentId) {
    return Issue.create({
        ...payload,
        studentId
    });
}

export async function listStudentIssues(studentId, filters) {
    const query = { studentId };
    if (filters.status) query.status = filters.status;

    const skip = (filters.page - 1) * filters.limit;
    const [issues, total] = await Promise.all([
        Issue.find(query)
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(filters.limit)
            .lean(),
        Issue.countDocuments(query)
    ]);

    return {
        total,
        page: filters.page,
        limit: filters.limit,
        data: issues
    };
}

export async function getStudentIssue(issueId, studentId) {
    return Issue.findOne({ _id: issueId, studentId }).lean();
}

export async function listAdminIssues(filters) {
    const query = getCreatedAtFilter(filters);
    if (filters.status) query.status = filters.status;
    if (filters.priority) query.priority = filters.priority;
    if (filters.category) query.category = filters.category;
    if (filters.assigneeId) query.assigneeId = filters.assigneeId;
    if (filters.search) {
        const escapedSearch = filters.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        query.$or = [
            { title: { $regex: escapedSearch, $options: 'i' } },
            { description: { $regex: escapedSearch, $options: 'i' } }
        ];
    }

    const skip = (filters.page - 1) * filters.limit;
    const [issues, total] = await Promise.all([
        Issue.find(query)
            .populate('studentId', 'firstName lastName email')
            .populate('assigneeId', 'firstName lastName email')
            .sort({ updatedAt: -1 })
            .skip(skip)
            .limit(filters.limit)
            .lean(),
        Issue.countDocuments(query)
    ]);

    return {
        total,
        page: filters.page,
        limit: filters.limit,
        data: issues
    };
}

export async function getAdminIssue(issueId) {
    return Issue.findById(issueId)
        .populate('studentId', 'firstName lastName email')
        .populate('assigneeId', 'firstName lastName email')
        .lean();
}

export async function assignIssue(issueId, assigneeId, adminId) {
    const issue = await Issue.findById(issueId);
    if (!issue) return null;

    if (issue.status === 'resolved' || issue.status === 'closed') {
        throw new IssueServiceError(409, 'A resolved or closed issue cannot be reassigned.');
    }

    const assignee = await Admin.findById(assigneeId).select('_id');
    if (!assignee) {
        throw new IssueServiceError(404, 'Assigned admin not found.');
    }

    issue.assigneeId = assignee._id;
    issue.assignedBy = adminId;
    issue.assignedAt = new Date();
    issue.status = 'assigned';
    await issue.save();
    return issue;
}

export async function updateIssueStatus(issueId, status) {
    const issue = await Issue.findById(issueId);
    if (!issue) return null;
    if (issue.status === status) return issue;

    if (issue.status !== status && !statusTransitions[issue.status]?.includes(status)) {
        throw new IssueServiceError(
            409,
            `Issue status cannot change from ${issue.status} to ${status}.`
        );
    }

    if (status === 'closed' && issue.status !== 'resolved') {
        throw new IssueServiceError(409, 'Only a resolved issue can be closed.');
    }

    issue.status = status;
    if (status === 'closed') issue.closedAt = new Date();
    if (status !== 'closed') issue.closedAt = null;
    if (status === 'open') {
        issue.assigneeId = null;
        issue.assignedBy = null;
        issue.assignedAt = null;
    }
    await issue.save();
    return issue;
}

export async function resolveIssue(issueId, resolutionNote, adminId) {
    const issue = await Issue.findById(issueId);
    if (!issue) return null;

    if (issue.status === 'resolved' || issue.status === 'closed') {
        throw new IssueServiceError(409, 'This issue is already resolved or closed.');
    }

    issue.status = 'resolved';
    issue.resolutionNote = resolutionNote;
    issue.resolvedBy = adminId;
    issue.resolvedAt = new Date();
    issue.closedAt = null;
    await issue.save();
    return issue;
}
