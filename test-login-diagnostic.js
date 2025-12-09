/**
 * Login Diagnostic Script
 * Tests login flow for darikchandler@gmail.com
 * Run with: node test-login-diagnostic.js
 */

const testEmail = 'darikchandler@gmail.com';
const testPassword = 'WHtc014581#';

async function testHealthEndpoint() {
  console.log('\n🔍 Testing Health Endpoint...');
  try {
    const response = await fetch('http://localhost:3000/api/health');
    const data = await response.json();
    console.log('✅ Health check response:', JSON.stringify(data, null, 2));
    return data.checks?.database?.status === 'ok' || data.checks?.database?.status === 'warning';
  } catch (error) {
    console.error('❌ Health check failed:', error.message);
    console.log('💡 Make sure to run: vercel dev');
    return false;
  }
}

async function testUserCreation() {
  console.log('\n🔍 Testing User Creation API...');
  try {
    const response = await fetch('http://localhost:3000/api/data?type=users', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-User-Email': testEmail
      },
      body: JSON.stringify({
        email: testEmail,
        name: 'Darik Chandler',
        role: 'user',
        status: 'active'
      })
    });
    
    if (!response.ok) {
      const errorText = await response.text();
      console.error('❌ User creation failed:', response.status, errorText);
      return null;
    }
    
    const user = await response.json();
    console.log('✅ User created/found:', JSON.stringify(user, null, 2));
    return user;
  } catch (error) {
    console.error('❌ User creation error:', error.message);
    return null;
  }
}

async function testUserFetch() {
  console.log('\n🔍 Testing User Fetch API...');
  try {
    const response = await fetch('http://localhost:3000/api/data?type=users', {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'X-User-Email': testEmail
      }
    });
    
    if (!response.ok) {
      const errorText = await response.text();
      console.error('❌ User fetch failed:', response.status, errorText);
      return null;
    }
    
    const users = await response.json();
    const foundUser = users.find(u => u.email?.toLowerCase() === testEmail.toLowerCase());
    console.log('✅ Users found:', users.length);
    if (foundUser) {
      console.log('✅ Target user found:', JSON.stringify(foundUser, null, 2));
    } else {
      console.log('⚠️ Target user not found in list');
    }
    return foundUser;
  } catch (error) {
    console.error('❌ User fetch error:', error.message);
    return null;
  }
}

async function runDiagnostics() {
  console.log('🚀 Login Diagnostic Test');
  console.log('='.repeat(50));
  console.log(`Email: ${testEmail}`);
  console.log(`Password: ${testPassword.substring(0, 3)}...`);
  
  // Test 1: Health endpoint
  const dbAvailable = await testHealthEndpoint();
  
  if (!dbAvailable) {
    console.log('\n❌ Database is not available. Please check:');
    console.log('   1. Run `vercel dev` to start the API server');
    console.log('   2. Check DATABASE_URL in .env.local or Vercel environment variables');
    console.log('   3. Verify Neon database is active');
    return;
  }
  
  // Test 2: User creation
  const createdUser = await testUserCreation();
  
  // Test 3: User fetch
  const fetchedUser = await testUserFetch();
  
  console.log('\n📊 Summary:');
  console.log('='.repeat(50));
  console.log(`Database Available: ${dbAvailable ? '✅' : '❌'}`);
  console.log(`User Created: ${createdUser ? '✅' : '❌'}`);
  console.log(`User Fetched: ${fetchedUser ? '✅' : '❌'}`);
  
  if (createdUser && fetchedUser) {
    console.log('\n✅ Login should work! The user exists in the database.');
  } else {
    console.log('\n⚠️ Login may fail. Check the errors above.');
  }
}

// Run diagnostics
runDiagnostics().catch(console.error);

