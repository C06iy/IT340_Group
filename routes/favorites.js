
const express = require("express");
const authenticateToken = require("../middleware/authMiddleware");
const logger = require("../config/logger");

const {
    addFavorite,
    removeFavorite,
    findFavorites
} = require("../models/favorite");

const router = express.Router();


// Add a portfolio to favorites
router.post("/:portfolioId", authenticateToken, async (req, res) => {
    try {
        const userId = req.auth.userId;
        const portfolioId = Number(req.params.portfolioId);

        if (!Number.isSafeInteger(portfolioId) || portfolioId <= 0) {
            logger.warn("Favorite request rejected", {
                userId,
                reason: "Invalid portfolio ID"
            });

            return res.status(400).json({
                message: "Invalid portfolio ID."
            });
        }

        const favorite = await addFavorite(
            userId,
            portfolioId
        );

        logger.info("Portfolio added to favorites", {
            userId,
            portfolioId
        });

        return res.status(201).json({
            message: "Portfolio added to favorites.",
            favorite
        });

    } catch (error) {
        if (error.code === "23505") {
            logger.warn("Duplicate favorite attempt", {
                userId: req.auth.userId
            });

            return res.status(409).json({
                message: "Portfolio is already in your favorites."
            });
        }

        logger.error("Favorite addition failed", {
            userId: req.auth.userId,
            errorCode: error.code || "UNKNOWN"
        });

        return res.status(500).json({
            message: "Unable to add portfolio to favorites."
        });
    }
});


// Remove a portfolio from favorites
router.delete("/:portfolioId", authenticateToken, async (req, res) => {
    try {
        const userId = req.auth.userId;
        const portfolioId = Number(req.params.portfolioId);

        if (!Number.isSafeInteger(portfolioId) || portfolioId <= 0) {
            logger.warn("Favorite removal rejected", {
                userId,
                reason: "Invalid portfolio ID"
            });

            return res.status(400).json({
                message: "Invalid portfolio ID."
            });
        }

        const favorite = await removeFavorite(
            userId,
            portfolioId
        );

        if (!favorite) {
            logger.warn("Favorite removal rejected", {
                userId,
                portfolioId,
                reason: "Favorite not found"
            });

            return res.status(404).json({
                message: "Favorite not found."
            });
        }

        logger.info("Portfolio removed from favorites", {
            userId,
            portfolioId
        });

        return res.status(200).json({
            message: "Portfolio removed from favorites."
        });

    } catch (error) {
        logger.error("Favorite removal failed", {
            userId: req.auth.userId,
            errorCode: error.code || "UNKNOWN"
        });

        return res.status(500).json({
            message: "Unable to remove portfolio from favorites."
        });
    }
});


// Retrieve the authenticated user's favorites
router.get("/", authenticateToken, async (req, res) => {
    try {
        const userId = req.auth.userId;

        const favorites = await findFavorites(userId);

        return res.status(200).json({
            favorites
        });

    } catch (error) {
        logger.error("Favorites retrieval failed", {
            userId: req.auth.userId,
            errorCode: error.code || "UNKNOWN"
        });

        return res.status(500).json({
            message: "Unable to retrieve favorites."
        });
    }
});

module.exports = router;
