/**
 * WooCommerce Proxy Server
 * 
 * This backend proxy handles WooCommerce API calls to bypass CORS restrictions.
 * 
 * Installation:
 *   npm install express cors axios dotenv
 * 
 * Usage:
 *   node backend/server.js
 * 
 * Environment Variables:
 *   PORT=3001
 *   ALLOWED_ORIGINS=http://localhost:5173,https://yourdomain.com
 */

const express = require('express');
const cors = require('cors');
const axios = require('axios');
const { SESClient, SendEmailCommand, SendRawEmailCommand } = require('@aws-sdk/client-ses');
require('dotenv').config();

const app = express();

// CORS configuration - Allow frontend to access this API
app.use(cors({
  origin: process.env.ALLOWED_ORIGINS?.split(',') || [
    'http://localhost:5173',
    'http://localhost:3000',
    'http://localhost:5174'
  ],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS']
}));

app.use(express.json());

// Logging middleware
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
  next();
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    message: 'WooCommerce Proxy Server is running',
    timestamp: new Date().toISOString()
  });
});

// Main WooCommerce proxy endpoint
app.post('/api/woocommerce-proxy', async (req, res) => {
  try {
    const { storeUrl, consumerKey, consumerSecret, endpoint, method = 'GET', data } = req.body;
    
    // Validate required parameters
    if (!storeUrl || !consumerKey || !consumerSecret || !endpoint) {
      return res.status(400).json({ 
        error: 'Missing required parameters',
        required: ['storeUrl', 'consumerKey', 'consumerSecret', 'endpoint']
      });
    }
    
    console.log(`📡 Proxying ${method} request to: ${storeUrl}${endpoint}`);
    
    // Create Basic Authentication header
    const auth = Buffer.from(`${consumerKey}:${consumerSecret}`).toString('base64');
    
    // Make request to WooCommerce API
    const response = await axios({
      method: method.toUpperCase(),
      url: `${storeUrl}/wp-json/wc/v3${endpoint}`,
      headers: {
        'Authorization': `Basic ${auth}`,
        'Content-Type': 'application/json',
        'User-Agent': 'Woo-Inventory-Proxy/1.0'
      },
      data,
      timeout: 30000, // 30 second timeout
      validateStatus: () => true // Don't throw on any status code
    });
    
    // Extract pagination info from headers
    const totalPages = parseInt(response.headers['x-wp-totalpages'] || '1', 10);
    const totalItems = parseInt(response.headers['x-wp-total'] || '0', 10);
    
    console.log(`Success: ${response.status} - ${totalItems} items (${totalPages} pages)`);
    
    // Determine if this is a product or order request based on endpoint
    const isProductRequest = endpoint.includes('/products');
    const isOrderRequest = endpoint.includes('/orders');
    
    // Build response object
    const responseData = {
      success: response.status >= 200 && response.status < 300,
      totalPages,
      totalItems,
      status: response.status
    };
    
    // Add data with appropriate key based on endpoint
    if (isProductRequest) {
      responseData.products = response.data;
    } else if (isOrderRequest) {
      responseData.orders = response.data;
    } else {
      // Generic data field for other endpoints
      responseData.data = response.data;
    }
    
    // Forward the response with additional metadata
    res.status(response.status).json(responseData);
    
  } catch (error) {
    console.error('Proxy error:', error.message);
    console.error('Error details:', {
      code: error.code,
      status: error.response?.status,
      statusText: error.response?.statusText
    });
    
    // Determine error type and provide helpful message
    let errorMessage = 'Proxy request failed';
    let statusCode = 500;
    
    if (error.code === 'ECONNREFUSED') {
      errorMessage = 'Cannot connect to WooCommerce store. Check that your store URL is correct and accessible.';
      statusCode = 503;
    } else if (error.code === 'ETIMEDOUT' || error.code === 'ECONNABORTED') {
      errorMessage = 'Request timeout. WooCommerce store took too long to respond (>30s).';
      statusCode = 504;
    } else if (error.code === 'ENOTFOUND') {
      errorMessage = 'Store URL not found. Verify your WooCommerce store URL is correct.';
      statusCode = 404;
    } else if (error.response) {
      // WooCommerce returned an error
      statusCode = error.response.status;
      
      if (statusCode === 401) {
        errorMessage = 'Authentication failed. Check your Consumer Key and Consumer Secret.';
      } else if (statusCode === 403) {
        errorMessage = 'Access forbidden. Check your API key permissions in WooCommerce.';
      } else if (statusCode === 404) {
        errorMessage = 'WooCommerce endpoint not found. Verify WooCommerce is installed and REST API is enabled.';
      } else {
        errorMessage = error.response.data?.message || error.response.statusText || error.message;
      }
    }
    
    res.status(statusCode).json({
      success: false,
      error: errorMessage,
      message: error.message,
      code: error.code,
      status: error.response?.status,
      details: error.response?.data
    });
  }
});

