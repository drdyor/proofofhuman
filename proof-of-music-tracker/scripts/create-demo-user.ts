import "dotenv/config";
import bcrypt from "bcryptjs";
import pg from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { users } from "../drizzle/schema";

async function createDemoUser() {
  const pool = new pg.Pool({
    connectionString: process.env.DATABASE_URL,
  });

  const db = drizzle(pool);

  const hashedPassword = await bcrypt.hash("proofofmusic", 10);

  try {
    const result = await db
      .insert(users)
      .values({
        email: "drdyor@gmail.com",
        password: hashedPassword,
        name: "Demo User",
        loginMethod: "email",
        role: "user",
      })
      .returning();

    console.log("✅ Demo user created successfully!");
    console.log("Email: drdyor@gmail.com");
    console.log("Password: proofofmusic");
    console.log("User ID:", result[0].id);
  } catch (error: any) {
    if (error.code === "23505") {
      // Unique constraint violation
      console.log("ℹ️  Demo user already exists");
    } else {
      console.error("❌ Error creating demo user:", error);
    }
  } finally {
    await pool.end();
  }
}

createDemoUser();
