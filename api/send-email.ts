/**
 * Email Service API - Vercel Serverless Function
 * 
 * This serverless function handles email sending via AWS SES or SMTP providers.
 * Deployed as a Vercel Edge Function.
 */

import type { VercelRequest, VercelResponse } from '@vercel/node';
import { z } from 'zod';
import { authenticateRequest, checkRateLimit, getRateLimitId } from './auth.js';

// Inline CORS headers function to avoid module resolution issues
function setCorsHeaders(
  req: { headers: { origin?: string } },
  res: { setHeader: (key: string, value: string) => void }
): void {
  const origin = req.headers.origin;
  const allowedOrigins = [
    'https://inv.backyardlandscapesupply.com',
    'http://localhost:4010', 'http://localhost:5173', 'http://localhost:4173',
    'http://localhost:3000', 'http://localhost:3001',
    'http://127.0.0.1:4010', 'http://127.0.0.1:5173', 'http://127.0.0.1:3000', 'http://127.0.0.1:3001'
  ];
  const isDev = process.env.NODE_ENV === 'development' || process.env.VERCEL_ENV === 'development' || process.env.VERCEL_ENV === 'preview';
  if (origin && allowedOrigins.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
  } else if (!origin && isDev) {
    res.setHeader('Access-Control-Allow-Origin', '*');
  } else if (isDev) {
    res.setHeader('Access-Control-Allow-Origin', origin || '*');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-User-Email, X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Date, X-Api-Version, Authorization');
  res.setHeader('Access-Control-Allow-Credentials', 'true');
}

// Validation schemas
const EmailConfigSchema = z.object({
  provider: z.enum(['ses', 'zoho']),
  fromEmail: z.string().email('Invalid from email'),
  fromName: z.string().min(1).max(200),
  sesRegion: z.string().optional(),
  sesAccessKeyId: z.string().optional(),
  sesSecretAccessKey: z.string().optional(),
  zohoSmtpHost: z.string().optional(),
  zohoSmtpPort: z.number().int().min(1).max(65535).optional(),
  zohoUsername: z.string().email().optional(),
  zohoPassword: z.string().optional()
});

const EmailAttachmentSchema = z.object({
  filename: z.string().min(1).max(255),
  content: z.string(), // base64 encoded
  contentType: z.string().optional()
});

const EmailDataSchema = z.object({
  to: z.union([z.string().email(), z.array(z.string().email())]),
  cc: z.union([z.string().email(), z.array(z.string().email())]).optional(),
  bcc: z.union([z.string().email(), z.array(z.string().email())]).optional(),
  subject: z.string().min(1).max(500),
  htmlBody: z.string().min(1).max(1000000), // 1MB max
  textBody: z.string().max(1000000).optional(),
  attachments: z.array(EmailAttachmentSchema).max(10).optional() // Max 10 attachments
});

const SendEmailRequestSchema = z.object({
  config: EmailConfigSchema,
  emailData: EmailDataSchema
});

// Type definitions inferred from schemas
type EmailConfig = z.infer<typeof EmailConfigSchema>;
type EmailData = z.infer<typeof EmailDataSchema>;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  // Set CORS headers dynamically based on origin
  setCorsHeaders(req, res);
  res.setHeader('Access-Control-Max-Age', '86400'); // 24 hours

  // Handle preflight OPTIONS
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  // Only allow POST requests
  if (req.method !== 'POST') {
    console.error(`[send-email] Method ${req.method} not allowed. Expected POST.`);
    return res.status(405).json({ 
      error: 'Method not allowed',
      message: `Only POST requests are accepted. Received: ${req.method}`,
      received: req.method,
      allowed: ['POST', 'OPTIONS']
    });
  }

  // Authentication check
  const auth = await authenticateRequest(req);
  if (!auth) {
    return res.status(401).json({
      error: 'Unauthorized',
      message: 'User email required. Include X-User-Email header.'
    });
  }

  // Rate limiting (stricter for email sending)
  const rateLimitId = getRateLimitId(req);
  if (!checkRateLimit(rateLimitId, 20, 15 * 60 * 1000)) { // 20 emails per 15 minutes
    return res.status(429).json({
      error: 'Rate limit exceeded',
      message: 'Too many email requests. Please try again later.'
    });
  }
  
  // Log request for debugging
  const requestOrigin = req.headers.origin || 'unknown origin';
  console.log(`[send-email] Received POST request from ${auth.email} (${requestOrigin})`);

  try {
    // Parse request body (Vercel may need explicit parsing)
    let body = req.body;
    if (typeof body === 'string') {
      try {
        body = JSON.parse(body);
      } catch (e) {
        console.error('Failed to parse body:', e);
        return res.status(400).json({ 
          error: 'Invalid JSON in request body',
          message: 'Request body must be valid JSON'
        });
      }
    }
    
    // Validate input with Zod
    const validation = SendEmailRequestSchema.safeParse(body);
    if (!validation.success) {
      return res.status(400).json({
        error: 'Invalid input',
        message: 'Request validation failed',
        details: validation.error.issues
      });
    }

    const { config, emailData } = validation.data;
    
    // Log request details for debugging
    console.log('Email API Request:', {
      method: req.method,
      url: req.url,
      hasBody: !!req.body,
      hasConfig: !!config,
      hasEmailData: !!emailData,
      provider: config?.provider,
      to: emailData?.to
    });
    
    // Validate required parameters
    if (!config || !emailData) {
      console.error('Missing required parameters:', { hasConfig: !!config, hasEmailData: !!emailData });
      return res.status(400).json({ 
        error: 'Missing required parameters',
        required: ['config', 'emailData'],
        received: {
          hasConfig: !!config,
          hasEmailData: !!emailData
        }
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

    const toEmails = Array.isArray(emailData.to) ? emailData.to.join(', ') : emailData.to;
    const ccEmails = emailData.cc ? (Array.isArray(emailData.cc) ? emailData.cc.join(', ') : emailData.cc) : '';
    console.log(`Sending email via ${config.provider} to: ${toEmails}${ccEmails ? `, CC: ${ccEmails}` : ''}`);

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
    // Use character class that avoids combined characters
    const emojiPattern = /[\u2700-\u27BF\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu;
    if (result.message) {
      result.message = result.message.replace(emojiPattern, '').trim();
    }
    if (result.error) {
      result.error = result.error.replace(emojiPattern, '').trim();
    }

    // Log result for debugging
    if (!result.success) {
      console.error('[send-email] Email send failed:', {
        provider: config.provider,
        error: result.error,
        message: result.message
      });
    } else {
      console.log('[send-email] Email sent successfully via', config.provider);
    }

    return res.status(result.success ? 200 : 400).json(result);
    
  } catch (error: any) {
    console.error('[send-email] Email API error:', error);
    console.error('[send-email] Error stack:', error.stack);
    console.error('[send-email] Request body:', JSON.stringify(req.body, null, 2));
    return res.status(500).json({
      success: false,
      message: 'Failed to send email',
      error: error instanceof Error ? error.message : 'Unknown error',
      stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
    });
  }
}

/**
 * Send email via AWS SES
 */
async function sendViaSES(config: EmailConfig, emailData: EmailData): Promise<{ success: boolean; message: string; error?: string }> {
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
    // Import AWS SDK dynamically
    const { SESClient, SendEmailCommand, SendRawEmailCommand } = await import("@aws-sdk/client-ses");
    
    const client = new SESClient({
      region: config.sesRegion,
      credentials: {
        accessKeyId: config.sesAccessKeyId,
        secretAccessKey: config.sesSecretAccessKey
      }
    });
    
    // Handle CC/BCC for AWS SES
    const destination: any = { 
      ToAddresses: Array.isArray(emailData.to) ? emailData.to : [emailData.to] 
    };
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
      const toEmails = Array.isArray(emailData.to) ? emailData.to.join(', ') : emailData.to as string;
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
    };
  } catch (error: any) {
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
async function sendViaZoho(config: EmailConfig, emailData: EmailData): Promise<{ success: boolean; message: string; error?: string }> {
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
    // Use nodemailer for Zoho SMTP (matching working test script)
    const nodemailer = await import('nodemailer');
    // nodemailer has both default export and direct exports, use default
    const nodemailerModule = nodemailer.default || nodemailer;
    
    const transporter = nodemailerModule.createTransport({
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
    } catch (verifyError: any) {
      console.error('SMTP verification failed:', verifyError);
      return {
        success: false,
        message: `SMTP connection failed: ${verifyError.message || verifyError.code || 'Unknown error'}`,
        error: verifyError.message || verifyError.code || 'SMTP verification failed'
      };
    }

    // Handle CC/BCC for Zoho Mail
    const mailOptions: any = {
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
      cc: mailOptions.cc || 'none',
      bcc: mailOptions.bcc || 'none',
      subject: mailOptions.subject
    });

    const info = await transporter.sendMail(mailOptions);
    
    console.log('Zoho Mail sent successfully:', {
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
      message: `Email sent successfully via Zoho Mail to ${emailData.to}`
    };
  } catch (error: any) {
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
function stripHtml(html: string): string {
  return html
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .trim();
}
