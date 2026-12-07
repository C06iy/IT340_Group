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


// Automatically initialize a portfolio for a user
const initializePortfolio = async (userId) => {
    const query = `
        INSERT INTO portfolios (
            user_id,
            title,
            bio,
            linkedin_url
        )
        VALUES ($1, $2, $3, $4)
        ON CONFLICT (user_id) DO NOTHING
        RETURNING *
    `;

    const values = [
        userId,
        "My Portfolio",
        "",
        ""
    ];

    const result = await pool.query(query, values);

    return result.rows[0] || await findPortfolioByUserId(userId);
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


// Retrieve all public portfolios
const findAllPortfolios = async () => {
    const query = `
        SELECT
            portfolios.id,
            portfolios.user_id,
            portfolios.title,
            portfolios.bio,
            portfolios.linkedin_url,
            portfolios.created_at,
            users.username
        FROM portfolios
        JOIN users ON portfolios.user_id = users.id
        ORDER BY portfolios.created_at DESC
    `;

    const result = await pool.query(query);

    return result.rows;
};

// Retrieve a specific portfolio by ID
const findPortfolioById = async (portfolioId) => {
    const query = `
        SELECT
            portfolios.id,
            portfolios.user_id,
            portfolios.title,
            portfolios.bio,
            portfolios.linkedin_url,
            portfolios.created_at,
            users.username
        FROM portfolios
        JOIN users ON portfolios.user_id = users.id
        WHERE portfolios.id = $1
    `;

    const result = await pool.query(query, [portfolioId]);

    return result.rows[0];
};

// Search portfolios by title or username
const searchPortfolios = async (searchTerm) => {
    const query = `
        SELECT
            portfolios.id,
            portfolios.user_id,
            portfolios.title,
            portfolios.bio,
            portfolios.linkedin_url,
            portfolios.created_at,
            users.username
        FROM portfolios
        JOIN users ON portfolios.user_id = users.id
        WHERE portfolios.title ILIKE $1
           OR users.username ILIKE $1
        ORDER BY portfolios.created_at DESC
    `;

    const result = await pool.query(
        query,
        [`%${searchTerm}%`]
    );

    return result.rows;
};

// Retrieve a public portfolio by username
const findPortfolioByUsername = async (username) => {
    const query = `
        SELECT
            portfolios.id,
            portfolios.user_id,
            portfolios.title,
            portfolios.bio,
            portfolios.linkedin_url,
            portfolios.created_at,
            users.username
        FROM portfolios
        JOIN users ON portfolios.user_id = users.id
        WHERE users.username = $1
        AND users.is_verified = TRUE
    `;

    const result = await pool.query(query, [username]);

    return result.rows[0];
};

module.exports = {
    createPortfolio,
    initializePortfolio,
    findPortfolioByUserId,
    updatePortfolio,
    deletePortfolio,
    findAllPortfolios,
    findPortfolioById,
    searchPortfolios,
    findPortfolioByUsername
};
