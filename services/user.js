import express from 'express';
import User from '../modal/user.js';
import Admin from '../modal/admin.js';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import Joi from 'joi';
import { OAuth2Client } from 'google-auth-library';
import { sendOTP } from '../utils/mailer.js';
import VerifyToken from '../middleware/index.js';
import Notification from '../modal/notification.js';
import History from '../modal/history.js';
import { sendPushNotification } from './notificationService.js';

const router = express.Router();

const JWT_SECRET = process.env.JWT_SECRET || 'MS_SECRET';
const SuperAdminEmail = process.env.SUPER_ADMIN_EMAIL?.trim() ?? '';
const SuperAdminPassword = process.env.SUPER_ADMIN_PASSWORD?.trim() ?? '';
const GoogleClientId = process.env.GOOGLE_CLIENT_ID?.trim() ?? '';
const googleClient = GoogleClientId ? new OAuth2Client(GoogleClientId) : null;

function isSuperAdminLogin(email, password) {
    if (!SuperAdminEmail || !SuperAdminPassword) return false;
    const normalizedEmail = String(email ?? '').trim().toLowerCase();
    return (
        normalizedEmail === SuperAdminEmail.toLowerCase() &&
        String(password ?? '') === SuperAdminPassword
    );
}

async function sendVerificationOtp(email, user) {
    const otp = Math.floor(100000 + Math.random() * 900000).toString();

    user.verificationOtp = otp;
    user.verificationOtpExpiry = Date.now() + 600000; // 10 minutes expiry
    await user.save();

    try {
        await sendOTP(email, otp, 'verification');
    } catch (error) {
        console.error("Failed to send verification email:", error);
        throw new Error('Failed to send verification email');
    }
}

async function sendResetOtp(email, user) {
    const otp = Math.floor(100000 + Math.random() * 900000).toString();

    user.resetOtp = otp;
    user.resetOtpExpiry = Date.now() + 600000; // 10 minutes expiry
    await user.save();

    try {
        await sendOTP(email, otp, 'reset');
    } catch (error) {
        console.error("Failed to send reset email:", error);
        throw new Error('Failed to send reset email');
    }
}

// ─── Validation Schemas ───────────────────────────────────────────────────────

const signupSchema = Joi.object({
    firstName: Joi.string().required(),
    lastName: Joi.string().required(),
    email: Joi.string().email().required(),
    password: Joi.string().min(6).required(),
});

const loginSchema = Joi.object({
    email: Joi.string().email().required(),
    password: Joi.string().required(),
});

const googleLoginSchema = Joi.object({
    idToken: Joi.string().trim().required(),
});


// ─── Signup ───────────────────────────────────────────────────────────────────

router.post('/signup', async (req, res) => {
    try {
        await signupSchema.validateAsync(req.body);

        const { firstName, lastName, email, password } = req.body;

        const existingUser = await User.findOne({ email });
        if (existingUser) {
            return res.status(400).json({ success: false, message: 'User already exists' });
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        const newUser = new User({ firstName, lastName, email, password: hashedPassword });
        await newUser.save();

        // send verification otp
        await sendVerificationOtp(email, newUser);

        return res.status(201).json({
            success: true,
            message: 'User registered successfully. Please verify the OTP sent to your email to activate your account.',
            email: newUser.email
        });


    } catch (err) {
        return res.status(400).json({ success: false, message: err.message });
    }
});

// ─── Login ────────────────────────────────────────────────────────────────────

router.post('/login', async (req, res) => {
    try {
        await loginSchema.validateAsync(req.body);
        const { email, password } = req.body;

        const user = await User.findOne({ email });

        if (isSuperAdminLogin(email, password)) {
            return res.status(200).json({
                success: true,
                message: 'Login successful',
                role: 'super-admin',
            });
        }

        if (user) {
            if (!user.password) {
                return res.status(400).json({
                    success: false,
                    message: 'This account uses Google Sign-In. Please continue with Google or reset your password.'
                });
            }

            const isPasswordValid = await bcrypt.compare(password, user.password);
            if (!isPasswordValid) {
                return res.status(401).json({ success: false, message: 'Invalid password' });
            }

            if (!user.isVerified) {
                return res.status(403).json({ success: false, message: 'Please verify your email before logging in.' });
            }

            const token = jwt.sign(
                { _id: user._id, email: user.email, sub: user.email, role: 'user' },
                JWT_SECRET,
                { expiresIn: '7d' }
            );

            return res.status(200).json({
                success: true,
                message: 'Login successful',
                role: 'user',
                user: {
                    _id: user._id,
                    firstName: user.firstName,
                    lastName: user.lastName,
                    email: user.email,
                    profileImage: user.profileImage,
                    role: 'user',
                },
                token
            });
        }

        const admin = await Admin.findOne({ email });
        if (!admin) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }

        const isAdminPasswordValid = await bcrypt.compare(password, admin.password);
        if (!isAdminPasswordValid) {
            return res.status(401).json({ success: false, message: 'Invalid password' });
        }

        const token = jwt.sign(
            { _id: admin._id, email: admin.email, sub: admin.email, role: 'admin' },
            JWT_SECRET,
            { expiresIn: '7d' }
        );

        return res.status(200).json({
            success: true,
            message: 'Login successful',
            role: 'admin',
            user: {
                _id: admin._id,
                firstName: admin.firstName,
                lastName: admin.lastName,
                email: admin.email,
                role: 'admin',
            },
            token
        });



    } catch (err) {
        return res.status(400).json({ success: false, message: err.message });
    }
});

