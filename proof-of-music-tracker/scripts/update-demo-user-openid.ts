import "dotenv/config";
import pg from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { users } from "../drizzle/schema";
import { eq } from "drizzle-orm";

async function updateDemoUserOpenId() {
  const pool = new pg.Pool({
    connectionString: process.env.DATABASE_URL,
  });

  const db = drizzle(pool);

  try {
    // Get demo user
    const result = await db.select().from(users).where(eq(users.email, "drdyor@gmail.com")).limit(1);

    if (result.length === 0) {
      console.log("❌ Demo user not found");
      await pool.end();
      return;
    }

    const user = result[0];
    const openId = `email:${user.id}`;

    // Update openId
    await db.update(users)
      .set({ openId })
      .where(eq(users.id, user.id));

    console.log("✅ Demo user openId updated successfully!");
    console.log(`Email: drdyor@gmail.com`);
    console.log(`Password: proofofmusic`);
    console.log(`OpenId: ${openId}`);
  } catch (error: any) {
    console.error("❌ Error updating demo user:", error);
  } finally {
    await pool.end();
  }
}

updateDemoUserOpenId();
