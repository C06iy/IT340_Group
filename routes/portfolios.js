
const express = require("express");
const authenticateToken = require("../middleware/authMiddleware");
const logger = require("../config/logger");
const rateLimit = require("express-rate-limit");

const {
    createPortfolio,
    findPortfolioByUserId,
    findPortfolioById,
    findAllPortfolios,
    searchPortfolios,
    updatePortfolio,
    deletePortfolio
} = require("../models/portfolio");

const router = express.Router();

// Limit internal portfolio search requests
const searchLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 60,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        message: "Too many portfolio search requests. Please try again later."
    }
});


// Validate LinkedIn URLs
const isValidLinkedInUrl = (value) => {
    if (value === undefined || value === null || value === "") {
        return true;
    }

    if (typeof value !== "string") {
        return false;
    }

    try {
        const url = new URL(value);

        return (
            url.protocol === "https:" &&
            ["linkedin.com", "www.linkedin.com"].includes(url.hostname) &&
            /^\/in\/[a-zA-Z0-9_-]+\/?$/.test(url.pathname) &&
            !url.username &&
            !url.password
        );

    } catch {
        return false;
    }
};


// Create a portfolio
router.post("/", authenticateToken, async (req, res) => {
    try {
        const userId = req.auth.userId;
        const { title, bio, linkedinUrl } = req.body || {};

        if (
            typeof title !== "string" ||
            !title.trim() ||
            title.trim().length > 100
        ) {
            logger.warn("Portfolio creation rejected", {
                userId,
                reason: "Invalid title"
            });

            return res.status(400).json({
                message: "A valid portfolio title is required."
            });
        }

        if (
            bio !== undefined &&
            (typeof bio !== "string" || bio.length > 2000)
        ) {
            logger.warn("Portfolio creation rejected", {
                userId,
                reason: "Invalid biography"
            });

            return res.status(400).json({
                message: "Biography must not exceed 2000 characters."
            });
        }

        if (!isValidLinkedInUrl(linkedinUrl)) {
            logger.warn("Portfolio creation rejected", {
                userId,
                reason: "Invalid LinkedIn URL"
            });

            return res.status(400).json({
                message: "Please provide a valid LinkedIn URL."
            });
        }

        const existingPortfolio = await findPortfolioByUserId(userId);

        if (existingPortfolio) {
            logger.warn("Duplicate portfolio creation attempt", {
                userId
            });

            return res.status(409).json({
                message: "You already have a portfolio."
            });
        }

        const portfolio = await createPortfolio(
            userId,
            title.trim(),
            bio || "",
            linkedinUrl || ""
        );

        logger.info("Portfolio created successfully", {
            userId,
            portfolioId: portfolio.id
        });

        return res.status(201).json({
            message: "Portfolio created successfully.",
            portfolio
        });

    } catch (error) {
        if (error.code === "23505") {
            logger.warn("Duplicate portfolio creation attempt", {
                userId: req.auth.userId
            });

            return res.status(409).json({
                message: "You already have a portfolio."
            });
        }

        logger.error("Portfolio creation failed", {
            userId: req.auth.userId,
            errorCode: error.code || "UNKNOWN"
        });

        return res.status(500).json({
            message: "An error occurred while creating the portfolio."
        });
    }
});


// Retrieve all portfolios
router.get("/", async (req, res) => {
    try {
        const portfolios = await findAllPortfolios();

        return res.status(200).json({
            portfolios
        });

    } catch (error) {
        logger.error("Portfolio retrieval failed", {
            errorCode: error.code || "UNKNOWN"
        });

        return res.status(500).json({
            message: "Unable to retrieve portfolios."
        });
    }
});


// Search portfolios
router.get("/search", searchLimiter, async (req, res) => {
    try {
        const { q } = req.query;

        if (
            typeof q !== "string" ||
            !q.trim() ||
            q.length > 200
        ) {
            return res.status(400).json({
                message: "A valid search query is required."
            });
        }

        const portfolios = await searchPortfolios(q.trim());

        return res.status(200).json({
            portfolios
        });

    } catch (error) {
        logger.error("Portfolio search failed", {
            errorCode: error.code || "UNKNOWN"
        });

        return res.status(500).json({
            message: "Unable to search portfolios."
        });
    }
});


