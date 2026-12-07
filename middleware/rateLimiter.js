const rateLimit = require("express-rate-limit");

// Registration: 5 requests per 15 minutes
const registerLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
        message: "Too many registration attempts. Please try again later."
    }
});

// Login: 10 requests per 15 minutes
const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
        message: "Too many login attempts. Please try again later."
    }
});

// Resend verification: 3 requests per 15 minutes
const resendVerificationLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 3,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
        message: "Too many verification requests. Please try again later."
    }
});


// Limit verification code requests
const verifyCodeLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,

    standardHeaders: "draft-8",
    legacyHeaders: false,

    message: {
        message: "Too many verification requests. Please try again later."
    }
});


const uploadLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
        message: "Too many uploads. Please try again later."
    }
});


module.exports = {
    registerLimiter,
    loginLimiter,
    resendVerificationLimiter,
    verifyCodeLimiter,
    uploadLimiter
};
