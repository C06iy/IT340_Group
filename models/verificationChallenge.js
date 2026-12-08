
const { pool } = require("../config/db");

const {
    verifyCode,
    MAX_VERIFICATION_ATTEMPTS
} = require("../utils/verificationCode");


// Create a verification challenge
const createChallenge = async (
    id,
    userId,
    codeHash,
    purpose,
    expiresAt
) => {
    const query = `
        INSERT INTO verification_challenges
            (id, user_id, code_hash, purpose, expires_at)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING id, user_id, purpose, expires_at
    `;

    const result = await pool.query(query, [
        id,
        userId,
        codeHash,
        purpose,
        expiresAt
    ]);

    return result.rows[0];
};


// Invalidate previous verification challenges
const invalidateChallenges = async (userId, purpose) => {
    const query = `
        UPDATE verification_challenges
        SET used_at = CURRENT_TIMESTAMP
        WHERE user_id = $1
        AND purpose = $2
        AND used_at IS NULL
    `;

    const result = await pool.query(query, [
        userId,
        purpose
    ]);

    return result.rowCount;
};

// Replace previous verification challenges
const replaceChallenge = async (
    id,
    userId,
    codeHash,
    purpose,
    expiresAt
) => {
    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        await client.query(`
            SELECT id
            FROM users
            WHERE id = $1
            FOR UPDATE
        `, [userId]);

        await client.query(`
            UPDATE verification_challenges
            SET used_at = CURRENT_TIMESTAMP
            WHERE user_id = $1
            AND purpose = $2
            AND used_at IS NULL
        `, [userId, purpose]);

        const result = await client.query(`
            INSERT INTO verification_challenges
                (id, user_id, code_hash, purpose, expires_at)
            VALUES ($1, $2, $3, $4, $5)
            RETURNING id, user_id, purpose, expires_at
        `, [
            id,
            userId,
            codeHash,
            purpose,
            expiresAt
        ]);

        await client.query("COMMIT");

        return result.rows[0];

    } catch (error) {
        await client.query("ROLLBACK");
        throw error;

    } finally {
        client.release();
    }
};


// Validate and consume a verification challenge
const consumeChallenge = async (challengeId, code, purpose) => {
    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const result = await client.query(`
            SELECT *
            FROM verification_challenges
            WHERE id = $1
            AND purpose = $2
            FOR UPDATE
        `, [challengeId, purpose]);

        const challenge = result.rows[0];

        if (
            !challenge ||
            challenge.used_at ||
            challenge.attempts >= MAX_VERIFICATION_ATTEMPTS ||
            new Date(challenge.expires_at).getTime() <= Date.now()
        ) {
            await client.query("ROLLBACK");

            return {
                success: false
            };
        }

        const valid = verifyCode(
            code,
            challengeId,
            challenge.code_hash
        );

        if (!valid) {
            await client.query(`
                UPDATE verification_challenges
                SET attempts = attempts + 1
                WHERE id = $1
            `, [challengeId]);

            await client.query("COMMIT");

            return {
                success: false
            };
        }

        await client.query(`
            UPDATE verification_challenges
            SET used_at = CURRENT_TIMESTAMP
            WHERE id = $1
        `, [challengeId]);

        if (purpose === "email_verification") {
            await client.query(`
                UPDATE users
                SET is_verified = TRUE
                WHERE id = $1
            `, [challenge.user_id]);
        }

        await client.query("COMMIT");

        return {
            success: true,
            userId: challenge.user_id
        };

    } catch (error) {
        await client.query("ROLLBACK");
        throw error;

    } finally {
        client.release();
    }
};


module.exports = {
    createChallenge,
    invalidateChallenges,
    replaceChallenge,
    consumeChallenge
};
