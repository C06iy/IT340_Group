
CREATE TABLE IF NOT EXISTS verification_challenges (
    id UUID PRIMARY KEY,

    user_id INTEGER NOT NULL,

    code_hash VARCHAR(64) NOT NULL,

    purpose VARCHAR(30) NOT NULL
        CHECK (purpose IN ('email_verification', 'login_verification')),

    expires_at TIMESTAMPTZ NOT NULL,

    attempts INTEGER NOT NULL DEFAULT 0
        CHECK (attempts BETWEEN 0 AND 5),

    used_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_verification_user
        FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_verification_user_id
    ON verification_challenges(user_id);
