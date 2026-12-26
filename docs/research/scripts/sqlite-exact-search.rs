//! Times the search of templates/rust-sqlite-vector-search.md, with random vectors.
//! Behind a table in stack/vector-search.md. Copy it to `examples/measure.rs` of a project with that template:
//!   cargo add tokio@1.55.0 --features time
//!   FILE=new.db cargo run --release --example measure 1000 5000 20000
//! Each number is the texts of one customer, and all customers are in the same file.
use std::{
    env, fs,
    time::{Duration, Instant},
};

use anyhow::Context;
use api::{
    db,
    passages::{DIMENSIONS, nearest},
};
use tokio::task::JoinSet;

/// A small generator, so that the example needs no crate.
fn vector(seed: &mut u64) -> Vec<f32> {
    let numbers: Vec<f32> = (0..DIMENSIONS)
        .map(|_| {
            *seed ^= *seed << 13;
            *seed ^= *seed >> 7;
            *seed ^= *seed << 17;
            (*seed >> 40) as f32 / (1_u64 << 24) as f32 - 0.5
        })
        .collect();
    let length = numbers.iter().map(|x| x * x).sum::<f32>().sqrt();
    numbers.iter().map(|x| x / length).collect()
}

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    let file = env::var("FILE").context("set FILE")?;
    let pool = db::connect(&format!("sqlite://{file}")).await?;
    let sizes = env::args()
        .skip(1)
        .map(|size| size.parse())
        .collect::<Result<Vec<i64>, _>>()?;
    let mut seed = 42;
    let mut transaction = pool.begin().await?;
    for n in 0..*sizes.iter().max().context("name a size")? {
        for (tenant, _) in sizes.iter().enumerate().filter(|(_, size)| n < **size) {
            let bytes: Vec<u8> = vector(&mut seed)
                .into_iter()
                .flat_map(f32::to_le_bytes)
                .collect();
            sqlx::query(
                "insert into passages (tenant_id, content, embedding) values (?, 'text ' || ?, ?)",
            )
            .bind(tenant as i64)
            .bind(n)
            .bind(bytes)
            .execute(&mut *transaction)
            .await?;
        }
    }
    transaction.commit().await?;
    for (tenant, size) in sizes.iter().enumerate() {
        let mut times = Vec::new();
        for _ in 0..21 {
            let question = vector(&mut seed);
            let start = Instant::now();
            nearest(&pool, tenant as i64, &question, 10).await?;
            times.push(start.elapsed().as_secs_f64() * 1000.0);
        }
        times.sort_by(f64::total_cmp);
        println!("{size} texts: {:.1} ms", times[10]);

        // Many people at the same time, while something else needs the database.
        const ASKED: usize = 40;
        let start = Instant::now();
        let mut searches = JoinSet::new();
        for _ in 0..ASKED {
            let (pool, question) = (pool.clone(), vector(&mut seed));
            searches.spawn(async move { nearest(&pool, tenant as i64, &question, 10).await });
        }
        let mut worst = 0.0_f64;
        while !searches.is_empty() {
            let start = Instant::now();
            sqlx::query("select 1").execute(&pool).await?;
            worst = worst.max(start.elapsed().as_secs_f64() * 1000.0);
            tokio::time::sleep(Duration::from_millis(5)).await;
            while let Some(found) = searches.try_join_next() {
                found??;
            }
        }
        println!(
            "{size} texts: {:.0} searches a second, and another query waited {worst:.1} ms at most",
            ASKED as f64 / start.elapsed().as_secs_f64()
        );
    }
    let status = fs::read_to_string("/proc/self/status")?;
    let memory = status.lines().find(|line| line.starts_with("VmHWM"));
    println!("{}", memory.context("read the memory")?);
    println!("disk {} MB", fs::metadata(&file)?.len() / 1_000_000);
    Ok(())
}
