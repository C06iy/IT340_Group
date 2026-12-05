const express = require("express");
const rateLimit = require("express-rate-limit");
const authenticateToken = require("../middleware/authMiddleware");

const router = express.Router();

// Limit search requests to 20 per 15 minutes
const searchLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    message: {
        message: "Too many search requests. Please try again later."
    }
});

// Search portfolios and LinkedIn profiles
router.get("/search", authenticateToken, searchLimiter, async (req, res) => {
    try {
        // Retrieve search query
        const { q } = req.query;

        // Validate search query
        if (!q || q.trim() === "") {
            return res.status(400).json({
                message: "Search query is required."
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
                    q: q,
                    num: 10
                })
            }
        );

        // Check external API response
        if (!response.ok) {
            throw new Error("External search API request failed.");
        }

        // Convert response into JSON
        const data = await response.json();

        const results = data.organic || [];

        // Separate LinkedIn profiles
        const linkedinProfiles = results.filter(result =>
            result.link.includes("linkedin.com/in/")
        );

        // Separate other search results
        const portfolios = results.filter(result =>
            !result.link.includes("linkedin.com/in/")
        );

        // Return organized results
        res.json({
            query: q,
            portfolios: portfolios,
            linkedinProfiles: linkedinProfiles
        });

    } catch (error) {
        console.error("Portfolio search error:", error.message);

        res.status(500).json({
            message: "Unable to complete portfolio search."
        });
    }
});

module.exports = router;