// ─── Google Login ─────────────────────────────────────────────────────────────

router.post('/google-login', async (req, res) => {
    try {
        const { idToken } = await googleLoginSchema.validateAsync(req.body);

        if (!googleClient || !GoogleClientId) {
            return res.status(500).json({
                success: false,
                message: 'Google Sign-In is not configured on the server'
            });
        }

        let payload;
        try {
            const ticket = await googleClient.verifyIdToken({
                idToken,
                audience: GoogleClientId
            });
            payload = ticket.getPayload();
        } catch (verifyError) {
            console.error('Google token verification failed:', verifyError.message);
            return res.status(401).json({
                success: false,
                message: 'Invalid or expired Google token'
            });
        }

        if (!payload?.email || payload.email_verified === false) {
            return res.status(401).json({
                success: false,
                message: 'Google account email is not verified'
            });
        }

        const email = payload.email.trim().toLowerCase();
        let user = await User.findOne({ $or: [{ googleId: payload.sub }, { email }] });

        if (!user) {
            const nameParts = (payload.name || '').trim().split(/\s+/).filter(Boolean);
            const firstName = payload.given_name?.trim() || nameParts[0] || 'User';
            const lastName = payload.family_name?.trim() || nameParts.slice(1).join(' ') || '';

            user = new User({
                firstName,
                lastName,
                email,
                profileImage: payload.picture || undefined,
                googleId: payload.sub,
                authProvider: 'google',
                isVerified: true
            });
            await user.save();
        } else {
            if (!user.googleId) {
                user.googleId = payload.sub;
            }
            if (!user.isVerified) {
                user.isVerified = true;
            }
            if (!user.profileImage && payload.picture) {
                user.profileImage = payload.picture;
            }
            if (user.isModified()) {
                await user.save();
            }
        }

        const token = jwt.sign(
            { _id: user._id, email: user.email, sub: user.email, role: 'user' },
            JWT_SECRET,
            { expiresIn: '7d' }
        );

        return res.status(200).json({
            success: true,
            message: 'Login successful',
            role: 'user',
            user: {
                _id: user._id,
                firstName: user.firstName,
                lastName: user.lastName,
                email: user.email,
                profileImage: user.profileImage,
                role: 'user'
            },
            token
        });
    } catch (err) {
        if (err?.isJoi) {
            return res.status(400).json({ success: false, message: err.message });
        }
        console.error('Google login error:', err);
        return res.status(500).json({
            success: false,
            message: 'Google login failed',
            error: err.message
        });
    }
});

// ─── Forgot Password ─────────────────────────────────────────────────────────

router.post('/forgot-password', async (req, res) => {
    const { email } = req.body;
    const user = await User.findOne({ email });

    if (!user) return res.status(404).json({ message: 'User not found' });

    try {
        await sendResetOtp(email, user);
        res.status(200).json({ success: true, message: 'Password reset OTP sent successfully to your email.' });
    } catch (error) {
        res.status(500).json({ message: 'Failed to send reset OTP email.' });
    }
});

// ─── Reset Password ──────────────────────────────────────────────────────────

