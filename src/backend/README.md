# 🔧 WooCommerce Proxy Server

This backend proxy server handles WooCommerce API calls to bypass CORS (Cross-Origin Resource Sharing) restrictions.

## Why Do We Need This?

Browsers block direct API calls from your frontend to WooCommerce due to CORS security policies. This proxy server:
- ✅ Accepts requests from your frontend
- ✅ Makes WooCommerce API calls on your behalf
- ✅ Returns the data to your frontend
- ✅ Bypasses CORS restrictions

## Quick Start

### 1. Install Dependencies

```bash
cd backend
npm install
```

### 2. Configure Environment

Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

Edit `.env`:
```
PORT=3001
ALLOWED_ORIGINS=http://localhost:5173
```

### 3. Start the Server

```bash
npm start
```

Or for development with auto-reload:

```bash
npm run dev
```

### 4. Verify It's Running

Visit: http://localhost:3001/health

You should see:
```json
{
  "status": "ok",
  "message": "WooCommerce Proxy Server is running"
}
```

## Testing & Diagnostics

### Quick Status Check

**From project root:**
```bash
# Visual status dashboard (auto-refresh)
open VISUAL_STATUS.html         # Mac
start VISUAL_STATUS.html        # Windows

# Command-line status
node check-status.js

# Just test backend
curl http://localhost:3001/health
```

### Visual Test Tool (Recommended)

Open `backend/test.html` in your browser for an easy-to-use test interface:

```bash
# Mac/Linux
open backend/test.html

# Windows
start backend/test.html

# Or drag test.html into your browser
```

Features:
- ✅ Test backend health
- ✅ Test WooCommerce connection  
- ✅ Fetch sample products
- ✅ Visual feedback and error messages

### From Frontend

The frontend will automatically use this proxy when making WooCommerce API calls.

**Example request:**

```javascript
const response = await fetch('http://localhost:3001/api/woocommerce-proxy', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    storeUrl: 'https://yourstore.com',
    consumerKey: 'ck_...',
    consumerSecret: 'cs_...',
    endpoint: '/products?per_page=100&page=1',
    method: 'GET'
  })
});

const data = await response.json();
console.log(data.products);
```

## API Endpoints

### `GET /health`
Health check endpoint.

**Response:**
```json
{
  "status": "ok",
  "message": "WooCommerce Proxy Server is running",
  "timestamp": "2024-01-01T12:00:00.000Z"
}
```

### `POST /api/woocommerce-proxy`
Main proxy endpoint for WooCommerce API calls.

**Request Body:**
```json
{
  "storeUrl": "https://yourstore.com",
  "consumerKey": "ck_...",
  "consumerSecret": "cs_...",
  "endpoint": "/products",
  "method": "GET",
  "data": {}
}
```

**Response:**
```json
{
  "success": true,
  "products": [...],
  "totalPages": 5,
  "totalItems": 123,
  "status": 200
}
```

### `POST /api/woocommerce-test`
Test WooCommerce credentials without fetching products.

**Request Body:**
```json
{
  "storeUrl": "https://yourstore.com",
  "consumerKey": "ck_...",
  "consumerSecret": "cs_..."
}
```

**Response:**
```json
{
  "success": true,
  "message": "Connection successful!",
  "storeInfo": {
    "environment": {...},
    "database": {...}
  }
}
```

## Deployment

### Deploy to Heroku

```bash
# Login to Heroku
heroku login

# Create app
heroku create woo-inventory-proxy

# Set environment variables
heroku config:set ALLOWED_ORIGINS=https://yourdomain.com

# Deploy
git push heroku main

# Check logs
heroku logs --tail
```

### Deploy to AWS Elastic Beanstalk

```bash
# Initialize EB
eb init -p node.js woo-inventory-proxy

# Create environment
eb create production

# Deploy
eb deploy

# Open app
eb open
```

### Deploy with Docker

```bash
# Build image
docker build -t woo-proxy .

# Run container
docker run -p 3001:3001 -e ALLOWED_ORIGINS=http://localhost:5173 woo-proxy
```

**Dockerfile:**
```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install --production
COPY . .
EXPOSE 3001
CMD ["node", "server.js"]
```

## Security

### CORS Configuration

The proxy only allows requests from origins specified in `ALLOWED_ORIGINS` environment variable.

**Production example:**
```
ALLOWED_ORIGINS=https://yourdomain.com,https://www.yourdomain.com
```

### Credentials

Never commit credentials to Git:
- ❌ Don't put WooCommerce keys in code
- ✅ Frontend sends credentials per request
- ✅ Backend doesn't store credentials

### Rate Limiting (Optional)

Add rate limiting to prevent abuse:

```bash
npm install express-rate-limit
```

```javascript
const rateLimit = require('express-rate-limit');

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100 // limit each IP to 100 requests per windowMs
});

app.use('/api/', limiter);
```

## Troubleshooting

### Port Already in Use

Change the port in `.env`:
```
PORT=3002
```

### CORS Errors

Make sure frontend URL is in `ALLOWED_ORIGINS`:
```
ALLOWED_ORIGINS=http://localhost:5173,https://yourdomain.com
```

### Connection Refused

- ✅ Check WooCommerce store URL is correct
- ✅ Verify store has HTTPS
- ✅ Ensure WooCommerce REST API is enabled

### Authentication Errors

- ✅ Verify Consumer Key and Consumer Secret
- ✅ Check WooCommerce API user has permissions
- ✅ Ensure API keys are for correct store

## Monitoring

### Logs

The server logs all requests:
```
2024-01-01T12:00:00.000Z - POST /api/woocommerce-proxy
📡 Proxying GET request to: https://yourstore.com/products
✅ Success: 200 - 50 items (5 pages)
```

### Health Checks

Set up monitoring to ping `/health` endpoint every 5 minutes.

## Performance

### Caching (Optional)

Add caching to reduce WooCommerce API calls:

```bash
npm install node-cache
```

```javascript
const NodeCache = require('node-cache');
const cache = new NodeCache({ stdTTL: 600 }); // 10 minutes

// Check cache before making request
const cacheKey = `${storeUrl}${endpoint}`;
const cached = cache.get(cacheKey);
if (cached) return res.json(cached);

// ... make request ...

// Store in cache
cache.set(cacheKey, responseData);
```

## Support

For issues with:
- **This proxy server:** Check logs and environment variables
- **WooCommerce API:** See [WooCommerce REST API Docs](https://woocommerce.github.io/woocommerce-rest-api-docs/)
- **CORS issues:** See `/WOOCOMMERCE_CORS_SOLUTION.md`

---

**Proxy server is ready! Start it and your WooCommerce integration will work perfectly.** 🚀
