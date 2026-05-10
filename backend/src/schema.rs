// @generated automatically by Diesel CLI.

diesel::table! {
    escrows (id) {
        id -> Integer,
        client_id -> Integer,
        freelancer_id -> Integer,
        amount -> Bigint,
        #[max_length = 50]
        status -> Varchar,
        #[max_length = 255]
        solana_tx -> Nullable<Varchar>,
        deadline -> Timestamp,
        created_at -> Nullable<Timestamp>,
    }
}

diesel::table! {
    submissions (id) {
        id -> Integer,
        escrow_id -> Integer,
        #[max_length = 255]
        github_link -> Nullable<Varchar>,
        notes -> Nullable<Text>,
        created_at -> Nullable<Timestamp>,
    }
}

diesel::table! {
    transactions (id) {
        id -> Integer,
        escrow_id -> Integer,
        #[max_length = 255]
        tx_hash -> Varchar,
        #[max_length = 50]
        type_ -> Varchar,
        #[max_length = 50]
        status -> Varchar,
        created_at -> Nullable<Timestamp>,
    }
}

diesel::table! {
    users (id) {
        id -> Integer,
        #[max_length = 255]
        name -> Varchar,
        #[max_length = 255]
        email -> Varchar,
        #[max_length = 255]
        password -> Varchar,
        #[max_length = 255]
        wallet_address -> Nullable<Varchar>,
        #[max_length = 50]
        role -> Varchar,
        created_at -> Nullable<Timestamp>,
    }
}

diesel::joinable!(submissions -> escrows (escrow_id));
diesel::joinable!(transactions -> escrows (escrow_id));

diesel::allow_tables_to_appear_in_same_query!(
    escrows,
    submissions,
    transactions,
    users,
);
