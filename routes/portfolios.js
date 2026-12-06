const express = require("express");
const router = express.Router();

const authenticateToken = require("../middleware/authMiddleware");

const {
    createPortfolio,
    findPortfolioByUserId,
    updatePortfolio,
    deletePortfolio,
    findAllPortfolios,
    findPortfolioById,
    searchPortfolios
} = require("../models/portfolio");

// Validate LinkedIn profile URLs
const isValidLinkedInUrl = (url) => {
    if (url === undefined || url === null || url === "") {
        return true;
    }

    if (typeof url !== "string") {
        return false;
    }

    try {
        const parsedUrl = new URL(url);

        return (
            parsedUrl.protocol === "https:" &&
            (parsedUrl.hostname === "linkedin.com" ||
             parsedUrl.hostname === "www.linkedin.com") &&
            /^\/in\/[^/]+\/?$/.test(parsedUrl.pathname)
        );

    } catch {
        return false;
    }
};

// Create a new portfolio
router.post("/", authenticateToken, async (req, res) => {
    const { title, bio, linkedinUrl } = req.body;
    const userId = req.auth.userId;

    if (typeof title !== "string" || title.trim() === "") {
        return res.status(400).json({
            message: "A valid portfolio title is required."
        });
    }

    if (!isValidLinkedInUrl(linkedinUrl)) {
        return res.status(400).json({
            message: "Please provide a valid LinkedIn profile URL."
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

// Retrieve all public portfolios
router.get("/", async (req, res) => {
    try {
        const portfolios = await findAllPortfolios();

        return res.status(200).json({
            message: "Portfolios retrieved successfully.",
            portfolios
        });

    } catch (error) {
        console.error("Portfolio retrieval error:", error);

        return res.status(500).json({
            message: "An error occurred while retrieving portfolios."
        });
    }
});

// Search public portfolios
router.get("/search", async (req, res) => {
    const { q } = req.query;

    if (typeof q !== "string" || q.trim() === "") {
        return res.status(400).json({
            message: "A search term is required."
        });
    }

    try {
        const portfolios = await searchPortfolios(q.trim());

        return res.status(200).json({
            message: "Search completed successfully.",
            portfolios
        });

    } catch (error) {
        console.error("Portfolio search error:", error);

        return res.status(500).json({
            message: "An error occurred while searching portfolios."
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

// Retrieve a specific public portfolio
router.get("/:id", async (req, res) => {
    const portfolioId = Number(req.params.id);

    if (!Number.isInteger(portfolioId) || portfolioId <= 0) {
        return res.status(400).json({
            message: "Invalid portfolio ID."
        });
    }

    try {
        const portfolio = await findPortfolioById(portfolioId);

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

    if (!isValidLinkedInUrl(linkedinUrl)) {
        return res.status(400).json({
            message: "Please provide a valid LinkedIn profile URL."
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
