import "dotenv/config";

async function testLogin() {
  const baseUrl = "http://localhost:3001";

  console.log("🧪 Testing Login Flow...\n");

  // Test 1: Check if server is accessible
  console.log("1️⃣  Testing server accessibility...");
  try {
    const response = await fetch(baseUrl);
    console.log(`   ✅ Server accessible: ${response.status} ${response.statusText}`);
  } catch (error) {
    console.log(`   ❌ Server not accessible: ${error}`);
    return;
  }

  // Test 2: Test login endpoint (using batch format with superjson)
  console.log("\n2️⃣  Testing login endpoint...");
  try {
    const response = await fetch(`${baseUrl}/api/trpc/auth.login?batch=1`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        "0": {
          json: {
            email: "drdyor@gmail.com",
            password: "proofofmusic",
          },
        },
      }),
    });

    const cookies = response.headers.get("set-cookie");
    const data = await response.json();

    console.log(`   Status: ${response.status} ${response.statusText}`);
    console.log(`   Cookies set: ${cookies ? "Yes" : "No"}`);

    if (response.ok) {
      console.log(`   ✅ Login successful!`);
      console.log(`   User: ${JSON.stringify(data[0]?.result?.data?.json?.user, null, 2)}`);

      // Test 3: Test authenticated request
      console.log("\n3️⃣  Testing authenticated request...");
      const meResponse = await fetch(`${baseUrl}/api/trpc/auth.me`, {
        headers: {
          Cookie: cookies || "",
        },
      });

      const meData = await meResponse.json();
      console.log(`   Status: ${meResponse.status}`);

      if (meResponse.ok) {
        console.log(`   ✅ Authentication working!`);
        console.log(`   Current user: ${JSON.stringify(meData[0]?.result?.data?.json, null, 2)}`);
      } else {
        console.log(`   ❌ Authentication failed`);
        console.log(`   Response: ${JSON.stringify(meData, null, 2)}`);
      }
    } else {
      console.log(`   ❌ Login failed`);
      console.log(`   Response: ${JSON.stringify(data, null, 2)}`);
    }
  } catch (error) {
    console.log(`   ❌ Login test failed: ${error}`);
  }

  console.log("\n✨ Test complete!");
}

testLogin().catch(console.error);
