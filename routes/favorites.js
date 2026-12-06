const express = require("express");
const router = express.Router();

const authenticateToken = require("../middleware/authMiddleware");

const {
    addFavorite,
    removeFavorite,
    findFavorites
} = require("../models/favorite");

// Add a portfolio to favorites
router.post("/:portfolioId", authenticateToken, async (req, res) => {
    const portfolioId = Number(req.params.portfolioId);
    const userId = req.auth.userId;

    if (!Number.isInteger(portfolioId) || portfolioId <= 0) {
        return res.status(400).json({
            message: "Invalid portfolio ID."
        });
    }

    try {
        const favorite = await addFavorite(userId, portfolioId);

        return res.status(201).json({
            message: "Portfolio added to favorites.",
            favorite
        });

    } catch (error) {
        console.error("Add favorite error:", error);

        if (error.code === "23505") {
            return res.status(409).json({
                message: "Portfolio is already in your favorites."
            });
        }

        return res.status(500).json({
            message: "An error occurred while adding the favorite."
        });
    }
});

// Remove a portfolio from favorites
router.delete("/:portfolioId", authenticateToken, async (req, res) => {
    const portfolioId = Number(req.params.portfolioId);
    const userId = req.auth.userId;

    if (!Number.isInteger(portfolioId) || portfolioId <= 0) {
        return res.status(400).json({
            message: "Invalid portfolio ID."
        });
    }

    try {
        const favorite = await removeFavorite(userId, portfolioId);

        if (!favorite) {
            return res.status(404).json({
                message: "Favorite not found."
            });
        }

        return res.status(200).json({
            message: "Portfolio removed from favorites."
        });

    } catch (error) {
        console.error("Remove favorite error:", error);

        return res.status(500).json({
            message: "An error occurred while removing the favorite."
        });
    }
});

// Retrieve the logged-in user's favorites
router.get("/", authenticateToken, async (req, res) => {
    try {
        const favorites = await findFavorites(req.auth.userId);

        return res.status(200).json({
            message: "Favorites retrieved successfully.",
            favorites
        });

    } catch (error) {
        console.error("Favorites retrieval error:", error);

        return res.status(500).json({
            message: "An error occurred while retrieving favorites."
        });
    }
});

module.exports = router;
