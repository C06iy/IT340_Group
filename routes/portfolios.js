const express = require("express");
const router = express.Router();

const authenticateToken = require("../middleware/authMiddleware");

const {
    createPortfolio,
    findPortfolioByUserId,
    updatePortfolio,
    deletePortfolio
} = require("../models/portfolio");

// Create a new portfolio
router.post("/", authenticateToken, async (req, res) => {
    const { title, bio, linkedinUrl } = req.body;
    const userId = req.auth.userId;

    if (typeof title !== "string" || title.trim() === "") {
        return res.status(400).json({
            message: "A valid portfolio title is required."
        });
    }

    try {
        const existingPortfolio = await findPortfolioByUserId(userId);

        if (existingPortfolio) {
            return res.status(409).json({
                message: "You can only create one portfolio."
            });
        }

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

// Retrieve the logged-in user's portfolio
router.get("/me", authenticateToken, async (req, res) => {
    const userId = req.auth.userId;

    try {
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

// Update the logged-in user's portfolio
router.put("/me", authenticateToken, async (req, res) => {
    const { title, bio, linkedinUrl } = req.body;
    const userId = req.auth.userId;

    if (typeof title !== "string" || title.trim() === "") {
        return res.status(400).json({
            message: "A valid portfolio title is required."
        });
    }

    try {
        const portfolio = await updatePortfolio(
            userId,
            title.trim(),
            bio,
            linkedinUrl
        );

        if (!portfolio) {
            return res.status(404).json({
                message: "Portfolio not found."
            });
        }

        return res.status(200).json({
            message: "Portfolio updated successfully.",
            portfolio
        });

    } catch (error) {
        console.error("Portfolio update error:", error);

        return res.status(500).json({
            message: "An error occurred while updating the portfolio."
        });
    }
});


// Delete the logged-in user's portfolio
router.delete("/me", authenticateToken, async (req, res) => {
    const userId = req.auth.userId;

    try {
        const portfolio = await deletePortfolio(userId);

        if (!portfolio) {
            return res.status(404).json({
                message: "Portfolio not found."
            });
        }

        return res.status(200).json({
            message: "Portfolio deleted successfully.",
            portfolio
        });

    } catch (error) {
        console.error("Portfolio deletion error:", error);

        return res.status(500).json({
            message: "An error occurred while deleting the portfolio."
        });
    }
});


module.exports = router;
