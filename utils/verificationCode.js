
const crypto = require("crypto");

// Verification code expires after 10 minutes
const VERIFICATION_CODE_EXPIRY = 10 * 60 * 1000;

// Maximum failed verification attempts
const MAX_VERIFICATION_ATTEMPTS = 5;


// Generate a secure six-digit verification code
const generateVerificationCode = () => {
    return crypto.randomInt(0, 1000000)
        .toString()
        .padStart(6, "0");
};


// Protect the verification code using HMAC-SHA256
const hashVerificationCode = (code, challengeId) => {
    const secret = process.env.EMAIL_VERIFICATION_SECRET;

    if (!secret) {
        throw new Error("EMAIL_VERIFICATION_SECRET is not configured.");
    }

    return crypto
        .createHmac("sha256", secret)
        .update(`${challengeId}:${code}`)
        .digest("hex");
};


// Generate the expiration timestamp
const generateVerificationExpiry = () => {
    return new Date(Date.now() + VERIFICATION_CODE_EXPIRY);
};


// Securely compare verification code hashes
const verifyCode = (code, challengeId, storedHash) => {
    if (typeof code !== "string" || !/^\d{6}$/.test(code)) {
        return false;
    }

    if (
        typeof storedHash !== "string" ||
        !/^[a-f0-9]{64}$/.test(storedHash)
    ) {
        return false;
    }

    const submittedHash = hashVerificationCode(code, challengeId);

    return crypto.timingSafeEqual(
        Buffer.from(submittedHash, "hex"),
        Buffer.from(storedHash, "hex")
    );
};


module.exports = {
    generateVerificationCode,
    hashVerificationCode,
    generateVerificationExpiry,
    verifyCode,
    MAX_VERIFICATION_ATTEMPTS
};