// Retrieve the authenticated user's portfolio
router.get("/me", authenticateToken, async (req, res) => {
    try {
        const userId = req.auth.userId;

        const portfolio = await findPortfolioByUserId(userId);

        if (!portfolio) {
            return res.status(404).json({
                message: "Portfolio not found."
            });
        }

        return res.status(200).json({
            portfolio
        });

    } catch (error) {
        logger.error("Personal portfolio retrieval failed", {
            userId: req.auth.userId,
            errorCode: error.code || "UNKNOWN"
        });

        return res.status(500).json({
            message: "Unable to retrieve your portfolio."
        });
    }
});


// Retrieve a portfolio by ID
router.get("/:id", async (req, res) => {
    try {
        const portfolioId = Number(req.params.id);

        if (!Number.isSafeInteger(portfolioId) || portfolioId <= 0) {
            return res.status(400).json({
                message: "Invalid portfolio ID."
            });
        }

        const portfolio = await findPortfolioById(portfolioId);

        if (!portfolio) {
            return res.status(404).json({
                message: "Portfolio not found."
            });
        }

        return res.status(200).json({
            portfolio
        });

    } catch (error) {
        logger.error("Portfolio retrieval by ID failed", {
            errorCode: error.code || "UNKNOWN"
        });

        return res.status(500).json({
            message: "Unable to retrieve portfolio."
        });
    }
});


// Update the authenticated user's portfolio
router.put("/me", authenticateToken, async (req, res) => {
    try {
        const userId = req.auth.userId;
        const { title, bio, linkedinUrl } = req.body || {};

        if (
            typeof title !== "string" ||
            !title.trim() ||
            title.trim().length > 100
        ) {
            logger.warn("Portfolio update rejected", {
                userId,
                reason: "Invalid title"
            });

            return res.status(400).json({
                message: "A valid portfolio title is required."
            });
        }

        if (
            bio !== undefined &&
            (typeof bio !== "string" || bio.length > 2000)
        ) {
            logger.warn("Portfolio update rejected", {
                userId,
                reason: "Invalid biography"
            });

            return res.status(400).json({
                message: "Biography must not exceed 2000 characters."
            });
        }

        if (!isValidLinkedInUrl(linkedinUrl)) {
            logger.warn("Portfolio update rejected", {
                userId,
                reason: "Invalid LinkedIn URL"
            });

            return res.status(400).json({
                message: "Please provide a valid LinkedIn URL."
            });
        }

        const portfolio = await updatePortfolio(
            userId,
            title.trim(),
            bio || "",
            linkedinUrl || ""
        );

        if (!portfolio) {
            logger.warn("Portfolio update rejected", {
                userId,
                reason: "Portfolio not found"
            });

            return res.status(404).json({
                message: "Portfolio not found."
            });
        }

        logger.info("Portfolio updated successfully", {
            userId,
            portfolioId: portfolio.id
        });

        return res.status(200).json({
            message: "Portfolio updated successfully.",
            portfolio
        });

    } catch (error) {
        logger.error("Portfolio update failed", {
            userId: req.auth.userId,
            errorCode: error.code || "UNKNOWN"
        });

        return res.status(500).json({
            message: "Unable to update portfolio."
        });
    }
});


// Delete the authenticated user's portfolio
router.delete("/me", authenticateToken, async (req, res) => {
    try {
        const userId = req.auth.userId;

        const portfolio = await deletePortfolio(userId);

        if (!portfolio) {
            logger.warn("Portfolio deletion rejected", {
                userId,
                reason: "Portfolio not found"
            });

            return res.status(404).json({
                message: "Portfolio not found."
            });
        }

        logger.info("Portfolio deleted successfully", {
            userId,
            portfolioId: portfolio.id
        });

        return res.status(200).json({
            message: "Portfolio deleted successfully."
        });

    } catch (error) {
        logger.error("Portfolio deletion failed", {
            userId: req.auth.userId,
            errorCode: error.code || "UNKNOWN"
        });

        return res.status(500).json({
            message: "Unable to delete portfolio."
        });
    }
});

module.exports = router;
