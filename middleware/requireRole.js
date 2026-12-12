export default function requireRole(role) {
    return function roleGuard(req, res, next) {
        if (req.user?.role !== role) {
            return res.status(403).json({
                success: false,
                message: `${role === 'admin' ? 'Admin' : 'Student'} access is required.`
            });
        }
        return next();
    };
}
