CREATE TABLE users (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    full_name VARCHAR(100) NOT NULL
        CHECK (LENGTH(TRIM(full_name)) > 0),

    email VARCHAR(255) NOT NULL UNIQUE
        CHECK (
            email = LOWER(TRIM(email))
            AND LENGTH(email) > 0
        ),

    password_hash TEXT NOT NULL
        CHECK (LENGTH(TRIM(password_hash)) > 0),

    role VARCHAR(20) NOT NULL
        CHECK (role IN ('ADMIN', 'RESIDENT')),

    room_id INTEGER REFERENCES rooms(id) ON DELETE RESTRICT,

    is_active BOOLEAN NOT NULL DEFAULT TRUE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT users_role_room_check CHECK (
        (role = 'ADMIN' AND room_id IS NULL)
        OR
        (role = 'RESIDENT' AND room_id IS NOT NULL)
    )
);