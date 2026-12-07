
const express = require("express");
const authenticateToken = require("../middleware/authMiddleware");
const logger = require("../config/logger");

const {
    followUser,
    unfollowUser,
    findFollowers,
    findFollowing
} = require("../models/follow");

const router = express.Router();


// Follow another user
router.post("/:userId", authenticateToken, async (req, res) => {
    try {
        const followerId = req.auth.userId;
        const followingId = Number(req.params.userId);

        if (!Number.isSafeInteger(followingId) || followingId <= 0) {
            logger.warn("Follow request rejected", {
                followerId,
                reason: "Invalid user ID"
            });

            return res.status(400).json({
                message: "Invalid user ID."
            });
        }

        if (followerId === followingId) {
            logger.warn("Follow request rejected", {
                followerId,
                reason: "Self-follow attempt"
            });

            return res.status(400).json({
                message: "You cannot follow yourself."
            });
        }

        const follow = await followUser(
            followerId,
            followingId
        );

        logger.info("User followed successfully", {
            followerId,
            followingId
        });

        return res.status(201).json({
            message: "User followed successfully.",
            follow
        });

    } catch (error) {
        if (error.code === "23505") {
            logger.warn("Duplicate follow attempt", {
                followerId: req.auth.userId
            });

            return res.status(409).json({
                message: "You already follow this user."
            });
        }

        logger.error("Follow operation failed", {
            followerId: req.auth.userId,
            errorCode: error.code || "UNKNOWN"
        });

        return res.status(500).json({
            message: "Unable to follow user."
        });
    }
});


// Unfollow a user
router.delete("/:userId", authenticateToken, async (req, res) => {
    try {
        const followerId = req.auth.userId;
        const followingId = Number(req.params.userId);

        if (!Number.isSafeInteger(followingId) || followingId <= 0) {
            logger.warn("Unfollow request rejected", {
                followerId,
                reason: "Invalid user ID"
            });

            return res.status(400).json({
                message: "Invalid user ID."
            });
        }

        const follow = await unfollowUser(
            followerId,
            followingId
        );

        if (!follow) {
            logger.warn("Unfollow request rejected", {
                followerId,
                followingId,
                reason: "Follow relationship not found"
            });

            return res.status(404).json({
                message: "You do not follow this user."
            });
        }

        logger.info("User unfollowed successfully", {
            followerId,
            followingId
        });

        return res.status(200).json({
            message: "User unfollowed successfully."
        });

    } catch (error) {
        logger.error("Unfollow operation failed", {
            followerId: req.auth.userId,
            errorCode: error.code || "UNKNOWN"
        });

        return res.status(500).json({
            message: "Unable to unfollow user."
        });
    }
});


// Retrieve a user's followers
router.get("/followers/:userId", authenticateToken, async (req, res) => {
    try {
        const userId = Number(req.params.userId);

        if (!Number.isSafeInteger(userId) || userId <= 0) {
            return res.status(400).json({
                message: "Invalid user ID."
            });
        }

        const followers = await findFollowers(userId);

        return res.status(200).json({
            followers
        });

    } catch (error) {
        logger.error("Follower retrieval failed", {
            userId: req.auth.userId,
            errorCode: error.code || "UNKNOWN"
        });

        return res.status(500).json({
            message: "Unable to retrieve followers."
        });
    }
});


// Retrieve users followed by a user
router.get("/following/:userId", authenticateToken, async (req, res) => {
    try {
        const userId = Number(req.params.userId);

        if (!Number.isSafeInteger(userId) || userId <= 0) {
            return res.status(400).json({
                message: "Invalid user ID."
            });
        }

        const following = await findFollowing(userId);

        return res.status(200).json({
            following
        });

    } catch (error) {
        logger.error("Following list retrieval failed", {
            userId: req.auth.userId,
            errorCode: error.code || "UNKNOWN"
        });

        return res.status(500).json({
            message: "Unable to retrieve following list."
        });
    }
});

module.exports = router;
