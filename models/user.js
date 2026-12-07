
// File responsible for database operations related to users

const { pool } = require("../config/db");

// Create a new user with email verification pending
const createUser = async (username, email, passwordHash) => {
    const query = `
        INSERT INTO users (
            username,
            email,
            password_hash,
            is_verified
        )
        VALUES ($1, $2, $3, FALSE)
        RETURNING id, username, email, created_at, is_verified
    `;

    const values = [
        username,
        email,
        passwordHash
    ];

    const result = await pool.query(query, values);

    return result.rows[0];
};

// Find a user by username
const findUserByUsername = async (username) => {
    const query = `
        SELECT
            id,
            username,
            email,
            password_hash,
            is_verified
        FROM users
        WHERE username = $1
    `;

    const result = await pool.query(query, [username]);

    return result.rows[0];
};

// Check whether username or email already exists
const findUserByUsernameOrEmail = async (username, email) => {
    const query = `
        SELECT id
        FROM users
        WHERE username = $1 OR email = $2
    `;

    const result = await pool.query(query, [username, email]);

    return result.rows[0];
};

// Find a user by email
const findUserByEmail = async (email) => {
    const query = `
        SELECT id, username, email, is_verified
        FROM users
        WHERE email = $1
    `;

    const result = await pool.query(query, [email]);

    return result.rows[0];
};

module.exports = {
    createUser,
    findUserByUsername,
    findUserByUsernameOrEmail,
    findUserByEmail
};
