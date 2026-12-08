
const express = require("express");
const authenticateToken = require("../middleware/authMiddleware");
const logger = require("../config/logger");

const {
    createComment,
    findCommentsByPortfolioId,
    deleteComment
} = require("../models/comment");

const router = express.Router();


// Create a comment
router.post("/:portfolioId", authenticateToken, async (req, res) => {
    try {
        const userId = req.auth.userId;
        const portfolioId = Number(req.params.portfolioId);
        const { commentText, rating } = req.body || {};

        if (!Number.isSafeInteger(portfolioId) || portfolioId <= 0) {
            logger.warn("Comment creation rejected", {
                userId,
                reason: "Invalid portfolio ID"
            });

            return res.status(400).json({
                message: "Invalid portfolio ID."
            });
        }

        if (
            typeof commentText !== "string" ||
            !commentText.trim()
        ) {
            logger.warn("Comment creation rejected", {
                userId,
                portfolioId,
                reason: "Invalid comment text"
            });

            return res.status(400).json({
                message: "Comment text is required."
            });
        }

        if (commentText.trim().length > 2000) {
            logger.warn("Comment creation rejected", {
                userId,
                portfolioId,
                reason: "Comment exceeds character limit"
            });

            return res.status(400).json({
                message: "Comment must not exceed 2000 characters."
            });
        }

        if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
            logger.warn("Comment creation rejected", {
                userId,
                portfolioId,
                reason: "Invalid rating"
            });

            return res.status(400).json({
                message: "Rating must be an integer between 1 and 5."
            });
        }

        const comment = await createComment(
            portfolioId,
            userId,
            commentText.trim(),
            rating
        );

        logger.info("Comment created successfully", {
            userId,
            portfolioId,
            commentId: comment.id
        });

        return res.status(201).json({
            message: "Comment created successfully.",
            comment
        });

    } catch (error) {
        logger.error("Comment creation failed", {
            userId: req.auth.userId,
            errorCode: error.code || "UNKNOWN"
        });

        return res.status(500).json({
            message: "An error occurred while creating the comment."
        });
    }
});


// Retrieve comments for a portfolio
router.get("/:portfolioId", authenticateToken, async (req, res) => {
    try {
        const portfolioId = Number(req.params.portfolioId);

        if (!Number.isSafeInteger(portfolioId) || portfolioId <= 0) {
            return res.status(400).json({
                message: "Invalid portfolio ID."
            });
        }

        const comments = await findCommentsByPortfolioId(portfolioId);

        return res.status(200).json({
            comments
        });

    } catch (error) {
        logger.error("Comment retrieval failed", {
            userId: req.auth.userId,
            errorCode: error.code || "UNKNOWN"
        });

        return res.status(500).json({
            message: "Unable to retrieve comments."
        });
    }
});


// Delete a comment
router.delete("/:commentId", authenticateToken, async (req, res) => {
    try {
        const userId = req.auth.userId;
        const commentId = Number(req.params.commentId);

        if (!Number.isSafeInteger(commentId) || commentId <= 0) {
            logger.warn("Comment deletion rejected", {
                userId,
                reason: "Invalid comment ID"
            });

            return res.status(400).json({
                message: "Invalid comment ID."
            });
        }

        const comment = await deleteComment(commentId, userId);

        if (!comment) {
            logger.warn("Comment deletion rejected", {
                userId,
                commentId,
                reason: "Comment not found or unauthorized"
            });

            return res.status(404).json({
                message: "Comment not found or unauthorized."
            });
        }

        logger.info("Comment deleted successfully", {
            userId,
            commentId
        });

        return res.status(200).json({
            message: "Comment deleted successfully."
        });

    } catch (error) {
        logger.error("Comment deletion failed", {
            userId: req.auth.userId,
            errorCode: error.code || "UNKNOWN"
        });

        return res.status(500).json({
            message: "Unable to delete comment."
        });
    }
});

module.exports = router;
