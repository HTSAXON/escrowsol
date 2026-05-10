use actix_web::{post, get, web, HttpResponse, Responder};
use crate::db::DbPool;
use crate::models::EscrowWithSubmission;
use serde::Deserialize;

#[derive(Deserialize)]
pub struct CreateEscrowReq {
    client_id: i32,
    freelancer_id: i32,
    amount: i64,
    deadline_timestamp: i64,
    solana_escrow_pda: Option<String>,
}

#[post("/create")]
pub async fn create(pool: web::Data<DbPool>, req: web::Json<CreateEscrowReq>) -> impl Responder {
    let deadline = chrono::DateTime::from_timestamp(req.deadline_timestamp, 0)
        .unwrap_or_default();
    
    let result = sqlx::query(
        "INSERT INTO escrows (client_id, freelancer_id, amount, status, deadline, solana_escrow_pda) VALUES (?, ?, ?, ?, ?, ?)"
    )
    .bind(req.client_id)
    .bind(req.freelancer_id)
    .bind(req.amount)
    .bind("created")
    .bind(deadline)
    .bind(req.solana_escrow_pda.as_ref())
    .execute(pool.get_ref())
    .await;

    match result {
        Ok(_) => HttpResponse::Ok().json("Escrow created successfully"),
        Err(_) => HttpResponse::InternalServerError().json("Failed to create escrow"),
    }
}

#[get("/{id}")]
pub async fn get_escrow(pool: web::Data<DbPool>, path: web::Path<i32>) -> impl Responder {
    let id = path.into_inner();
    let escrow = sqlx::query_as::<_, EscrowWithSubmission>(
        "SELECT e.id, e.client_id, e.freelancer_id, e.amount, e.status, e.solana_tx, e.solana_escrow_pda, e.deadline, e.created_at, s.github_link, s.notes, f.wallet_address as freelancer_wallet FROM escrows e 
         LEFT JOIN submissions s ON e.id = s.escrow_id 
         LEFT JOIN users f ON e.freelancer_id = f.id
         WHERE e.id = ?"
    )
        .bind(id)
        .fetch_optional(pool.get_ref())
        .await;

    match escrow {
        Ok(Some(escrow)) => HttpResponse::Ok().json(escrow),
        Ok(None) => HttpResponse::NotFound().json("Escrow not found"),
        Err(_) => HttpResponse::InternalServerError().json("Database error"),
    }
}

#[derive(Deserialize)]
pub struct FundReq {
    escrow_id: i32,
    tx_hash: String,
}

#[post("/fund")]
pub async fn fund(pool: web::Data<DbPool>, req: web::Json<FundReq>) -> impl Responder {
    let result = sqlx::query("UPDATE escrows SET status = ?, solana_tx = ? WHERE id = ?")
        .bind("funded")
        .bind(&req.tx_hash)
        .bind(req.escrow_id)
        .execute(pool.get_ref())
        .await;

    if result.is_ok() {
        let _ = sqlx::query("INSERT INTO transactions (escrow_id, tx_hash, type, status) VALUES (?, ?, ?, ?)")
            .bind(req.escrow_id)
            .bind(&req.tx_hash)
            .bind("fund")
            .bind("confirmed")
            .execute(pool.get_ref())
            .await;
    }

    match result {
        Ok(_) => HttpResponse::Ok().json("Escrow funded"),
        Err(_) => HttpResponse::InternalServerError().json("Failed to update escrow"),
    }
}

#[derive(Deserialize)]
pub struct SubmitReq {
    escrow_id: i32,
    github_link: Option<String>,
    notes: Option<String>,
}

#[post("/submit")]
pub async fn submit(pool: web::Data<DbPool>, req: web::Json<SubmitReq>) -> impl Responder {
    let _ = sqlx::query("INSERT INTO submissions (escrow_id, github_link, notes) VALUES (?, ?, ?)")
        .bind(req.escrow_id)
        .bind(&req.github_link)
        .bind(&req.notes)
        .execute(pool.get_ref())
        .await;

    let result = sqlx::query("UPDATE escrows SET status = ? WHERE id = ?")
        .bind("submitted")
        .bind(req.escrow_id)
        .execute(pool.get_ref())
        .await;

    match result {
        Ok(_) => HttpResponse::Ok().json("Work submitted"),
        Err(_) => HttpResponse::InternalServerError().json("Failed to submit work"),
    }
}

#[derive(Deserialize)]
pub struct CompleteReq {
    escrow_id: i32,
    tx_hash: String,
}

#[post("/complete")]
pub async fn complete(pool: web::Data<DbPool>, req: web::Json<CompleteReq>) -> impl Responder {
    let result = sqlx::query("UPDATE escrows SET status = ? WHERE id = ?")
        .bind("completed")
        .bind(req.escrow_id)
        .execute(pool.get_ref())
        .await;

    if result.is_ok() {
        let _ = sqlx::query("INSERT INTO transactions (escrow_id, tx_hash, type, status) VALUES (?, ?, ?, ?)")
            .bind(req.escrow_id)
            .bind(&req.tx_hash)
            .bind("release")
            .bind("confirmed")
            .execute(pool.get_ref())
            .await;
    }

    match result {
        Ok(_) => HttpResponse::Ok().json("Escrow completed"),
        Err(_) => HttpResponse::InternalServerError().json("Failed to complete escrow"),
    }
}

#[derive(Deserialize)]
pub struct RefundReq {
    escrow_id: i32,
    tx_hash: String,
}

#[post("/refund")]
pub async fn refund(pool: web::Data<DbPool>, req: web::Json<RefundReq>) -> impl Responder {
    let result = sqlx::query("UPDATE escrows SET status = ? WHERE id = ?")
        .bind("refunded")
        .bind(req.escrow_id)
        .execute(pool.get_ref())
        .await;

    if result.is_ok() {
        let _ = sqlx::query("INSERT INTO transactions (escrow_id, tx_hash, type, status) VALUES (?, ?, ?, ?)")
            .bind(req.escrow_id)
            .bind(&req.tx_hash)
            .bind("refund")
            .bind("confirmed")
            .execute(pool.get_ref())
            .await;
    }

    match result {
        Ok(_) => HttpResponse::Ok().json("Escrow refunded"),
        Err(_) => HttpResponse::InternalServerError().json("Failed to refund escrow"),
    }
}

#[get("/list/{user_id}")]
pub async fn list_escrows(pool: web::Data<DbPool>, path: web::Path<i32>) -> impl Responder {
    let user_id = path.into_inner();
    let escrows = sqlx::query_as::<_, EscrowWithSubmission>(
        "SELECT e.id, e.client_id, e.freelancer_id, e.amount, e.status, e.solana_tx, e.solana_escrow_pda, e.deadline, e.created_at, s.github_link, s.notes, f.wallet_address as freelancer_wallet FROM escrows e 
         LEFT JOIN submissions s ON e.id = s.escrow_id 
         LEFT JOIN users f ON e.freelancer_id = f.id
         WHERE e.client_id = ? OR e.freelancer_id = ?"
    )
    .bind(user_id)
    .bind(user_id)
    .fetch_all(pool.get_ref())
    .await;

    match escrows {
        Ok(escrows) => HttpResponse::Ok().json(escrows),
        Err(_) => HttpResponse::InternalServerError().json("Database error"),
    }
}
