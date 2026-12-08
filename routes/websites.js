
const express = require("express");
const router = express.Router();

const authenticateToken = require("../middleware/authMiddleware");
const logger = require("../config/logger");
const { generateSlug } = require("../utils/slug");
const { generateHTMLDocument } = require("../utils/websiteExport");
const { sanitizeWebsiteHTML } = require("../utils/sanitizeWebsite");

const {
    createWebsite,
    findWebsiteByUserId,
    findPublishedWebsiteByUsername,
    updateWebsite,
    publishWebsite,
    unpublishWebsite
} = require("../models/website");

const {
    findPortfolioByUsername
} = require("../models/portfolio");


// Retrieve the authenticated user's website
router.get("/me", authenticateToken, async (req, res) => {
    try {
        const userId = req.auth.userId;

        // Initialize website if one does not exist
        await createWebsite(userId);

        const website = await findWebsiteByUserId(userId);

        return res.status(200).json({ website });

    } catch (error) {
        logger.error("Website retrieval failed", {
            userId: req.auth.userId,
            errorCode: error.code || "UNKNOWN"
        });

        return res.status(500).json({
            message: "Unable to retrieve website."
        });
    }
});


// Save website draft
router.put("/me", authenticateToken, async (req, res) => {
    try {
        const userId = req.auth.userId;
        const { htmlContent, cssContent } = req.body || {};

        if (
            typeof htmlContent !== "string" ||
            typeof cssContent !== "string"
        ) {
            return res.status(400).json({
                message: "HTML and CSS must be strings."
            });
        }

        if (
            Buffer.byteLength(htmlContent, "utf8") > 100000 ||
            Buffer.byteLength(cssContent, "utf8") > 50000
        ) {
            logger.warn("Website content size exceeded", {
                userId
            });

            return res.status(413).json({
                message: "Website content exceeds size limits."
            });
        }

        await createWebsite(userId);

	const sanitizedHTML = sanitizeWebsiteHTML(htmlContent);

        const website = await updateWebsite(
            userId,
            sanitizedHTML,
            cssContent
        );

        logger.info("Website draft saved", {
            userId,
            websiteId: website.id
        });

        return res.status(200).json({
            message: "Website draft saved successfully.",
            website
        });

    } catch (error) {
        logger.error("Website update failed", {
            userId: req.auth.userId,
            errorCode: error.code || "UNKNOWN"
        });

        return res.status(500).json({
            message: "Unable to save website."
        });
    }
});


// Publish website
router.post("/me/publish", authenticateToken, async (req, res) => {
    try {
        const userId = req.auth.userId;

        const website = await publishWebsite(userId);

        if (!website) {
            return res.status(404).json({
                message: "Website not found."
            });
        }

        logger.info("Website published", {
            userId,
            websiteId: website.id
        });

        return res.status(200).json({
            message: "Website published successfully.",
            website
        });

    } catch (error) {
        logger.error("Website publication failed", {
            userId: req.auth.userId,
            errorCode: error.code || "UNKNOWN"
        });

        return res.status(500).json({
            message: "Unable to publish website."
        });
    }
});


// Unpublish website
router.post("/me/unpublish", authenticateToken, async (req, res) => {
    try {
        const userId = req.auth.userId;

        const website = await unpublishWebsite(userId);

        if (!website) {
            return res.status(404).json({
                message: "Website not found."
            });
        }

        logger.info("Website unpublished", {
            userId,
            websiteId: website.id
        });

        return res.status(200).json({
            message: "Website unpublished successfully.",
            website
        });

    } catch (error) {
        logger.error("Website unpublishing failed", {
            userId: req.auth.userId,
            errorCode: error.code || "UNKNOWN"
        });

        return res.status(500).json({
            message: "Unable to unpublish website."
        });
    }
});



