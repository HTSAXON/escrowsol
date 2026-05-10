mod db;
mod models;
mod routes;

use actix_web::{web, App, HttpServer, HttpResponse};
use actix_cors::Cors;
use dotenvy::dotenv;
use std::env;

#[actix_web::main]
async fn main() -> std::io::Result<()> {
    dotenv().ok();
    
    // Initialize DB connection pool
    let pool = db::establish_connection().await;

    let host = env::var("HOST").unwrap_or_else(|_| "127.0.0.1".to_string());
    let port = env::var("PORT").unwrap_or_else(|_| "8080".to_string());
    let server_url = format!("{}:{}", host, port);

    println!("Starting server at {}", server_url);

    HttpServer::new(move || {
        let cors = Cors::permissive();

        App::new()
            .wrap(cors)
            .app_data(web::Data::new(pool.clone()))
            .route("/", web::get().to(|| async { HttpResponse::Ok().body("EscrowSol API") }))
            .service(
                web::scope("/api/auth")
                    .service(routes::auth::register)
                    .service(routes::auth::login)
                    .service(routes::auth::update_profile)
                    .service(routes::auth::get_profile)
                    .service(routes::auth::get_freelancers)
            )
            .service(
                web::scope("/api/escrow")
                    .service(routes::escrow::create)
                    .service(routes::escrow::get_escrow)
                    .service(routes::escrow::fund)
                    .service(routes::escrow::submit)
                    .service(routes::escrow::complete)
                    .service(routes::escrow::refund)
                    .service(routes::escrow::list_escrows)
            )
    })
    .bind(&server_url)?
    .run()
    .await
}
