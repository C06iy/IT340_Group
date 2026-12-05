const express = require("express");
const router = express.Router();

const authenticateToken = require("../middleware/authMiddleware");

const {
    createPortfolio,
    findPortfolioByUserId
} = require("../models/portfolio");

// ==========================================
// CREATE A NEW PORTFOLIO
// POST /api/portfolios
// ==========================================

router.post("/", authenticateToken, async (req, res) => {
    const { title, bio, linkedinUrl } = req.body;
    const userId = req.auth.userId;

    // Validate portfolio title
    if (typeof title !== "string" || title.trim() === "") {
        return res.status(400).json({
            message: "A valid portfolio title is required."
        });
    }

    try {
        // Check whether the user already has a portfolio
        const existingPortfolio = await findPortfolioByUserId(userId);

        if (existingPortfolio) {
            return res.status(409).json({
                message: "You can only create one portfolio."
            });
        }

        // Create the portfolio
        const portfolio = await createPortfolio(
            userId,
            title.trim(),
            bio,
            linkedinUrl
        );

        return res.status(201).json({
            message: "Portfolio created successfully.",
            portfolio
        });

    } catch (error) {
        console.error("Portfolio creation error:", error);

        return res.status(500).json({
            message: "An error occurred while creating the portfolio."
        });
    }
});


// ==========================================
// RETRIEVE THE LOGGED-IN USER'S PORTFOLIO
// GET /api/portfolios/me
// ==========================================

router.get("/me", authenticateToken, async (req, res) => {
    const userId = req.auth.userId;

    try {
        // Find the user's portfolio
        const portfolio = await findPortfolioByUserId(userId);

        if (!portfolio) {
            return res.status(404).json({
                message: "Portfolio not found."
            });
        }

        return res.status(200).json({
            message: "Portfolio retrieved successfully.",
            portfolio
        });

    } catch (error) {
        console.error("Portfolio retrieval error:", error);

        return res.status(500).json({
            message: "An error occurred while retrieving the portfolio."
        });
    }
});

module.exports = router;
