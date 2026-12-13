CREATE TABLE day_animation (
    account_id varchar(100) PRIMARY KEY REFERENCES accounts(id),
    enabled boolean NOT NULL
);
