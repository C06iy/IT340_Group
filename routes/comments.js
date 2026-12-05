const express = require("express");
const router = express.Router();

const authenticateToken = require("../middleware/authMiddleware");

const {
    createComment,
    findCommentsByPortfolioId,
    deleteComment
} = require("../models/comment");

// Submit a comment and rating
router.post("/:portfolioId", authenticateToken, async (req, res) => {
    const { commentText, rating } = req.body;
    const portfolioId = Number(req.params.portfolioId);
    const userId = req.auth.userId;

    if (!Number.isInteger(portfolioId) || portfolioId <= 0) {
        return res.status(400).json({
            message: "Invalid portfolio ID."
        });
    }

    if (typeof commentText !== "string" || commentText.trim() === "") {
        return res.status(400).json({
            message: "A valid comment is required."
        });
    }

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
        return res.status(400).json({
            message: "Rating must be an integer between 1 and 5."
        });
    }

    try {
        const comment = await createComment(
            portfolioId,
            userId,
            commentText.trim(),
            rating
        );

        return res.status(201).json({
            message: "Comment submitted successfully.",
            comment
        });

    } catch (error) {
        console.error("Comment creation error:", error);

        return res.status(500).json({
            message: "An error occurred while submitting the comment."
        });
    }
});

// Retrieve comments for a portfolio
router.get("/:portfolioId", authenticateToken, async (req, res) => {
    const portfolioId = Number(req.params.portfolioId);

    if (!Number.isInteger(portfolioId) || portfolioId <= 0) {
        return res.status(400).json({
            message: "Invalid portfolio ID."
        });
    }

    try {
        const comments = await findCommentsByPortfolioId(portfolioId);

        return res.status(200).json({
            message: "Comments retrieved successfully.",
            comments
        });

    } catch (error) {
        console.error("Comment retrieval error:", error);

        return res.status(500).json({
            message: "An error occurred while retrieving comments."
        });
    }
});

// Delete your own comment
router.delete("/:commentId", authenticateToken, async (req, res) => {
    const commentId = Number(req.params.commentId);
    const userId = req.auth.userId;

    if (!Number.isInteger(commentId) || commentId <= 0) {
        return res.status(400).json({
            message: "Invalid comment ID."
        });
    }

    try {
        const comment = await deleteComment(commentId, userId);

        if (!comment) {
            return res.status(404).json({
                message: "Comment not found or you do not have permission to delete it."
            });
        }

        return res.status(200).json({
            message: "Comment deleted successfully."
        });

    } catch (error) {
        console.error("Comment deletion error:", error);

        return res.status(500).json({
            message: "An error occurred while deleting the comment."
        });
    }
});

module.exports = router;
