
// File responsible for database operations related to websites

const { pool } = require("../config/db");


// Initialize a website for a user
const createWebsite = async (userId) => {
    const query = `
        INSERT INTO websites (user_id)
        VALUES ($1)
        ON CONFLICT (user_id) DO NOTHING
        RETURNING *
    `;

    const result = await pool.query(query, [userId]);

    return result.rows[0];
};


// Retrieve a user's own website, including draft content
const findWebsiteByUserId = async (userId) => {
    const query = `
        SELECT *
        FROM websites
        WHERE user_id = $1
    `;

    const result = await pool.query(query, [userId]);

    return result.rows[0];
};


// Retrieve a published website by username
const findPublishedWebsiteByUsername = async (username) => {
    const query = `
        SELECT
            websites.id,
            users.username,
            websites.published_html,
            websites.published_css,
            websites.created_at,
            websites.published_at
        FROM websites
        JOIN users ON websites.user_id = users.id
        WHERE users.username = $1
        AND websites.is_published = TRUE
    `;

    const result = await pool.query(query, [username]);

    return result.rows[0];
};


// Save changes to a user's website draft
const updateWebsite = async (userId, htmlContent, cssContent) => {
    const query = `
        UPDATE websites
        SET html_content = $2,
            css_content = $3,
            updated_at = CURRENT_TIMESTAMP
        WHERE user_id = $1
        RETURNING *
    `;

    const result = await pool.query(query, [
        userId,
        htmlContent,
        cssContent
    ]);

    return result.rows[0];
};


// Publish a user's website
const publishWebsite = async (userId) => {
    const query = `
        UPDATE websites
        SET published_html = html_content,
            published_css = css_content,
            is_published = TRUE,
            published_at = CURRENT_TIMESTAMP,
            updated_at = CURRENT_TIMESTAMP
        WHERE user_id = $1
        RETURNING *
    `;

    const result = await pool.query(query, [userId]);

    return result.rows[0];
};


// Unpublish a user's website
const unpublishWebsite = async (userId) => {
    const query = `
        UPDATE websites
        SET is_published = FALSE,
            updated_at = CURRENT_TIMESTAMP
        WHERE user_id = $1
        RETURNING *
    `;

    const result = await pool.query(query, [userId]);

    return result.rows[0];
};


module.exports = {
    createWebsite,
    findWebsiteByUserId,
    findPublishedWebsiteByUsername,
    updateWebsite,
    publishWebsite,
    unpublishWebsite
};
