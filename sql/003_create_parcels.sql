CREATE TABLE parcels (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    tracking_number VARCHAR(100) NOT NULL UNIQUE
        CHECK (LENGTH(TRIM(tracking_number)) > 0),

    courier VARCHAR(50) NOT NULL
        CHECK (LENGTH(TRIM(courier)) > 0),

    recipient_id INTEGER NOT NULL
        REFERENCES users(id) ON DELETE RESTRICT,

    room_id INTEGER NOT NULL
        REFERENCES rooms(id) ON DELETE RESTRICT,

    room_number_at_receipt VARCHAR(20) NOT NULL
        CHECK (LENGTH(TRIM(room_number_at_receipt)) > 0),

    status VARCHAR(20) NOT NULL DEFAULT 'WAITING'
        CHECK (status IN ('WAITING', 'PICKED_UP')),

    note TEXT,

    received_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    received_by INTEGER NOT NULL
        REFERENCES users(id) ON DELETE RESTRICT,

    picked_up_at TIMESTAMPTZ,

    picked_up_by INTEGER
        REFERENCES users(id) ON DELETE RESTRICT,

    CONSTRAINT parcels_pickup_state_check CHECK (
        (
            status = 'WAITING'
            AND picked_up_at IS NULL
            AND picked_up_by IS NULL
        )
        OR
        (
            status = 'PICKED_UP'
            AND picked_up_at IS NOT NULL
            AND picked_up_by IS NOT NULL
        )
    ),

    CONSTRAINT parcels_pickup_time_check CHECK (
        picked_up_at IS NULL
        OR picked_up_at >= received_at
    )
);

CREATE INDEX parcels_recipient_status_idx
    ON parcels (recipient_id, status);

CREATE INDEX parcels_room_status_idx
    ON parcels (room_id, status);