router.post('/reset-password', async (req, res) => {
    const { email, otp, newPassword } = req.body;

    // 1. Pehle sirf email se user dhoondo (Bina OTP aur Expiry check kiye)
    const foundUser = await User.findOne({ email });

    // Agar user hi nahi mila
    if (!foundUser) {
        return res.status(404).json({ message: 'User not found!' });
    }

    // 2. Terminal maii values check karo (Debugging)
    console.log("------------------------------");
    console.log("DB mein OTP haii:", foundUser.resetOtp);
    console.log("Aapne bheja haii:", otp);
    console.log("DB Expiry Time:", foundUser.resetOtpExpiry);
    console.log("Abhi ka Time:", Date.now());
    console.log("------------------------------");

    // 3. Ab manual checks lagao taake exact error pata chale
    if (foundUser.resetOtp !== otp) {
        return res.status(400).json({ message: 'Incorrect OTP! Match nahi horaha.' });
    }

    if (foundUser.resetOtpExpiry < Date.now()) {
        return res.status(400).json({ message: 'OTP Expired! Aapne 10 minutes se zyada laga diye.' });
    }

    // 4. Agar sab sahi haii tu password update karo
    foundUser.password = await bcrypt.hash(newPassword, 10);
    foundUser.resetOtp = undefined;
    foundUser.resetOtpExpiry = undefined;
    await foundUser.save();

    res.status(200).json({ success: true, message: 'Password reset successfully' });
});

// ─── Verify OTP (Signup/Activation) ───────────────────────────────────────────

router.post('/verify-otp', async (req, res) => {
    try {
        const { email, otp } = req.body;
        if (!email || !otp) {
            return res.status(400).json({ success: false, message: 'Email and OTP are required' });
        }

        const user = await User.findOne({ email });
        if (!user) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }

        if (user.isVerified) {
            return res.status(400).json({ success: false, message: 'User is already verified' });
        }

        if (user.verificationOtp !== otp) {
            return res.status(400).json({ success: false, message: 'Incorrect OTP' });
        }

        if (user.verificationOtpExpiry < Date.now()) {
            return res.status(400).json({ success: false, message: 'OTP has expired' });
        }

        // Activate user
        user.isVerified = true;
        user.verificationOtp = undefined;
        user.verificationOtpExpiry = undefined;
        await user.save();

        const token = jwt.sign({ _id: user._id, email: user.email, sub: user.email }, JWT_SECRET, { expiresIn: '7d' });

        return res.status(200).json({
            success: true,
            message: 'Email verified successfully! Your account is now active.',
            user: {
                _id: user._id,
                firstName: user.firstName,
                lastName: user.lastName,
                email: user.email,
                profileImage: user.profileImage,
            },
            token
        });
    } catch (err) {
        return res.status(500).json({ success: false, message: err.message });
    }
});

// ─── Resend Verification OTP ─────────────────────────────────────────────────

router.post('/resend-otp', async (req, res) => {
    try {
        const { email } = req.body;
        if (!email) {
            return res.status(400).json({ success: false, message: 'Email is required' });
        }

        const user = await User.findOne({ email });
        if (!user) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }

        if (user.isVerified) {
            return res.status(400).json({ success: false, message: 'User is already verified' });
        }

        await sendVerificationOtp(email, user);

        return res.status(200).json({
            success: true,
            message: 'Verification OTP has been resent to your email.'
        });
    } catch (err) {
        return res.status(500).json({ success: false, message: err.message });
    }
});

// ─── FCM Token Management ───────────────────────────────────────────────────

/**
 * Route: POST /api/users/save-fcm-token
 * Purpose: Save or update user's device FCM token
 */
router.post('/save-fcm-token', VerifyToken, async (req, res) => {
    try {
        const { fcmToken } = req.body;

        if (!fcmToken || typeof fcmToken !== 'string' || !fcmToken.trim()) {
            return res.status(400).json({
                success: false,
                message: 'Valid fcmToken is required'
            });
        }

        const userId = req.user._id || req.user.id;
        const user = await User.findByIdAndUpdate(
            userId,
            { fcmToken: fcmToken.trim() },
            { new: true }
        );

        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        return res.status(200).json({
            success: true,
            message: 'FCM token saved successfully'
        });
    } catch (err) {
        console.error('Error saving FCM token:', err);
        return res.status(500).json({
            success: false,
            message: 'Failed to save FCM token',
            error: err.message
        });
    }
});

