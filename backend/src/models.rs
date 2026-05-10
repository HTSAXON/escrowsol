use serde::{Deserialize, Serialize};
use chrono::{DateTime, NaiveDateTime, Utc};
use sqlx::FromRow;

#[derive(FromRow, Serialize, Deserialize, Clone)]
pub struct User {
    pub id: i32,
    pub name: String,
    pub email: String,
    #[serde(skip_serializing)]
    pub password: String,
    pub wallet_address: Option<String>,
    pub role: String,
    pub created_at: Option<DateTime<Utc>>,
}

#[derive(Deserialize)]
pub struct NewUser {
    pub name: String,
    pub email: String,
    pub password: String,
    pub wallet_address: Option<String>,
    pub role: String,
}

#[derive(FromRow, Serialize, Deserialize, Clone)]
pub struct EscrowWithSubmission {
    pub id: i32,
    pub client_id: i32,
    pub freelancer_id: i32,
    pub amount: i64,
    pub status: String,
    pub solana_tx: Option<String>,
    pub solana_escrow_pda: Option<String>,
    pub deadline: DateTime<Utc>,
    pub created_at: Option<DateTime<Utc>>,
    pub github_link: Option<String>,
    pub notes: Option<String>,
    pub freelancer_wallet: Option<String>,
}

#[derive(Deserialize)]
pub struct NewEscrow {
    pub client_id: i32,
    pub freelancer_id: i32,
    pub amount: i64,
    pub status: String,
    pub solana_tx: Option<String>,
    pub solana_escrow_pda: Option<String>,
    pub deadline: DateTime<Utc>,
}

#[derive(FromRow, Serialize, Deserialize, Clone)]
pub struct Submission {
    pub id: i32,
    pub escrow_id: i32,
    pub github_link: Option<String>,
    pub notes: Option<String>,
    pub created_at: Option<DateTime<Utc>>,
}

#[derive(Deserialize)]
pub struct NewSubmission {
    pub escrow_id: i32,
    pub github_link: Option<String>,
    pub notes: Option<String>,
}

#[derive(FromRow, Serialize, Deserialize, Clone)]
pub struct Transaction {
    pub id: i32,
    pub escrow_id: i32,
    pub tx_hash: String,
    #[sqlx(rename = "type_")]
    pub type_: String,
    pub status: String,
    pub created_at: Option<DateTime<Utc>>,
}

#[derive(Deserialize)]
pub struct NewTransaction {
    pub escrow_id: i32,
    pub tx_hash: String,
    pub type_: String,
    pub status: String,
}