// Export website draft as a JSON file
router.get("/me/export", authenticateToken, async (req, res) => {
    try {
        const userId = req.auth.userId;

        const website = await findWebsiteByUserId(userId);

        if (!website) {
            return res.status(404).json({
                message: "Website not found."
            });
        }

        const exportData = {
            version: 1,
            htmlContent: website.html_content,
            cssContent: website.css_content,
            exportedAt: new Date().toISOString()
        };

        logger.info("Website exported successfully", {
            userId,
            websiteId: website.id
        });

        res.setHeader(
            "Content-Disposition",
            'attachment; filename="dossier-website.json"'
        );

        res.setHeader("Cache-Control", "no-store");

        return res.status(200).json(exportData);

    } catch (error) {
        logger.error("Website export failed", {
            userId: req.auth.userId,
            errorCode: error.code || "UNKNOWN"
        });

        return res.status(500).json({
            message: "Unable to export website."
        });
    }
});



// Import website content from a JSON file
router.post("/me/import", authenticateToken, async (req, res) => {
    try {
        const userId = req.auth.userId;

        const {
            version,
            htmlContent,
            cssContent
        } = req.body || {};

        if (
            version !== 1 ||
            typeof htmlContent !== "string" ||
            typeof cssContent !== "string"
        ) {
            return res.status(400).json({
                message: "Invalid website file format."
            });
        }

        if (
            Buffer.byteLength(htmlContent, "utf8") > 100000 ||
            Buffer.byteLength(cssContent, "utf8") > 50000
        ) {
            logger.warn("Website import size exceeded", {
                userId
            });

            return res.status(413).json({
                message: "Imported website exceeds size limits."
            });
        }

        await createWebsite(userId);
	
	const sanitizedHTML = sanitizeWebsiteHTML(htmlContent);

        const website = await updateWebsite(
            userId,
            sanitizedHTML,
            cssContent
        );

        logger.info("Website imported successfully", {
            userId,
            websiteId: website.id
        });

        return res.status(200).json({
            message: "Website imported successfully.",
            website
        });

    } catch (error) {
        logger.error("Website import failed", {
            userId: req.auth.userId,
            errorCode: error.code || "UNKNOWN"
        });

        return res.status(500).json({
            message: "Unable to import website."
        });
    }
});


// Export website as a standalone HTML file
router.get("/me/export/html", authenticateToken, async (req, res) => {
    try {
        const userId = req.auth.userId;

        const website = await findWebsiteByUserId(userId);

        if (!website) {
            return res.status(404).json({
                message: "Website not found."
            });
        }

        const document = generateHTMLDocument(
            sanitizeWebsiteHTML(website.html_content),
            website.css_content
        );

        logger.info("Website exported as HTML", {
            userId,
            websiteId: website.id
        });

        res.setHeader(
            "Content-Disposition",
            'attachment; filename="dossier-website.html"'
        );

        res.setHeader(
            "Content-Type",
            "application/octet-stream"
        );

        res.setHeader("X-Content-Type-Options", "nosniff");
        res.setHeader("Cache-Control", "no-store");

        return res.status(200).send(document);

    } catch (error) {
        logger.error("HTML export failed", {
            userId: req.auth.userId,
            errorCode: error.code || "UNKNOWN"
        });

        return res.status(500).json({
            message: "Unable to export HTML document."
        });
    }
});


// Retrieve a public profile and published website
router.get("/:username", async (req, res) => {
    try {
        let username;

        try {
            username = generateSlug(req.params.username);
        } catch {
            return res.status(400).json({
                message: "Invalid username."
            });
        }

        const portfolio = await findPortfolioByUsername(username);

        if (!portfolio) {
            return res.status(404).json({
                message: "Public profile not found."
            });
        }

        const website = await findPublishedWebsiteByUsername(username);

        return res.status(200).json({
            portfolio,
            website: website || null
        });

    } catch (error) {
        logger.error("Public website retrieval failed", {
            errorCode: error.code || "UNKNOWN"
        });

        return res.status(500).json({
            message: "Unable to retrieve public profile."
        });
    }
});


module.exports = router;
