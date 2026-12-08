
const express = require("express");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");

const logger = require("../config/logger");
const { sendVerificationEmail } = require("../config/email");
const { createWebsite } = require("../models/website");
const { initializePortfolio } = require("../models/portfolio");
const {
    registerLimiter,
    loginLimiter,
    resendVerificationLimiter,
    verifyCodeLimiter
} = require("../middleware/rateLimiter");

const {
    createUser,
    findUserByUsername,
    findUserByUsernameOrEmail
} = require("../models/user");

const {
    replaceChallenge,
    consumeChallenge
} = require("../models/verificationChallenge");

const {
    generateVerificationCode,
    hashVerificationCode,
    generateVerificationExpiry
} = require("../utils/verificationCode");

const router = express.Router();


// Generate, store and send a verification code
const issueVerificationChallenge = async (user, purpose) => {

    const challengeId = crypto.randomUUID();

    const code = generateVerificationCode();

    const codeHash = hashVerificationCode(
        code,
        challengeId
    );

    const expiresAt = generateVerificationExpiry();

    await replaceChallenge(
        challengeId,
        user.id,
        codeHash,
        purpose,
        expiresAt
    );

    logger.info("Verification code protection completed", {
        userId: user.id,
        algorithm: "HMAC-SHA256",
        purpose
    });

    let emailSent = false;

    try {
        await sendVerificationEmail(user.email, code);

        emailSent = true;

        logger.info("Verification email submitted", {
            userId: user.id,
            purpose
        });

    } catch (error) {
        logger.error("Verification email submission failed", {
            userId: user.id,
            errorCode: error.code || "UNKNOWN"
        });
    }

    return {
        challengeId,
        expiresAt,
        emailSent
    };
};


// Registration endpoint
router.post("/register", registerLimiter, async (req, res) => {
    try {
        const { username, email, password } = req.body || {};

        if (
            typeof username !== "string" ||
            typeof email !== "string" ||
            typeof password !== "string"
        ) {
            logger.warn("Registration rejected", {
                reason: "Invalid input types"
            });

            return res.status(400).json({
                message: "Invalid input types."
            });
        }

        if (!username.trim() || !email.trim() || !password) {
            logger.warn("Registration rejected", {
                reason: "Missing required fields"
            });

            return res.status(400).json({
                message: "All fields are required."
            });
        }

        const normalizedUsername = username.toLowerCase().trim();
        const normalizedEmail = email.toLowerCase().trim();

        const userRegex = /^[a-zA-Z0-9_]{4,15}$/;

        const emailRegex =
            /^[a-zA-Z0-9]+@[a-zA-Z]+\.(com|org|edu|net)$/;

        const passwordRegex =
            /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*])[A-Za-z\d!@#$%^&*]{8,64}$/;

        if (!userRegex.test(normalizedUsername)) {
            logger.warn("Registration rejected", {
                reason: "Invalid username format"
            });

            return res.status(400).json({
                message: "Please provide a valid username."
            });
        }

        if (!emailRegex.test(normalizedEmail)) {
            logger.warn("Registration rejected", {
                reason: "Invalid email format"
            });

            return res.status(400).json({
                message: "Please provide a valid email address."
            });
        }

        if (!passwordRegex.test(password)) {
            logger.warn("Registration rejected", {
                reason: "Password requirements not met"
            });

            return res.status(400).json({
                message: "Password must be 8-64 characters and include uppercase and lowercase letters, a number, and a special character."
            });
        }

        if (Buffer.byteLength(password, "utf8") > 72) {
            logger.warn("Registration rejected", {
                reason: "Password exceeds byte limit"
            });

            return res.status(400).json({
                message: "Password is too long."
            });
        }

        const existingUser = await findUserByUsernameOrEmail(
            normalizedUsername,
            normalizedEmail
        );

        if (existingUser) {
            logger.warn("Duplicate registration attempt");

            return res.status(409).json({
                message: "Username or email already exists."
            });
        }

        // Hash the password
        const passwordHash = await bcrypt.hash(password, 12);

        logger.info("Password hashing completed", {
            algorithm: "bcrypt",
            rounds: 12
        });

        // Create the user
        const newUser = await createUser(
            normalizedUsername,
            normalizedEmail,
            passwordHash
        );

        logger.info("User registration successful", {
            userId: newUser.id
        });

        // Generate and send registration verification code
        const challenge = await issueVerificationChallenge(
            newUser,
            "email_verification"
        );

        return res.status(201).json({
            message: challenge.emailSent
                ? "Verification code sent to your Dossier registered email address to see your new website/portfolio."
                : "Account created, but verification email could not be sent. Please sign in to request another code.",

            verificationRequired: true,
            emailSent: challenge.emailSent,
            challengeId: challenge.challengeId,
            expiresAt: challenge.expiresAt,

            user: {
                id: newUser.id,
                username: newUser.username,
                email: newUser.email,
                is_verified: newUser.is_verified
            }
        });

    } catch (error) {

	console.error("Registration error details:", error);

        if (error.code === "23505") {
            logger.warn("Duplicate registration attempt");

            return res.status(409).json({
                message: "Username or email already exists."
            });
        }

        logger.error("Registration error", {
            errorCode: error.code || "UNKNOWN"
        });

        return res.status(500).json({
            message: "An error occurred during registration."
        });
    }
});


