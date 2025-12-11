/**
 * Test script to diagnose user creation API endpoint
 * Tests the /api/data?type=users endpoint with various email sources
 */

const testEmail = 'darikchandler@gmail.com';
const apiUrl = process.env.API_URL || 'https://inv.backyardlandscapesupply.com';

async function testUserCreationWithHeader() {
  console.log('\n🔍 Test 1: User creation with X-User-Email header');
  try {
    const response = await fetch(`${apiUrl}/api/data?type=users`, {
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
    
    console.log('Status:', response.status);
    const text = await response.text();
    console.log('Response:', text);
    
    if (response.ok) {
      console.log('✅ SUCCESS: User creation with header worked');
      return true;
    } else {
      console.log('❌ FAILED: User creation with header failed');
      return false;
    }
  } catch (error) {
    console.error('❌ Error:', error.message);
    return false;
  }
}

async function testUserCreationWithBodyEmail() {
  console.log('\n🔍 Test 2: User creation with email in body only (no header)');
  try {
    const response = await fetch(`${apiUrl}/api/data?type=users`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
        // NO X-User-Email header - testing special case
      },
      body: JSON.stringify({
        email: testEmail,
        name: 'Darik Chandler',
        role: 'user',
        status: 'active',
        userEmail: testEmail // Also include as userEmail
      })
    });
    
    console.log('Status:', response.status);
    const text = await response.text();
    console.log('Response:', text);
    
    if (response.ok) {
      console.log('✅ SUCCESS: User creation with body email worked (special case)');
      return true;
    } else {
      console.log('❌ FAILED: User creation with body email failed');
      return false;
    }
  } catch (error) {
    console.error('❌ Error:', error.message);
    return false;
  }
}

async function testUserCreationWithQueryParam() {
  console.log('\n🔍 Test 3: User creation with email in query parameter');
  try {
    const response = await fetch(`${apiUrl}/api/data?type=users&userEmail=${encodeURIComponent(testEmail)}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        email: testEmail,
        name: 'Darik Chandler',
        role: 'user',
        status: 'active'
      })
    });
    
    console.log('Status:', response.status);
    const text = await response.text();
    console.log('Response:', text);
    
    if (response.ok) {
      console.log('✅ SUCCESS: User creation with query param worked');
      return true;
    } else {
      console.log('❌ FAILED: User creation with query param failed');
      return false;
    }
  } catch (error) {
    console.error('❌ Error:', error.message);
    return false;
  }
}

async function testUserCreationAllMethods() {
  console.log('\n🔍 Test 4: User creation with ALL methods (header + body + query)');
  try {
    const response = await fetch(`${apiUrl}/api/data?type=users&userEmail=${encodeURIComponent(testEmail)}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-User-Email': testEmail
      },
      body: JSON.stringify({
        email: testEmail,
        name: 'Darik Chandler',
        role: 'user',
        status: 'active',
        userEmail: testEmail
      })
    });
    
    console.log('Status:', response.status);
    const text = await response.text();
    console.log('Response:', text);
    
    if (response.ok) {
      console.log('✅ SUCCESS: User creation with all methods worked');
      return true;
    } else {
      console.log('❌ FAILED: User creation with all methods failed');
      return false;
    }
  } catch (error) {
    console.error('❌ Error:', error.message);
    return false;
  }
}

async function runAllTests() {
  console.log('🚀 Testing User Creation API Endpoint');
  console.log('API URL:', apiUrl);
  console.log('Test Email:', testEmail);
  console.log('='.repeat(60));
  
  const results = {
    withHeader: await testUserCreationWithHeader(),
    withBodyEmail: await testUserCreationWithBodyEmail(),
    withQueryParam: await testUserCreationWithQueryParam(),
    withAllMethods: await testUserCreationAllMethods()
  };
  
  console.log('\n' + '='.repeat(60));
  console.log('📊 Test Results Summary:');
  console.log('  Header only:', results.withHeader ? '✅ PASS' : '❌ FAIL');
  console.log('  Body email only:', results.withBodyEmail ? '✅ PASS' : '❌ FAIL');
  console.log('  Query param only:', results.withQueryParam ? '✅ PASS' : '❌ FAIL');
  console.log('  All methods:', results.withAllMethods ? '✅ PASS' : '❌ FAIL');
  
  const allPassed = Object.values(results).every(r => r === true);
  if (allPassed) {
    console.log('\n✅ All tests passed!');
  } else {
    console.log('\n❌ Some tests failed - check the logs above');
    console.log('\n💡 Next steps:');
    console.log('  1. Check Vercel function logs for detailed error messages');
    console.log('  2. Verify the code is deployed to production');
    console.log('  3. Check if the API endpoint is receiving the requests');
  }
  
  return allPassed;
}

// Run tests
runAllTests().catch(console.error);

