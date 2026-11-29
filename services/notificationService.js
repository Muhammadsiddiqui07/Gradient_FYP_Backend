import { initializeApp, getApps, cert } from 'firebase-admin/app';
import { getMessaging } from 'firebase-admin/messaging';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let firebaseApp = null;
let messaging = null;

// Initialize Firebase Admin (Singleton pattern)
if (getApps().length === 0) {
    try {
        const serviceAccountPath = path.resolve(__dirname, '../fcm.json');

        if (!fs.existsSync(serviceAccountPath)) {
            console.error('❌ FCM Error: fcm.json file not found at:', serviceAccountPath);
        } else {
            const serviceAccount = JSON.parse(fs.readFileSync(serviceAccountPath, 'utf8'));

            firebaseApp = initializeApp({
                credential: cert(serviceAccount)
            });
            messaging = getMessaging(firebaseApp);

            console.log('✅ Firebase Admin initialized successfully.');
        }
    } catch (error) {
        console.error('❌ Failed to initialize Firebase Admin:', error.message);
    }
} else {
    firebaseApp = getApps()[0];
    messaging = getMessaging(firebaseApp);
}

/**
 * Send push notification to a single device
 * @param {Object} params
 * @param {string} params.token - Device FCM token
 * @param {string} params.title - Notification title
 * @param {string} params.body - Notification body text
 * @param {Object} [params.data] - Optional key-value data payload (values must be strings)
 */
export const sendPushNotification = async ({ token, title, body, data = {} }) => {
    if (!messaging) {
        return { success: false, message: 'Firebase Messaging is not initialized' };
    }

    if (!token) {
        return { success: false, message: 'FCM Token is required' };
    }

    // Convert all data payload values to string (FCM requirement)
    const stringData = {};
    for (const [key, value] of Object.entries(data)) {
        stringData[key] = typeof value === 'object' ? JSON.stringify(value) : String(value);
    }

    const message = {
        token,
        notification: {
            title,
            body
        },
        data: stringData,
        android: {
            priority: 'high',
            notification: {
                sound: 'default',
                channelId: 'default'
            }
        },
        apns: {
            payload: {
                aps: {
                    sound: 'default'
                }
            }
        }
    };

    try {
        const response = await messaging.send(message);
        return {
            success: true,
            messageId: response
        };
    } catch (error) {
        console.error('❌ FCM Single Send Error:', error.message);
        const isInvalidToken =
            error.code === 'messaging/registration-token-not-registered' ||
            error.code === 'messaging/invalid-registration-token';

        return {
            success: false,
            error: error.message,
            code: error.code || 'UNKNOWN_ERROR',
            isInvalidToken
        };
    }
};

/**
 * Send push notification to multiple devices (Multicast)
 * @param {Object} params
 * @param {string[]} params.tokens - Array of device FCM tokens
 * @param {string} params.title - Notification title
 * @param {string} params.body - Notification body text
 * @param {Object} [params.data] - Optional key-value data payload
 */
export const sendMulticastNotification = async ({ tokens, title, body, data = {} }) => {
    if (!messaging) {
        return { success: false, message: 'Firebase Messaging is not initialized' };
    }

    const validTokens = (tokens || []).filter(t => typeof t === 'string' && t.trim() !== '');

    if (!validTokens.length) {
        return { success: false, message: 'No valid tokens provided' };
    }

    const stringData = {};
    for (const [key, value] of Object.entries(data)) {
        stringData[key] = typeof value === 'object' ? JSON.stringify(value) : String(value);
    }

    const message = {
        tokens: validTokens,
        notification: {
            title,
            body
        },
        data: stringData,
        android: {
            priority: 'high',
            notification: {
                sound: 'default',
                channelId: 'default'
            }
        },
        apns: {
            payload: {
                aps: {
                    sound: 'default'
                }
            }
        }
    };

    try {
        const response = await messaging.sendEachForMulticast(message);
        return {
            success: true,
            successCount: response.successCount,
            failureCount: response.failureCount,
            responses: response.responses
        };
    } catch (error) {
        console.error('❌ FCM Multicast Send Error:', error.message);
        return {
            success: false,
            error: error.message
        };
    }
};

export { firebaseApp, messaging };
