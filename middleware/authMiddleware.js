
const jwt = require("jsonwebtoken");
const logger = require("../config/logger");

const authenticateToken = (req, res, next) => {
    const authHeader = req.headers["authorization"];

    const [scheme, token, extra] = authHeader
        ? authHeader.split(" ")
        : [];

    // Check authorization header
    if (scheme !== "Bearer" || !token || extra !== undefined) {
        logger.warn("Unauthorized access attempt", {
            method: req.method,
            reason: "Missing or malformed authentication token"
        });

        return res.status(401).json({
            message: "Authentication token required."
        });
    }

    try {
        // Verify JWT
        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET,
            {
                algorithms: ["HS256"]
            }
        );

        // Validate authenticated user ID
        if (!Number.isSafeInteger(decoded.userId) || decoded.userId <= 0) {
            logger.warn("Unauthorized access attempt", {
                reason: "Invalid user ID in token"
            });

            return res.status(401).json({
                message: "Invalid authentication token."
            });
        }

        req.auth = decoded;

        next();

    } catch (error) {
        logger.warn("Authentication failed", {
            method: req.method,
            reason: error.name === "TokenExpiredError"
                ? "Expired token"
                : "Invalid token"
        });

        return res.status(401).json({
            message: "Invalid or expired token."
        });
    }
};

module.exports = authenticateToken;

