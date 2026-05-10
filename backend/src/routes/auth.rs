use actix_web::{get, post, put, web, HttpResponse, Responder};
use crate::db::DbPool;
use crate::models::{User, NewUser};
use serde::{Deserialize, Serialize};
use bcrypt::{hash, verify, DEFAULT_COST};
use jsonwebtoken::{encode, Header, EncodingKey};
use std::env;

#[derive(Deserialize)]
pub struct RegisterData {
    name: String,
    email: String,
    password: String,
    wallet_address: Option<String>,
    role: String,
}

#[derive(Deserialize)]
pub struct UpdateProfileData {
    id: i32,
    name: String,
    wallet_address: Option<String>,
}

#[derive(Deserialize)]
pub struct LoginData {
    email: String,
    password: String,
}

#[derive(Serialize)]
struct AuthResponse {
    token: String,
    user: User,
}

#[derive(Serialize, Deserialize)]
struct Claims {
    sub: i32,
    role: String,
    exp: usize,
}

#[post("/register")]
pub async fn register(pool: web::Data<DbPool>, req: web::Json<RegisterData>) -> impl Responder {
    let hashed_password = hash(&req.password, DEFAULT_COST).unwrap();
    
    let result = sqlx::query(
        "INSERT INTO users (name, email, password, wallet_address, role) VALUES (?, ?, ?, ?, ?)"
    )
    .bind(&req.name)
    .bind(&req.email)
    .bind(&hashed_password)
    .bind(&req.wallet_address)
    .bind(&req.role)
    .execute(pool.get_ref())
    .await;

    match result {
        Ok(_) => HttpResponse::Ok().json("User registered successfully"),
        Err(_) => HttpResponse::InternalServerError().json("Failed to register user"),
    }
}

#[post("/login")]
pub async fn login(pool: web::Data<DbPool>, req: web::Json<LoginData>) -> impl Responder {
    let user = sqlx::query_as::<_, User>("SELECT * FROM users WHERE email = ?")
        .bind(&req.email)
        .fetch_optional(pool.get_ref())
        .await;

    match user {
        Ok(Some(user)) => {
        if verify(&req.password, &user.password).unwrap() {
            let expiration = chrono::Utc::now()
                .checked_add_signed(chrono::Duration::hours(24))
                .expect("valid timestamp")
                .timestamp() as usize;

            let claims = Claims {
                sub: user.id,
                role: user.role.clone(),
                exp: expiration,
            };

            let secret = env::var("JWT_SECRET").unwrap_or_else(|_| "secret".to_string());
            let token = encode(&Header::default(), &claims, &EncodingKey::from_secret(secret.as_ref())).unwrap();

            HttpResponse::Ok().json(AuthResponse { token, user })
        } else {
            HttpResponse::Unauthorized().json("Invalid password")
        }
    }
    Ok(None) => HttpResponse::NotFound().json("User not found"),
    Err(_) => HttpResponse::InternalServerError().json("Database error"),
    }
}

#[put("/profile")]
pub async fn update_profile(pool: web::Data<DbPool>, req: web::Json<UpdateProfileData>) -> impl Responder {
    let result = sqlx::query("UPDATE users SET name = ?, wallet_address = ? WHERE id = ?")
        .bind(&req.name)
        .bind(&req.wallet_address)
        .bind(req.id)
        .execute(pool.get_ref())
        .await;

    if result.is_err() {
        return HttpResponse::InternalServerError().json("Failed to update profile");
    }

    let user = sqlx::query_as::<_, User>("SELECT * FROM users WHERE id = ?")
        .bind(req.id)
        .fetch_one(pool.get_ref())
        .await;

    match user {
        Ok(user) => HttpResponse::Ok().json(user),
        Err(_) => HttpResponse::InternalServerError().json("Failed to fetch updated user"),
    }
}

#[get("/profile/{id}")]
pub async fn get_profile(pool: web::Data<DbPool>, path: web::Path<i32>) -> impl Responder {
    let id = path.into_inner();
    let user = sqlx::query_as::<_, User>("SELECT * FROM users WHERE id = ?")
        .bind(id)
        .fetch_optional(pool.get_ref())
        .await;

    match user {
        Ok(Some(user)) => HttpResponse::Ok().json(user),
        Ok(None) => HttpResponse::NotFound().json("User not found"),
        Err(_) => HttpResponse::InternalServerError().json("Database error"),
    }
}

#[get("/freelancers")]
pub async fn get_freelancers(pool: web::Data<DbPool>) -> impl Responder {
    let users = sqlx::query_as::<_, User>("SELECT * FROM users WHERE role = 'freelancer'")
        .fetch_all(pool.get_ref())
        .await;

    match users {
        Ok(users) => HttpResponse::Ok().json(users),
        Err(_) => HttpResponse::InternalServerError().json("Database error"),
    }
}
