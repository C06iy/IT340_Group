const { pool } = require("../config/db");

// Follow another user
const followUser = async (followerId, followingId) => {
    const query = `
        INSERT INTO follows (follower_id, following_id)
        VALUES ($1, $2)
        RETURNING *
    `;

    const result = await pool.query(query, [
        followerId,
        followingId
    ]);

    return result.rows[0];
};

// Unfollow a user
const unfollowUser = async (followerId, followingId) => {
    const query = `
        DELETE FROM follows
        WHERE follower_id = $1
          AND following_id = $2
        RETURNING *
    `;

    const result = await pool.query(query, [
        followerId,
        followingId
    ]);

    return result.rows[0];
};

// Retrieve a user's followers
const findFollowers = async (userId) => {
    const query = `
        SELECT users.id, users.username
        FROM follows
        JOIN users ON follows.follower_id = users.id
        WHERE follows.following_id = $1
        ORDER BY follows.created_at DESC
    `;

    const result = await pool.query(query, [userId]);

    return result.rows;
};

// Retrieve users that a person follows
const findFollowing = async (userId) => {
    const query = `
        SELECT users.id, users.username
        FROM follows
        JOIN users ON follows.following_id = users.id
        WHERE follows.follower_id = $1
        ORDER BY follows.created_at DESC
    `;

    const result = await pool.query(query, [userId]);

    return result.rows;
};

module.exports = {
    followUser,
    unfollowUser,
    findFollowers,
    findFollowing
};
