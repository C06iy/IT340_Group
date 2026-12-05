const express = require("express");
const router = express.Router();

const authenticateToken = require("../middleware/authMiddleware");

const {
    followUser,
    unfollowUser,
    findFollowers,
    findFollowing
} = require("../models/follow");

// Follow another user
router.post("/:userId", authenticateToken, async (req, res) => {
    const followingId = Number(req.params.userId);
    const followerId = req.auth.userId;

    if (!Number.isInteger(followingId) || followingId <= 0) {
        return res.status(400).json({
            message: "Invalid user ID."
        });
    }

    if (followerId === followingId) {
        return res.status(400).json({
            message: "You cannot follow yourself."
        });
    }

    try {
        const follow = await followUser(followerId, followingId);

        return res.status(201).json({
            message: "User followed successfully.",
            follow
        });

    } catch (error) {
        console.error("Follow error:", error);

        if (error.code === "23505") {
            return res.status(409).json({
                message: "You are already following this user."
            });
        }

        return res.status(500).json({
            message: "An error occurred while following this user."
        });
    }
});

// Unfollow another user
router.delete("/:userId", authenticateToken, async (req, res) => {
    const followingId = Number(req.params.userId);
    const followerId = req.auth.userId;

    if (!Number.isInteger(followingId) || followingId <= 0) {
        return res.status(400).json({
            message: "Invalid user ID."
        });
    }

    try {
        const follow = await unfollowUser(followerId, followingId);

        if (!follow) {
            return res.status(404).json({
                message: "Follow relationship not found."
            });
        }

        return res.status(200).json({
            message: "User unfollowed successfully."
        });

    } catch (error) {
        console.error("Unfollow error:", error);

        return res.status(500).json({
            message: "An error occurred while unfollowing this user."
        });
    }
});

// Retrieve a user's followers
router.get("/followers/:userId", authenticateToken, async (req, res) => {
    const userId = Number(req.params.userId);

    if (!Number.isInteger(userId) || userId <= 0) {
        return res.status(400).json({
            message: "Invalid user ID."
        });
    }

    try {
        const followers = await findFollowers(userId);

        return res.status(200).json({
            message: "Followers retrieved successfully.",
            followers
        });

    } catch (error) {
        console.error("Followers retrieval error:", error);

        return res.status(500).json({
            message: "An error occurred while retrieving followers."
        });
    }
});

// Retrieve users that a person follows
router.get("/following/:userId", authenticateToken, async (req, res) => {
    const userId = Number(req.params.userId);

    if (!Number.isInteger(userId) || userId <= 0) {
        return res.status(400).json({
            message: "Invalid user ID."
        });
    }

    try {
        const following = await findFollowing(userId);

        return res.status(200).json({
            message: "Following list retrieved successfully.",
            following
        });

    } catch (error) {
        console.error("Following retrieval error:", error);

        return res.status(500).json({
            message: "An error occurred while retrieving following list."
        });
    }
});

module.exports = router;
