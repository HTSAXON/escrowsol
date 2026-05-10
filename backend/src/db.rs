use sqlx::mysql::MySqlPool;
use std::env;

pub type DbPool = MySqlPool;

pub async fn establish_connection() -> DbPool {
    let database_url = env::var("DATABASE_URL").expect("DATABASE_URL must be set");
    MySqlPool::connect(&database_url)
        .await
        .expect("Failed to create pool.")
}