// Test endpoint to verify credentials without fetching products
app.post('/api/woocommerce-test', async (req, res) => {
  try {
    const { storeUrl, consumerKey, consumerSecret } = req.body;
    
    if (!storeUrl || !consumerKey || !consumerSecret) {
      return res.status(400).json({ error: 'Missing required parameters' });
    }
    
    const auth = Buffer.from(`${consumerKey}:${consumerSecret}`).toString('base64');
    
    // Test with a simple system status call
    const response = await axios({
      method: 'GET',
      url: `${storeUrl}/wp-json/wc/v3/system_status`,
      headers: {
        'Authorization': `Basic ${auth}`,
        'Content-Type': 'application/json'
      },
      timeout: 10000,
      validateStatus: () => true // Don't throw on any status code, we'll check it manually
    });
    
    // Only mark as successful if status is 200-299
    if (response.status >= 200 && response.status < 300) {
      return res.status(200).json({
        success: true,
        message: 'Connection successful!',
        storeInfo: {
          environment: response.data.environment,
          database: response.data.database
        }
      });
    } else {
      // Non-2xx status means connection failed
      return res.status(response.status || 500).json({
        success: false,
        error: 'Connection test failed',
        message: response.data?.message || response.statusText || `HTTP ${response.status} error`,
        status: response.status
      });
    }
    
  } catch (error) {
    res.status(error.response?.status || 500).json({
      success: false,
      error: 'Connection test failed',
      message: error.message
    });
  }
});