// Validate credentials and initiate login verification
const initiateLoginVerification = async (req, res) => {
    try {
        const { username, password } = req.body || {};

        if (
            typeof username !== "string" ||
            typeof password !== "string" ||
            !username.trim() ||
            !password
        ) {
            logger.warn("Login rejected", {
                reason: "Missing or invalid credentials"
            });

            return res.status(400).json({
                message: "Username and password are required."
            });
        }

        if (Buffer.byteLength(password, "utf8") > 72) {
            logger.warn("Login rejected", {
                reason: "Password exceeds byte limit"
            });

            return res.status(401).json({
                message: "Invalid username or password."
            });
        }

        const normalizedUsername = username.toLowerCase().trim();

        const user = await findUserByUsername(
            normalizedUsername
        );

        if (!user) {
            logger.warn("Login failed", {
                reason: "Invalid credentials"
            });

            return res.status(401).json({
                message: "Invalid username or password."
            });
        }

        const isMatch = await bcrypt.compare(
            password,
            user.password_hash
        );

        if (!isMatch) {
            logger.warn("Login failed", {
                userId: user.id,
                reason: "Invalid credentials"
            });

            return res.status(401).json({
                message: "Invalid username or password."
            });
        }

        logger.info("Login credentials validated", {
            userId: user.id
        });

        // Password authentication succeeded.
        // Require email verification before issuing a JWT.
        const challenge = await issueVerificationChallenge(
            user,
            "login_verification"
        );

        if (!challenge.emailSent) {
            return res.status(503).json({
                message: "Unable to send verification code. Please try again later."
            });
        }

        return res.status(200).json({
            message: "Verification code sent to your registered email address.",

            verificationRequired: true,
            challengeId: challenge.challengeId,
            expiresAt: challenge.expiresAt
        });

    } catch (error) {
        logger.error("Login verification error", {
            errorCode: error.code || "UNKNOWN"
        });

        return res.status(500).json({
            message: "An error occurred during login."
        });
    }
};


// Login endpoint
router.post(
    "/login",
    loginLimiter,
    initiateLoginVerification
);


// Verify a six-digit code
router.post("/verify-code", verifyCodeLimiter, async (req, res) => {
    try {
        const {
            challengeId,
            code,
            purpose
        } = req.body || {};

        const uuidRegex =
            /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;

        if (
            typeof challengeId !== "string" ||
            !uuidRegex.test(challengeId) ||
            typeof code !== "string" ||
            !/^\d{6}$/.test(code) ||
            !["email_verification", "login_verification"].includes(purpose)
        ) {
            logger.warn("Verification rejected", {
                reason: "Invalid verification input"
            });

            return res.status(400).json({
                message: "Invalid verification input."
            });
        }

        const result = await consumeChallenge(
            challengeId,
            code,
            purpose
        );

        if (!result.success) {
            logger.warn("Verification failed", {
                reason: "Invalid, expired, used or exhausted challenge"
            });

            return res.status(400).json({
                message: "Invalid or expired verification code. Please request another code if necessary."
            });
        }

        logger.info("Email code verification successful", {
            userId: result.userId,
            purpose
        });

        // Registration verification alone does not grant login access
        if (purpose === "email_verification") {
            return res.status(200).json({
                message: "Email verified successfully. Please sign in.",
                verified: true
            });
        }

	// Initialize a portfolio if the user does not already have one
	const portfolio = await initializePortfolio(result.userId);
	if (portfolio) {
   	    logger.info("Portfolio initialization successful", {
       	        userId: result.userId,
        	portfolioId: portfolio.id
    	    });
	}


	// Initialize a website if the user does not already have one
	const website = await createWebsite(result.userId);

	if (website) {
            logger.info("Website initialized successfully", {
        	userId: result.userId,
        	websiteId: website.id
    	    });
	}


        // Issue an authentication JWT only after login verification
        const token = jwt.sign(
            { userId: result.userId },
            process.env.JWT_SECRET,
            {
                algorithm: "HS256",
                expiresIn: process.env.JWT_EXPIRES_IN || "15m"
            }
        );

        logger.info("Login successful", {
            userId: result.userId
        });

        return res.status(200).json({
            message: "Login successful.",
            verified: true,
            token,
            user: {
                id: result.userId
            }
        });

    } catch (error) {
        logger.error("Code verification error", {
            errorCode: error.code || "UNKNOWN"
        });

        return res.status(500).json({
            message: "An error occurred during verification."
        });
    }
});


// Resend verification code after validating credentials
router.post(
    "/resend-verification",
    resendVerificationLimiter,
    loginLimiter,
    initiateLoginVerification
);


module.exports = router;
