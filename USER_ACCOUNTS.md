# 👥 User Accounts & Fresh Start

**How user accounts work in Woo Inventory**

---

## 🎯 How It Works

### Each User Gets a Fresh Account

When you create a new account, **you start with a completely fresh, empty account**. This means:

✅ **User A** logs in → Sees empty account with app tour  
✅ **User A** creates products → Their products are saved  
✅ **User B** creates account → Gets **fresh empty account** (not User A's data)  
✅ **User A** logs back in → Sees **their own data**  
✅ **User C** logs in → Gets **fresh empty account**

---

## 🔐 Demo Accounts

### Default Admin Account
```
Email: admin@wooinventory.com
Password: Demo123!
```

### Create Your Own Account
1. Click **"Sign up"** on login page
2. Enter your name, email, and password
3. Click **"Create Account"**
4. Sign in with your new credentials
5. ✅ You'll start with a fresh, empty account!
6. ✅ Interactive app tour will guide you through the features

---

## 🎓 Interactive App Tour

### First-Time User Experience

New users get an **interactive guided tour** that highlights:
- ✅ **Dashboard** - Overview of inventory and metrics
- ✅ **Products** - Manage your product catalog
- ✅ **Purchase Orders** - Create and track POs
- ✅ **Vendors** - Supplier management
- ✅ **Reports** - Analytics and insights
- ✅ **Settings** - Configuration and integrations

**Tour Features:**
- 🎯 Step-by-step walkthrough
- 💡 Helpful tips for each section
- ⏭️ Skip anytime
- 🔄 Only shows once (on first login)

---

## 🔄 User Switching Logic

### How It Detects User Switching

The app automatically detects when a different user logs in:

```typescript
// Stored in localStorage:
lastLoggedUserEmail = "user1@example.com"

// User 2 logs in:
newUserEmail = "user2@example.com"

// Detection:
if (lastLoggedUserEmail !== newUserEmail) {
  // NEW USER!
  // Clear old data, load fresh demo data
  resetDataForNewUser();
}
```

### What Data is Isolated?

Each user account has completely isolated data:

**Isolated Per User:**
- ✅ Products
- ✅ Purchase Orders  
- ✅ Vendors
- ✅ Warehouses
- ✅ Inventory Adjustments
- ✅ Historical data
- ✅ App Settings (WooCommerce config, email config)

**Nothing is Shared Between Users**

---

## 💾 Data Storage

### Where is Data Stored?

**Demo Mode (Default):**
- Data stored in **browser localStorage**
- Separate data per user email
- Max ~10MB storage
- Persists between sessions

**Production Mode (Optional):**
- Connect to **Neon database**
- Unlimited storage
- Shared across devices
- Multi-user support

---

## 🔄 Data Lifecycle

### Scenario 1: First-Time User

```
1. User creates account (john@example.com)
2. App detects: New user
3. Loads: Empty account
4. Shows: Interactive app tour
5. User sees: Clean slate, ready to add data
```

### Scenario 2: Returning User

```
1. John logs in again (john@example.com)
2. App detects: Same user as before
3. Loads: John's saved data
4. User sees: Their own products/POs
5. Tour does NOT show (already completed)
```

### Scenario 3: Different User

```
1. Sarah creates account (sarah@example.com)
2. App detects: New user
3. Loads: Fresh empty account (separate from John's)
4. Shows: Interactive app tour
5. Sarah sees: Clean slate, no previous data
```

### Scenario 4: Switching Between Users

```
1. John logs in → Sees his data
2. John logs out
3. Sarah logs in → Sees her data
4. Sarah logs out
5. John logs in → Sees his data again
```

---

## 🎨 Customization

### Keep Your Data

Once you add data:
- ✅ Your changes are saved
- ✅ Data persists between sessions
- ✅ Each user's data is completely isolated

### Restart the App Tour

To see the app tour again:
1. Go to **Settings**
2. Click **"Help"** tab
3. Click **"Restart App Tour"**
4. ✅ Page will refresh and show the tour

---

## 🚀 Production Setup

### Multi-User Support (Database)

For production with multiple users:

1. **Setup Neon Database**
   ```bash
   # See NEON_SETUP.md
   ```

2. **Update Code** (in `DataContext.tsx`)
   ```typescript
   // Replace localStorage calls with database calls
   const products = await sql`SELECT * FROM products WHERE user_id = ${userId}`;
   ```

3. **Benefits:**
   - ✅ True multi-user support
   - ✅ Data shared across devices
   - ✅ Unlimited storage
   - ✅ Better performance
   - ✅ Automatic backups

### Authentication (AWS Cognito)

For production authentication:

1. **Setup AWS Cognito**
2. **Replace Demo Auth** (in `App.tsx`)
   ```typescript
   // Replace hardcoded check with:
   import { Auth } from '@aws-amplify/auth';
   const user = await Auth.signIn(email, password);
   ```

3. **Benefits:**
   - ✅ Secure password hashing
   - ✅ Password reset
   - ✅ Email verification
   - ✅ MFA support
   - ✅ Social login

---

## 📝 Examples

### Example 1: Team Using Demo

**Company with 3 employees:**
- Alex (admin@company.com) - Sees their data
- Beth (beth@company.com) - Sees their data  
- Chris (chris@company.com) - Sees their data

**Each person:**
- ✅ Starts with a fresh, empty account
- ✅ Can add and modify their own data
- ✅ Data persists between sessions
- ✅ Can restart the app tour anytime

### Example 2: Testing Features

**Tester wants to try app:**
1. Create account → Fresh empty account + tour
2. Add test products → Works
3. Test purchase orders → Works
4. Data is saved → Persists
5. Switch users → Separate data

### Example 3: Development

**Developer testing:**
1. Login as User A → Add products
2. Logout
3. Login as User B → Fresh empty account
4. Test features → Works
5. Login as User A → Original data intact

---

## ⚠️ Important Notes

### LocalStorage Limitations

**Browser-Specific:**
- Data is stored **per browser**
- Different browsers = different data
- Incognito mode = separate data
- Clearing browser data = lost data

**Storage Limits:**
- Max ~10MB per domain
- Large datasets may hit limits
- App shows warning at 5MB

**Not for Production:**
- ❌ Can't share data between devices
- ❌ Can't share data between users on different computers
- ❌ Data lost if browser cache cleared
- ✅ Use database (Neon) for production

### Privacy

**Demo Mode:**
- Data stored **locally** in browser
- **Not sent** to any server
- **Not visible** to other users
- **Private** to your browser

**Production Mode:**
- Data stored in **your Neon database**
- Encrypted in transit (SSL)
- Encrypted at rest
- You control access

---

## 🔒 Security

### Demo Credentials

**⚠️ Demo accounts are NOT secure:**
- Hardcoded password
- No encryption
- For testing only
- **Don't use for real data**

### Production Credentials

**✅ Use AWS Cognito for:**
- Secure password hashing (bcrypt)
- Encrypted storage
- Password policies
- Account recovery
- MFA support

---

## 🛠️ Troubleshooting

### "I see someone else's data!"

**Solution:**
```
1. Log out completely
2. Clear browser localStorage:
   - Open DevTools (F12)
   - Go to Application > Local Storage
   - Delete all inventory_* keys
3. Log back in
4. ✅ Fresh demo data loads
```

### "My data disappeared!"

**Reasons:**
- Browser cache cleared
- Switched browsers
- Incognito mode
- Different device

**Solution:**
```
1. Log back in with your email
2. If same email + same browser → Your data should be there
3. If different browser/device → Data is browser-specific
4. Use database (Neon) for cross-device access
```

### "Can't see the tour again"

**Solution:**
```
Settings → Help → Restart App Tour
```

---

## 📚 Related Documentation

- `README.md` - Main documentation
- `NEON_SETUP.md` - Database setup
- `DEPLOYMENT_CHECKLIST.md` - Production deployment
- `FILE_STRUCTURE.md` - Code organization

---

## ✅ Summary

### ✅ **YES, Each New Account Starts Fresh**

**How:**
1. User creates account or logs in
2. App loads their isolated data
3. New users → Empty account + app tour
4. Returning users → Their saved data
5. Each user has completely separate data

**Benefits:**
- ✅ Every user gets clean start
- ✅ Complete data isolation
- ✅ Interactive tour for new users
- ✅ Data persists between sessions
- ✅ Works offline

**Limitations:**
- ⚠️ Data is browser-specific
- ⚠️ Not suitable for production
- ⚠️ Use database for real deployment

---

**Demo Mode** = Perfect for testing & learning  
**Production Mode** = Use Neon database + AWS Cognito  

**Ready to deploy?** See `DEPLOYMENT_CHECKLIST.md`
