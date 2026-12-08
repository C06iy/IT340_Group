const express = require("express");
const rateLimit = require("express-rate-limit");
const authenticateToken = require("../middleware/authMiddleware");
const logger = require("../config/logger");

const router = express.Router();

// Limit external searches to 20 requests per 15 minutes
const searchLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    message: {
        message: "Too many search requests. Please try again later."
    }
});

// Identify LinkedIn profile URLs
const isLinkedInProfile = (value) => {
    try {
        const url = new URL(value);

        return (
            url.protocol === "https:" &&
            ["linkedin.com", "www.linkedin.com"].includes(url.hostname) &&
            /^\/in\/[a-zA-Z0-9_-]+\/?$/.test(url.pathname)
        );

    } catch {
        return false;
    }
};

// Search external websites and LinkedIn profiles
router.get("/search", authenticateToken, searchLimiter, async (req, res) => {
    try {
        const userId = req.auth.userId;
        const { q } = req.query;

        // Validate search query
        if (
            typeof q !== "string" ||
            !q.trim() ||
            q.length > 200
        ) {
            logger.warn("External search rejected", {
                userId,
                reason: "Invalid search query"
            });

            return res.status(400).json({
                message: "A valid search query is required."
            });
        }

        // Send request to Serper.dev
        const response = await fetch(
            "https://google.serper.dev/search",
            {
                method: "POST",
                headers: {
                    "X-API-KEY": process.env.SERPER_API_KEY,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    q: q.trim(),
                    num: 10
                }),
                signal: AbortSignal.timeout(10000)
            }
        );

        // Check external API response
        if (!response.ok) {
            throw new Error("External search API request failed.");
        }

        // Convert response into JSON
        const data = await response.json();

        const results = Array.isArray(data.organic)
            ? data.organic
            : [];

        // Separate LinkedIn profiles
        const linkedinProfiles = results.filter(result =>
            isLinkedInProfile(result?.link)
        );

        // Separate other external search results
        const externalResults = results.filter(result =>
            typeof result?.link === "string" &&
            !isLinkedInProfile(result.link)
        );

        logger.info("External search completed successfully", {
            userId,
            resultCount: results.length
        });

        return res.status(200).json({
            query: q.trim(),
            externalResults,
            linkedinProfiles
        });

    } catch (error) {
        logger.error("External search failed", {
            userId: req.auth.userId,
            errorCode: error.code || "UNKNOWN"
        });

        return res.status(500).json({
            message: "Unable to complete external search."
        });
    }
});

module.exports = router;