// Email sending endpoint
app.post('/api/send-email', async (req, res) => {
  try {
    const { config, emailData } = req.body;
    
    // Validate required parameters
    if (!config || !emailData) {
      return res.status(400).json({ 
        error: 'Missing required parameters',
        required: ['config', 'emailData']
      });
    }

    if (!emailData.to || !emailData.subject || !emailData.htmlBody) {
      return res.status(400).json({ 
        error: 'Missing email data',
        required: ['to', 'subject', 'htmlBody']
      });
    }

    // Support CC and BCC (can be string or array)
    if (emailData.cc && typeof emailData.cc === 'string') {
      emailData.cc = [emailData.cc];
    }
    if (emailData.bcc && typeof emailData.bcc === 'string') {
      emailData.bcc = [emailData.bcc];
    }

    console.log(`Sending email via ${config.provider} to: ${emailData.to}`);

    let result;
    if (config.provider === 'ses') {
      result = await sendViaSES(config, emailData);
    } else if (config.provider === 'zoho') {
      result = await sendViaZoho(config, emailData);
    } else {
      return res.status(400).json({
        success: false,
        message: 'Invalid email provider',
        error: 'Provider must be either "ses" or "zoho"'
      });
    }

    // Clean emojis from result message/error before sending to frontend
    if (result.message) {
      result.message = result.message.replace(/[✅❌📧⚠️👋🎉💡📊🔄🔔📄✓☑☐]/g, '').trim();
    }
    if (result.error) {
      result.error = result.error.replace(/[✅❌📧⚠️👋🎉💡📊🔄🔔📄✓☑☐]/g, '').trim();
    }
    
    return res.status(result.success ? 200 : 400).json(result);
    
  } catch (error) {
    console.error('Email API error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to send email',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

/**
 * Send email via AWS SES
 */
async function sendViaSES(config, emailData) {
  if (!config.sesAccessKeyId || !config.sesSecretAccessKey || !config.sesRegion) {
    return {
      success: false,
      message: 'AWS SES credentials not configured',
      error: 'Missing SES access key, secret key, or region'
    };
  }

  console.log('AWS SES Email Send Attempt:', {
    from: `${config.fromName} <${config.fromEmail}>`,
    to: emailData.to,
    subject: emailData.subject,
    region: config.sesRegion
  });

  try {
    const { SESClient, SendEmailCommand, SendRawEmailCommand } = require('@aws-sdk/client-ses');
    const client = new SESClient({
      region: config.sesRegion,
      credentials: {
        accessKeyId: config.sesAccessKeyId,
        secretAccessKey: config.sesSecretAccessKey
      }
    });
    
    // Handle CC/BCC for AWS SES
    const destination = { ToAddresses: Array.isArray(emailData.to) ? emailData.to : [emailData.to] };
    if (emailData.cc && emailData.cc.length > 0) {
      destination.CcAddresses = Array.isArray(emailData.cc) ? emailData.cc : [emailData.cc];
    }
    if (emailData.bcc && emailData.bcc.length > 0) {
      destination.BccAddresses = Array.isArray(emailData.bcc) ? emailData.bcc : [emailData.bcc];
    }

    let response;
    
    // If attachments exist, use SendRawEmailCommand to send MIME message
    if (emailData.attachments && emailData.attachments.length > 0) {
      const boundary = `----=_Part_${Date.now()}_${Math.random().toString(36)}`;
      const fromEmail = `${config.fromName} <${config.fromEmail}>`;
      const toEmails = Array.isArray(emailData.to) ? emailData.to.join(', ') : emailData.to;
      const ccEmails = destination.CcAddresses ? destination.CcAddresses.join(', ') : '';
      
      // Build MIME message
      let rawMessage = `From: ${fromEmail}\r\n`;
      rawMessage += `To: ${toEmails}\r\n`;
      if (ccEmails) rawMessage += `Cc: ${ccEmails}\r\n`;
      rawMessage += `Subject: ${emailData.subject}\r\n`;
      rawMessage += `MIME-Version: 1.0\r\n`;
      rawMessage += `Content-Type: multipart/mixed; boundary="${boundary}"\r\n\r\n`;
      
      // HTML body part
      rawMessage += `--${boundary}\r\n`;
      rawMessage += `Content-Type: multipart/alternative; boundary="${boundary}_alt"\r\n\r\n`;
      rawMessage += `--${boundary}_alt\r\n`;
      rawMessage += `Content-Type: text/plain; charset=UTF-8\r\n\r\n`;
      rawMessage += `${emailData.textBody || stripHtml(emailData.htmlBody)}\r\n\r\n`;
      rawMessage += `--${boundary}_alt\r\n`;
      rawMessage += `Content-Type: text/html; charset=UTF-8\r\n\r\n`;
      rawMessage += `${emailData.htmlBody}\r\n\r\n`;
      rawMessage += `--${boundary}_alt--\r\n\r\n`;
      
      // Attachments
      for (const attachment of emailData.attachments) {
        rawMessage += `--${boundary}\r\n`;
        rawMessage += `Content-Type: ${attachment.contentType || 'application/pdf'}\r\n`;
        rawMessage += `Content-Disposition: attachment; filename="${attachment.filename}"\r\n`;
        rawMessage += `Content-Transfer-Encoding: base64\r\n\r\n`;
        rawMessage += `${attachment.content}\r\n\r\n`;
      }
      
      rawMessage += `--${boundary}--`;
      
      const command = new SendRawEmailCommand({
        RawMessage: { Data: Buffer.from(rawMessage) }
      });
      
      response = await client.send(command);
    } else {
      // No attachments, use simple SendEmailCommand
      const command = new SendEmailCommand({
        Source: `${config.fromName} <${config.fromEmail}>`,
        Destination: destination,
        Message: {
          Subject: { Data: emailData.subject },
          Body: {
            Html: { Data: emailData.htmlBody },
            Text: { Data: emailData.textBody || stripHtml(emailData.htmlBody) }
          }
        }
      });
      
      response = await client.send(command);
    }
    
    console.log('AWS SES Response:', response);

    return {
      success: true,
      message: `Email sent successfully via AWS SES to ${emailData.to}`,
      messageId: response.MessageId || undefined
    };
  } catch (error) {
    console.error('AWS SES Error:', error);
    
    // Provide specific error messages
    let errorMessage = 'Failed to send email via AWS SES';
    
    if (error.name === 'MessageRejected') {
      errorMessage = 'Email was rejected. Verify your sender email is verified in SES.';
    } else if (error.name === 'InvalidParameterValue') {
      errorMessage = 'Invalid email parameters. Check your email addresses.';
    } else if (error.name === 'InvalidClientTokenId' || error.name === 'SignatureDoesNotMatch') {
      errorMessage = 'Invalid AWS credentials. Check your Access Key ID and Secret Access Key.';
    } else if (error.message) {
      errorMessage = error.message;
    }
    
    return {
      success: false,
      message: errorMessage,
      error: error.message || 'Unknown AWS SES error'
    };
  }
}

/**
 * Send email via Zoho Mail SMTP
 */
async function sendViaZoho(config, emailData) {
  if (!config.zohoUsername || !config.zohoPassword || !config.zohoSmtpHost) {
    return {
      success: false,
      message: 'Zoho Mail credentials not configured',
      error: 'Missing SMTP host, username, or password'
    };
  }

  // Zoho requires the "From" email to match the authenticated username
  if (config.fromEmail.toLowerCase() !== config.zohoUsername.toLowerCase()) {
    return {
      success: false,
      message: 'From Email must match your Zoho account email',
      error: `From email (${config.fromEmail}) does not match Zoho username (${config.zohoUsername}). Zoho requires these to match.`
    };
  }

  console.log('Zoho Mail SMTP Send Attempt:', {
    from: `${config.fromName} <${config.fromEmail}>`,
    to: emailData.to,
    subject: emailData.subject,
    smtp: `${config.zohoSmtpHost}:${config.zohoSmtpPort || 587}`
  });

  try {
    // Use nodemailer for Zoho SMTP
    const nodemailer = require('nodemailer');
    
    const transporter = nodemailer.createTransport({
      host: config.zohoSmtpHost,
      port: config.zohoSmtpPort || 587,
      secure: config.zohoSmtpPort === 465, // true for 465, false for other ports
      auth: {
        user: config.zohoUsername,
        pass: config.zohoPassword
      },
      tls: {
        // Do not fail on invalid certs
        rejectUnauthorized: false
      },
      debug: true, // Enable debug logging
      logger: true // Enable logging
    });

    // Verify SMTP connection before sending
    console.log('Verifying SMTP connection...');
    try {
      await transporter.verify();
      console.log('SMTP connection verified successfully');
    } catch (verifyError) {
      console.error('SMTP verification failed:', verifyError);
      return {
        success: false,
        message: `SMTP connection failed: ${verifyError.message || verifyError.code || 'Unknown error'}`,
        error: verifyError.message || verifyError.code || 'SMTP verification failed'
      };
    }

    // Handle CC/BCC for Zoho Mail
    const mailOptions = {
      from: `"${config.fromName}" <${config.fromEmail}>`,
      to: emailData.to,
      subject: emailData.subject,
      html: emailData.htmlBody,
      text: emailData.textBody || stripHtml(emailData.htmlBody)
    };
    
    if (emailData.cc && emailData.cc.length > 0) {
      mailOptions.cc = Array.isArray(emailData.cc) ? emailData.cc.join(', ') : emailData.cc;
    }
    if (emailData.bcc && emailData.bcc.length > 0) {
      mailOptions.bcc = Array.isArray(emailData.bcc) ? emailData.bcc.join(', ') : emailData.bcc;
    }
    
    // Handle attachments
    if (emailData.attachments && emailData.attachments.length > 0) {
      mailOptions.attachments = emailData.attachments.map(att => ({
        filename: att.filename,
        content: Buffer.from(att.content, 'base64'),
        contentType: att.contentType || 'application/pdf'
      }));
    }

    console.log('Sending email with options:', {
      from: mailOptions.from,
      to: mailOptions.to,
      subject: mailOptions.subject
    });

    const info = await transporter.sendMail(mailOptions);
    
    console.log('Zoho Mail sendMail result:', {
      messageId: info.messageId,
      response: info.response,
      accepted: info.accepted,
      rejected: info.rejected
    });

    // Check if email was actually accepted
    if (info.rejected && info.rejected.length > 0) {
      return {
        success: false,
        message: `Email was rejected by Zoho: ${info.rejected.join(', ')}`,
        error: `Rejected recipients: ${info.rejected.join(', ')}`
      };
    }

    if (!info.messageId) {
      return {
        success: false,
        message: 'Email was sent but no message ID was returned. Check if email was actually delivered.',
        error: 'No message ID returned from Zoho'
      };
    }

    return {
      success: true,
      message: `Email sent successfully via Zoho Mail to ${emailData.to}`,
      messageId: info.messageId
    };
  } catch (error) {
    console.error('Zoho Mail Error:', {
      code: error.code,
      command: error.command,
      response: error.response,
      responseCode: error.responseCode,
      message: error.message,
      stack: error.stack
    });
    
    let errorMessage = 'Failed to send email via Zoho Mail';
    
    if (error.code === 'EAUTH') {
      errorMessage = 'Authentication failed. Check your Zoho username and password (use app-specific password if 2FA is enabled).';
    } else if (error.code === 'ECONNECTION') {
      errorMessage = `Cannot connect to Zoho SMTP server at ${config.zohoSmtpHost}:${config.zohoSmtpPort || 587}. Check your SMTP host and port.`;
    } else if (error.code === 'ETIMEDOUT') {
      errorMessage = 'Connection to Zoho SMTP server timed out. Check your network connection.';
    } else if (error.responseCode) {
      errorMessage = `Zoho SMTP error ${error.responseCode}: ${error.response || error.message}`;
    } else if (error.message) {
      errorMessage = error.message;
    }
    
    return {
      success: false,
      message: errorMessage,
      error: error.message || error.code || 'Unknown Zoho Mail error'
    };
  }
}

/**
 * Strip HTML tags from string
 */
function stripHtml(html) {
  return html
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .trim();
}

// 404 handler
app.use((req, res) => {
  res.status(404).json({ 
    error: 'Not found',
    message: `Cannot ${req.method} ${req.path}`,
    availableEndpoints: [
      'GET /health',
      'POST /api/woocommerce-proxy',
      'POST /api/woocommerce-test',
      'POST /api/send-email'
    ]
  });
});

// Error handler
app.use((err, req, res, next) => {
  console.error('Server error:', err);
  res.status(500).json({ 
    error: 'Internal server error',
    message: err.message 
  });
});

// Start server
const PORT = process.env.PORT || 3002;
const server = app.listen(PORT, () => {
  console.log('\n' + '='.repeat(60));
  console.log('WooCommerce Proxy Server');
  console.log('='.repeat(60));
  console.log(`Server running on: http://localhost:${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/health`);
  console.log(`Proxy endpoint: http://localhost:${PORT}/api/woocommerce-proxy`);
  console.log('='.repeat(60) + '\n');
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully...');
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});

module.exports = app;
