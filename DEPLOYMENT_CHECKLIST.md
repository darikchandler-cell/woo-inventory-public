# 🚀 Deployment Checklist - Neon + Vercel

Complete this checklist to deploy your Woo Inventory app to production.

## ✅ Pre-Deployment

### 1. Code Quality
- [ ] Run `npm run lint` - No errors
- [ ] Run `npm run type-check` - TypeScript compiles
- [ ] Run `npm run build` - Production build succeeds
- [ ] Test locally with `npm run dev`
- [ ] Test mobile responsiveness
- [ ] Test all features:
  - [ ] Products (add, edit, delete, restore)
  - [ ] Purchase Orders (create, edit, receive)
  - [ ] Vendors (add, edit, delete)
  - [ ] Warehouses (add, edit, delete)
  - [ ] Reports (export PDF)
  - [ ] Settings (WooCommerce, SMTP, preferences)
  - [ ] Inventory adjustments
  - [ ] Low stock alerts
  - [ ] Voice feedback

### 2. Environment Variables
- [ ] Created `.env.local` for local development
- [ ] Added `.env.local` to `.gitignore`
- [ ] Documented all required env vars

### 3. Git Repository
- [ ] Code committed to Git
- [ ] Pushed to GitHub/GitLab/Bitbucket
- [ ] Repository is accessible
- [ ] `.gitignore` includes:
  ```
  node_modules/
  dist/
  .env
  .env.local
  .env.production
  .DS_Store
  ```

## 🗄️ Database Setup (Neon)

