const { pool } = require("../config/db");

// Add a portfolio to favorites
const addFavorite = async (userId, portfolioId) => {
    const query = `
        INSERT INTO favorites (user_id, portfolio_id)
        VALUES ($1, $2)
        RETURNING *
    `;

    const result = await pool.query(query, [userId, portfolioId]);
    return result.rows[0];
};

// Remove a portfolio from favorites
const removeFavorite = async (userId, portfolioId) => {
    const query = `
        DELETE FROM favorites
        WHERE user_id = $1 AND portfolio_id = $2
        RETURNING *
    `;

    const result = await pool.query(query, [userId, portfolioId]);
    return result.rows[0];
};

// Retrieve a user's favorite portfolios
const findFavorites = async (userId) => {
    const query = `
        SELECT
            portfolios.id,
            portfolios.title,
            portfolios.bio,
            portfolios.created_at,
            users.username
        FROM favorites
        JOIN portfolios ON favorites.portfolio_id = portfolios.id
        JOIN users ON portfolios.user_id = users.id
        WHERE favorites.user_id = $1
        ORDER BY favorites.created_at DESC
    `;

    const result = await pool.query(query, [userId]);
    return result.rows;
};

module.exports = {
    addFavorite,
    removeFavorite,
    findFavorites
};