/**
 * Route: POST /api/users/remove-fcm-token
 * Purpose: Clear FCM token on user logout
 */
router.post('/remove-fcm-token', VerifyToken, async (req, res) => {
    try {
        const userId = req.user._id || req.user.id;
        await User.findByIdAndUpdate(userId, { fcmToken: null });

        return res.status(200).json({
            success: true,
            message: 'FCM token removed successfully'
        });
    } catch (err) {
        console.error('Error removing FCM token:', err);
        return res.status(500).json({
            success: false,
            message: 'Failed to remove FCM token',
            error: err.message
        });
    }
});

/**
 * Route: POST /api/users/test-notification
 * Purpose: Send a test notification to verify FCM setup
 * Can be tested with explicit fcmToken or via Auth header
 */
router.post('/test-notification', async (req, res) => {
    try {
        let targetToken = req.body.fcmToken;
        let authUserId = null;

        if (req.headers.authorization) {
            try {
                const token = req.headers.authorization.split(' ')[1];
                const decoded = jwt.verify(token, JWT_SECRET);
                authUserId = decoded._id || decoded.id || null;

                if (!targetToken && authUserId) {
                    const user = await User.findById(authUserId);
                    targetToken = user?.fcmToken;
                }
            } catch {
                // Ignore auth error, will fall through to check targetToken
            }
        }

        if (!targetToken) {
            return res.status(400).json({
                success: false,
                message: 'fcmToken is required in body or user must have saved token'
            });
        }

        const title = req.body.title || 'Gradient App Test';
        const body = req.body.body || 'FCM Push Notification is working perfectly! 🚀';
        const data = req.body.data && typeof req.body.data === 'object'
            ? req.body.data
            : { type: 'test', timestamp: new Date().toISOString() };
        const notificationType = typeof data.type === 'string' && data.type.trim()
            ? data.type.trim()
            : 'test';

        const result = await sendPushNotification({
            token: targetToken,
            title,
            body,
            data
        });

        if (result.success) {
            let savedNotification = null;
            const userIdToSave = authUserId || (await User.findOne({ fcmToken: targetToken }).select('_id'))?._id;

            if (userIdToSave) {
                savedNotification = await Notification.create({
                    userId: userIdToSave,
                    title: String(title).trim(),
                    body: String(body).trim(),
                    type: notificationType,
                    data,
                    isRead: false
                });
            }

            return res.status(200).json({
                success: true,
                message: 'Notification sent successfully!',
                result,
                savedNotification
            });
        } else {
            return res.status(500).json({
                success: false,
                message: 'Failed to send notification via Firebase',
                error: result.error,
                details: result
            });
        }
    } catch (err) {
        console.error('Test notification route error:', err);
        return res.status(500).json({
            success: false,
            message: err.message
        });
    }
});

// ─── Delete Account ───────────────────────────────────────────────────────────

/**
 * Route: DELETE /api/users/delete-account
 * Purpose: Permanently delete the authenticated user's account (local or Google)
 *          along with their notifications and query history.
 */
router.delete('/delete-account', VerifyToken, async (req, res) => {
    try {
        const userId = req.user._id || req.user.id;
        if (!userId) {
            return res.status(401).json({
                success: false,
                message: 'Invalid user token'
            });
        }

        if (req.user.role === 'admin') {
            return res.status(403).json({
                success: false,
                message: 'Admin accounts cannot be deleted through user account deletion'
            });
        }

        const user = await User.findById(userId).select('_id email');
        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        // Remove dependent user records before deleting the user account
        const [notificationCleanup, historyCleanup] = await Promise.all([
            Notification.deleteMany({ userId: user._id }),
            History.deleteMany({ username: user.email })
        ]);

        await User.findByIdAndDelete(user._id);

        return res.status(200).json({
            success: true,
            message: 'Account and associated data deleted successfully',
            deletedData: {
                notificationsDeleted: notificationCleanup.deletedCount ?? 0,
                historyDeleted: historyCleanup.deletedCount ?? 0
            }
        });
    } catch (err) {
        console.error('Delete account route error:', err);
        return res.status(500).json({
            success: false,
            message: 'Failed to delete account',
            error: err.message
        });
    }
});

export default router;