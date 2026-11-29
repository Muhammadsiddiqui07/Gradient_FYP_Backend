import mongoose from "mongoose";

const { Schema } = mongoose;

const userSchema = new Schema({
    firstName: {
        type: String,
        required: true
    },
    lastName: {
        type: String,
        required: false,
        default: ''
    },
    email: {
        type: String,
        required: true,
        unique: true
    },
    password: {
        type: String,
        required: false,
        default: undefined
    },
    googleId: {
        type: String,
        default: undefined,
        sparse: true
    },
    authProvider: {
        type: String,
        enum: ['local', 'google'],
        default: 'local'
    },
    profileImage: {
        type: String,
    },
    verificationOtp: {
        type: String,
        default: undefined
    },
    verificationOtpExpiry: {
        type: Number,
        default: undefined
    },
    resetOtp: {
        type: String,
        default: undefined
    },
    resetOtpExpiry: {
        type: Number,
        default: undefined
    },
    isVerified: {
        type: Boolean,
        default: false
    },
    fcmToken: {
        type: String,
        default: null
    }

},
    {
        timestamps: true
    })

const User = mongoose.model('Users', userSchema);

export default User;
