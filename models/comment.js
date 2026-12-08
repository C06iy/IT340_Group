const { pool } = require("../config/db");

// Create a comment and rating
const createComment = async (portfolioId, userId, commentText, rating) => {
    const query = `
        INSERT INTO comments (portfolio_id, user_id, comment_text, rating)
        VALUES ($1, $2, $3, $4)
        RETURNING *
    `;

    const values = [portfolioId, userId, commentText, rating];

    const result = await pool.query(query, values);

    return result.rows[0];
};

// Retrieve comments belonging to a portfolio
const findCommentsByPortfolioId = async (portfolioId) => {
    const query = `
        SELECT
            comments.id,
            comments.portfolio_id,
            comments.user_id,
            comments.comment_text,
            comments.rating,
            comments.created_at,
            users.username
        FROM comments
        JOIN users ON comments.user_id = users.id
        WHERE comments.portfolio_id = $1
        ORDER BY comments.created_at DESC
    `;

    const result = await pool.query(query, [portfolioId]);

    return result.rows;
};

// Delete a comment belonging to a specific user
const deleteComment = async (commentId, userId) => {
    const query = `
        DELETE FROM comments
        WHERE id = $1 AND user_id = $2
        RETURNING *
    `;

    const result = await pool.query(query, [commentId, userId]);

    return result.rows[0];
};

module.exports = {
    createComment,
    findCommentsByPortfolioId,
    deleteComment
};
