// `sqlx::migrate!` embeds the files in `migrations/` at compile time, but cargo does not know about that folder: adding
// a migration without changing any `.rs` file leaves an old build without the new table
// (docs/stack/known-issues.md S3).
fn main() {
    println!("cargo:rerun-if-changed=migrations");
}