### 1. Create Neon Account
- [ ] Signed up at [neon.tech](https://neon.tech)
- [ ] Email verified

### 2. Create Database Project
- [ ] Created new project: `woo-inventory`
- [ ] Selected region (closest to users)
- [ ] Copied connection string
- [ ] Saved connection string securely

### 3. Run Schema
- [ ] Opened Neon SQL Editor
- [ ] Copied `/database/schema.sql`
- [ ] Executed schema successfully
- [ ] Verified tables created:
  ```sql
  SELECT table_name FROM information_schema.tables 
  WHERE table_schema = 'public';
  ```
- [ ] Should see:
  - users
  - products
  - purchase_orders
  - vendors
  - warehouses
  - inventory_adjustments
  - sales_data
  - user_settings

### 4. Test Connection
- [ ] Tested connection from local machine
- [ ] Connection string works
- [ ] SSL enabled (`?sslmode=require`)

## ☁️ Vercel Deployment

### 1. Create Vercel Account
- [ ] Signed up at [vercel.com](https://vercel.com)
- [ ] Connected GitHub/GitLab/Bitbucket

### 2. Import Project
- [ ] Clicked "New Project"
- [ ] Selected your Git repository
- [ ] Configured build settings:
  - **Framework**: Vite
  - **Build Command**: `npm run build`
  - **Output Directory**: `dist`
  - **Install Command**: `npm install`

### 3. Add Environment Variables
- [ ] Added `VITE_DATABASE_URL`:
  ```
  postgresql://user:password@host/database?sslmode=requireser:password@host/database?sslmode=requireser:pass@ep-xxx.neon.tech/db?sslmode=require
  ```
- [ ] Added `VITE_API_URL`:
  ```
  /api
  ```
- [ ] Set for all environments: Production, Preview, Development

### 4. Deploy
- [ ] Clicked "Deploy"
- [ ] Waited for deployment to complete
- [ ] Deployment succeeded ✅

### 5. Test Deployment
- [ ] Visited app URL: `https://your-app.vercel.app`
- [ ] App loads successfully
- [ ] No console errors
- [ ] Tested API health: `https://your-app.vercel.app/api/health`
- [ ] Should return:
  ```json
  {
    "status": "ok",
    "message": "WooCommerce Proxy API is running",
    "platform": "Vercel Serverless",
    "database": "Neon PostgreSQL"
  }
  ```

## 🧪 Post-Deployment Testing

### 1. Core Features
- [ ] Login/authentication works
- [ ] Dashboard loads with demo data
- [ ] Products page shows products
- [ ] Can add new product
- [ ] Can edit product
- [ ] Can delete product (soft delete)
- [ ] Can restore deleted product
- [ ] Purchase Orders page works
- [ ] Can create new PO
- [ ] Can receive PO (updates inventory)
- [ ] Email notification works (if SMTP configured)

### 2. Mobile Testing
- [ ] Open on mobile device
- [ ] Responsive layout works
- [ ] Bottom sheet menu works
- [ ] Touch interactions work
- [ ] Hamburger menu works
- [ ] Forms are usable on mobile

### 3. Performance
- [ ] Page load time < 3 seconds
- [ ] No layout shift (CLS)
- [ ] Interactive within 5 seconds
- [ ] Images load properly
- [ ] No memory leaks

### 4. API Endpoints
Test all API endpoints:

```bash
# Health check
curl https://your-app.vercel.app/api/health

# WooCommerce test (requires credentials)
curl -X POST https://your-app.vercel.app/api/woocommerce-test \
  -H "Content-Type: application/json" \
  -d '{
    "storeUrl": "https://yourstore.com",
    "consumerKey": "ck_xxx",
    "consumerSecret": "cs_xxx"
  }'

# WooCommerce proxy (requires credentials)
curl -X POST https://your-app.vercel.app/api/woocommerce-proxy \
  -H "Content-Type: application/json" \
  -d '{
    "storeUrl": "https://yourstore.com",
    "consumerKey": "ck_xxx",
    "consumerSecret": "cs_xxx",
    "endpoint": "/products",
    "method": "GET"
  }'
```

- [ ] All API endpoints return expected responses
- [ ] Error handling works correctly

## 🔐 Security Checklist

### 1. Secrets Management
- [ ] No secrets in Git repository
- [ ] No secrets in client-side code
- [ ] All secrets in Vercel environment variables
- [ ] Connection strings not exposed in frontend

### 2. Database Security
- [ ] Database requires SSL (`?sslmode=require`)
- [ ] Strong database password (20+ characters)
- [ ] No default credentials
- [ ] Row Level Security enabled (optional)

### 3. API Security
- [ ] CORS properly configured
- [ ] Rate limiting considered (Vercel has built-in DDoS protection)
- [ ] Input validation on all endpoints
- [ ] SQL injection prevention (using parameterized queries)

### 4. Frontend Security
- [ ] No `eval()` or `Function()` usage
- [ ] XSS prevention (React does this by default)
- [ ] CSRF tokens (if using forms)
- [ ] Secure cookies (if using auth)

## 📊 Monitoring Setup

### 1. Vercel Analytics (Optional)
- [ ] Enabled Vercel Analytics
- [ ] Reviewed performance metrics
- [ ] Set up Core Web Vitals monitoring

### 2. Error Tracking
- [ ] Set up error boundary (already in code)
- [ ] Consider Sentry/Rollbar for production errors
- [ ] Monitor Vercel function logs

### 3. Database Monitoring
- [ ] Check Neon usage dashboard
- [ ] Set up alerts for:
  - [ ] Storage usage (approaching 0.5 GB)
  - [ ] Compute hours (approaching 100 hrs/month)
  - [ ] Connection errors

### 4. Uptime Monitoring
- [ ] Consider UptimeRobot or similar
- [ ] Monitor `/api/health` endpoint
- [ ] Set up alerts for downtime

## 🎯 Custom Domain (Optional)

### 1. Purchase Domain
- [ ] Bought domain from registrar (Namecheap, GoDaddy, etc.)

### 2. Configure DNS
- [ ] Added domain to Vercel
- [ ] Updated DNS records:
  ```
  Type: A
  Name: @
  Value: 76.76.21.21

  Type: CNAME
  Name: www
  Value: cname.vercel-dns.com
  ```
- [ ] Waited for DNS propagation (up to 48 hours)

### 3. SSL Certificate
- [ ] Vercel automatically provisions SSL
- [ ] Verified HTTPS works
- [ ] Forced HTTPS redirect enabled

### 4. Test Custom Domain
- [ ] Visited `https://yourdomain.com`
- [ ] App loads correctly
- [ ] SSL certificate valid
- [ ] No mixed content warnings

## 🚀 Go Live!

### Final Checks
- [ ] All features tested and working
- [ ] No console errors
- [ ] Mobile responsive
- [ ] Performance acceptable
- [ ] Security measures in place
- [ ] Monitoring configured
- [ ] Documentation updated
- [ ] Team trained on using the app

### Launch
- [ ] Announced to users
- [ ] User onboarding materials ready
- [ ] Support channel established
- [ ] Feedback mechanism in place

## 📝 Post-Launch

### Week 1
- [ ] Monitor error logs daily
- [ ] Check database usage
- [ ] Verify API response times
- [ ] Collect user feedback
- [ ] Fix critical bugs immediately

### Week 2-4
- [ ] Review analytics
- [ ] Optimize slow pages
- [ ] Address user feature requests
- [ ] Update documentation based on feedback

### Monthly
- [ ] Review Neon usage (ensure under free tier)
- [ ] Review Vercel usage
- [ ] Security audit
- [ ] Performance optimization
- [ ] Feature planning

## 🎊 Deployment Complete!

Congratulations! Your Woo Inventory app is now live on:

- ✅ **Frontend**: Vercel (Free)
- ✅ **API**: Vercel Serverless Functions (Free)
- ✅ **Database**: Neon PostgreSQL (Free)

**Total Cost: $0/month** 🎉

---

## 📞 Support

If you run into issues:

1. Check [TROUBLESHOOTING.md](./TROUBLESHOOTING.md)
2. Review [NEON_SETUP.md](./NEON_SETUP.md)
3. Check Vercel deployment logs
4. Review Neon database logs
5. Open an issue on GitHub

## 📚 Next Steps

- [ ] Set up continuous deployment (auto-deploy on Git push)
- [ ] Configure staging environment
- [ ] Set up automated testing (Jest, Playwright)
- [ ] Implement user authentication
- [ ] Add more features based on feedback
- [ ] Consider upgrading to Pro if you hit free tier limits

Enjoy your new inventory management system! 🚀
