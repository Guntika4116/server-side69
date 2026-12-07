CREATE TABLE rooms (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    room_number VARCHAR(20) NOT NULL UNIQUE,
    floor INTEGER NOT NULL CHECK (floor >= 1),

    CONSTRAINT rooms_number_not_blank
        CHECK (LENGTH(TRIM(room_number)) > 0)
);