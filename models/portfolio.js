const { pool } = require("../config/db");

// Create a new portfolio
const createPortfolio = async (userId, title, bio, linkedinUrl) => {
    const query = `
        INSERT INTO portfolios (user_id, title, bio, linkedin_url)
        VALUES ($1, $2, $3, $4)
        RETURNING *
    `;

    const values = [userId, title, bio, linkedinUrl];

    const result = await pool.query(query, values);

    return result.rows[0];
};

// Find a portfolio belonging to a specific user
const findPortfolioByUserId = async (userId) => {
    const query = `
        SELECT *
        FROM portfolios
        WHERE user_id = $1
    `;

    const result = await pool.query(query, [userId]);

    return result.rows[0];
};


// Update an existing portfolio
const updatePortfolio = async (userId, title, bio, linkedinUrl) => {
    const query = `
        UPDATE portfolios
        SET title = $2,
            bio = $3,
            linkedin_url = $4
        WHERE user_id = $1
        RETURNING *
    `;

    const values = [userId, title, bio, linkedinUrl];

    const result = await pool.query(query, values);

    return result.rows[0];
};

// Delete an existing portfolio
const deletePortfolio = async (userId) => {
    const query = `
        DELETE FROM portfolios
        WHERE user_id = $1
        RETURNING *
    `;

    const result = await pool.query(query, [userId]);

    return result.rows[0];
};


module.exports = {
    createPortfolio,
    findPortfolioByUserId,
    updatePortfolio,
    deletePortfolio
};
