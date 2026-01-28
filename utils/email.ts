/**
 * Email Service Utilities
 * Supports AWS SES and Zoho Mail
 */

import { getCurrentUser } from './storage';
import { devWarn } from './logger';

// Helper to get user email for API authentication
function getUserEmail(): string {
  try {
    const currentUser = getCurrentUser();
    if (currentUser?.email) {
      return currentUser.email;
    }
    // Try to get from session token (current key) or legacy key
    const session = localStorage.getItem('authToken') || localStorage.getItem('session_token');
    if (session) {
      try {
        const decoded = atob(session);
        const email = decoded.split(':')[0];
        if (email) return email;
      } catch {
        // Ignore decode errors
      }
    }
    devWarn('No user email found for email API authentication');
    return '';
  } catch {
    devWarn('Failed to get user email for email API');
    return '';
  }
}

export interface EmailConfig {
  provider: 'ses' | 'zoho';
  fromEmail: string;
  fromName: string;
  // AWS SES
  sesRegion?: string;
  sesAccessKeyId?: string;
  sesSecretAccessKey?: string;
  // Zoho
  zohoSmtpHost?: string;
  zohoSmtpPort?: number;
  zohoUsername?: string;
  zohoPassword?: string;
}

export interface EmailData {
  to: string | string[];
  cc?: string | string[];
  bcc?: string | string[];
  subject: string;
  htmlBody: string;
  textBody?: string;
}

export interface StockAlertItem {
  name: string;
  sku: string;
  quantity: number;
  threshold: number;
}

export function parseNotificationRecipients(raw: string): string[] {
  if (!raw) return [];
  const tokens = raw
    .split(/[,;\n]/)
    .map(part => part.trim())
    .filter(Boolean);

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const unique = new Set<string>();
  tokens.forEach(token => {
    if (emailRegex.test(token)) {
      unique.add(token.toLowerCase());
    }
  });
  return Array.from(unique);
}

export function buildLowStockEmail(params: {
  companyName: string;
  lowStockItems: StockAlertItem[];
  outOfStockItems: StockAlertItem[];
  generatedAt?: string;
}): { subject: string; html: string; text: string } {
  const { companyName, lowStockItems, outOfStockItems } = params;
  const timestamp = params.generatedAt || new Date().toLocaleString();
  const hasOut = outOfStockItems.length > 0;
  const hasLow = lowStockItems.length > 0;

  const subject = hasOut
    ? `Out of Stock Alert (${outOfStockItems.length}) - ${companyName}`
    : `Low Stock Alert (${lowStockItems.length}) - ${companyName}`;

  const renderTable = (items: StockAlertItem[], accent: string) => {
    const rows = items.map(item => `
      <tr>
        <td style="padding:8px 10px;border-bottom:1px solid #e5e7eb;">${item.name}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #e5e7eb;">${item.sku}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #e5e7eb;text-align:right;">${item.quantity}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #e5e7eb;text-align:right;">${item.threshold}</td>
      </tr>
    `).join('');

    return `
      <table style="width:100%;border-collapse:collapse;border:1px solid #e5e7eb;">
        <thead>
          <tr style="background:${accent};color:#111827;">
            <th style="text-align:left;padding:8px 10px;">Product</th>
            <th style="text-align:left;padding:8px 10px;">SKU</th>
            <th style="text-align:right;padding:8px 10px;">On Hand</th>
            <th style="text-align:right;padding:8px 10px;">Threshold</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    `;
  };

  const html = `
    <div style="font-family:Arial, sans-serif;background:#f9fafb;padding:24px;">
      <div style="max-width:720px;margin:0 auto;background:#ffffff;border:1px solid #e5e7eb;border-radius:8px;padding:24px;">
        <h2 style="margin:0 0 8px 0;color:#111827;">Inventory Alert</h2>
        <p style="margin:0 0 16px 0;color:#4b5563;">${companyName}</p>
        <p style="margin:0 0 20px 0;color:#374151;">
          The following items need attention based on current inventory levels.
        </p>

        ${hasOut ? `
          <h3 style="margin:24px 0 8px 0;color:#b91c1c;">Out of Stock</h3>
          ${renderTable(outOfStockItems, '#fee2e2')}
        ` : ''}

        ${hasLow ? `
          <h3 style="margin:24px 0 8px 0;color:#b45309;">Low Stock</h3>
          ${renderTable(lowStockItems, '#fef3c7')}
        ` : ''}

        <p style="margin:24px 0 0 0;color:#6b7280;font-size:12px;">
          Generated ${timestamp}
        </p>
      </div>
    </div>
  `;

  const lines = [];
  lines.push(`Inventory Alert - ${companyName}`);
  lines.push(`Generated ${timestamp}`);
  lines.push('');
  if (hasOut) {
    lines.push('Out of Stock:');
    outOfStockItems.forEach(item => {
      lines.push(`- ${item.name} (${item.sku}) - On hand: ${item.quantity}`);
    });
    lines.push('');
  }
  if (hasLow) {
    lines.push('Low Stock:');
    lowStockItems.forEach(item => {
      lines.push(`- ${item.name} (${item.sku}) - On hand: ${item.quantity}, Threshold: ${item.threshold}`);
    });
    lines.push('');
  }

  return { subject, html, text: lines.join('\n') };
}

/**
 * Send email using configured provider
 */
export async function sendEmail(config: EmailConfig, emailData: EmailData): Promise<{ success: boolean; message: string; error?: string }> {
  try {
    // Always use API endpoint instead of direct SDK calls
    const isProduction = typeof window !== 'undefined' && 
      window.location.hostname !== 'localhost' && 
      window.location.hostname !== '127.0.0.1';
    
    const apiUrl = isProduction 
      ? '/api/send-email'
      : (import.meta.env.VITE_PROXY_URL?.replace('/api/woocommerce-proxy', '/api/send-email') || 'http://localhost:3001/api/send-email');
    
    console.log('Sending email via API:', apiUrl);
    
    // Get user email for authentication
    const userEmail = getUserEmail();
    
    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-User-Email': userEmail, // Required for API authentication
      },
      body: JSON.stringify({
        config,
        emailData
      })
    });
    
    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: response.statusText }));
      throw new Error(error.error || `HTTP ${response.status}: ${response.statusText}`);
    }
    
    const result = await response.json();
    return {
      success: true,
      message: result.message || 'Email sent successfully'
    };
  } catch (error) {
    console.error('Email send error:', error);
    return {
      success: false,
      message: 'Failed to send email',
      error: error instanceof Error ? error.message : 'Unknown error'
    };
  }
}

/**
 * Send email via AWS SES
 * Note: This function is not used - email sending is handled via API endpoint
 */
async function _sendViaSES(config: EmailConfig, emailData: EmailData): Promise<{ success: boolean; message: string; error?: string }> {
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
    const { SESClient, SendEmailCommand } = await import("@aws-sdk/client-ses");
    
    const client = new SESClient({
      region: config.sesRegion,
      credentials: {
        accessKeyId: config.sesAccessKeyId,
        secretAccessKey: config.sesSecretAccessKey
      }
    });
    
    const command = new SendEmailCommand({
      Source: `${config.fromName} <${config.fromEmail}>`,
      Destination: { ToAddresses: [emailData.to] },
      Message: {
        Subject: { Data: emailData.subject },
        Body: {
          Html: { Data: emailData.htmlBody },
          Text: { Data: emailData.textBody || stripHtml(emailData.htmlBody) }
        }
      }
    });
    
    const response = await client.send(command);
    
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

/**
 * Send email via Zoho Mail SMTP
 * Note: This function is not used - email sending is handled via API endpoint
 */
async function _sendViaZoho(config: EmailConfig, emailData: EmailData): Promise<{ success: boolean; message: string; error?: string }> {
  // In production, use nodemailer or similar SMTP library
  // This is a simulation for demo purposes
  
  if (!config.zohoUsername || !config.zohoPassword || !config.zohoSmtpHost) {
    return {
      success: false,
      message: 'Zoho Mail credentials not configured',
      error: 'Missing SMTP host, username, or password'
    };
  }

  // Simulate API call
  console.log('Zoho Mail SMTP Send Attempt:', {
    from: `${config.fromName} <${config.fromEmail}>`,
    to: emailData.to,
    subject: emailData.subject,
    smtp: `${config.zohoSmtpHost}:${config.zohoSmtpPort || 587}`
  });

  // In production, you would use nodemailer:
  // import nodemailer from 'nodemailer';
  // 
  // const transporter = nodemailer.createTransport({
  //   host: config.zohoSmtpHost,
  //   port: config.zohoSmtpPort || 587,
  //   secure: config.zohoSmtpPort === 465,
  //   auth: {
  //     user: config.zohoUsername,
  //     pass: config.zohoPassword
  //   }
  // });
  // 
  // await transporter.sendMail({
  //   from: `${config.fromName} <${config.fromEmail}>`,
  //   to: emailData.to,
  //   subject: emailData.subject,
  //   html: emailData.htmlBody,
  //   text: emailData.textBody || emailData.htmlBody
  // });

  // Simulate delay
  await new Promise(resolve => setTimeout(resolve, 1000));

  return {
    success: true,
    message: `Email sent successfully via Zoho Mail to ${emailData.to}`
  };
}

/**
 * Test email configuration
 * Calls the API endpoint instead of using local stub implementation
 */
export async function testEmailConfig(
  config: EmailConfig,
  options?: { toEmail?: string }
): Promise<{ success: boolean; message: string; error?: string }> {
  const toEmail = options?.toEmail?.trim() || config.fromEmail;
  if (!toEmail) {
    return {
      success: false,
      message: 'Missing test email address',
      error: 'Test email address not provided'
    };
  }

  const testEmail: EmailData = {
    to: toEmail, // Send to configured recipient for testing
    subject: 'Woo Inventory - Email Configuration Test',
    htmlBody: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #3b82f6;">Email Configuration Test</h2>
        <p>Congratulations! Your email configuration is working correctly.</p>
        <div style="background: #f3f4f6; padding: 16px; border-radius: 8px; margin: 20px 0;">
          <p style="margin: 0;"><strong>Provider:</strong> ${config.provider === 'ses' ? 'AWS SES' : 'Zoho Mail'}</p>
          <p style="margin: 8px 0 0 0;"><strong>From:</strong> ${config.fromName} <${config.fromEmail}></p>
        </div>
        <p>You can now send purchase orders, low stock alerts, and other notifications.</p>
        <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 20px 0;">
        <p style="color: #6b7280; font-size: 12px;">
          This is a test email from Woo Inventory Management System.
        </p>
      </div>
    `,
    textBody: `Email Configuration Test\n\nCongratulations! Your email configuration is working correctly.\n\nProvider: ${config.provider === 'ses' ? 'AWS SES' : 'Zoho Mail'}\nFrom: ${config.fromName} <${config.fromEmail}>\n\nYou can now send purchase orders, low stock alerts, and other notifications.`
  };

  // Use API endpoint instead of local stub implementation
  try {
    // Determine if we're in production
    const isProduction = typeof window !== 'undefined' && 
      window.location.hostname !== 'localhost' && 
      window.location.hostname !== '127.0.0.1';
    
    // In production, always use relative URL
    // In development, use VITE_PROXY_URL if set, otherwise localhost
    let apiUrl: string;
    if (isProduction) {
      apiUrl = '/api/send-email';
    } else {
      const envUrl = import.meta.env.VITE_PROXY_URL;
      if (envUrl && envUrl.includes('/api/woocommerce-proxy')) {
        apiUrl = envUrl.replace('/api/woocommerce-proxy', '/api/send-email');
      } else {
        apiUrl = 'http://localhost:3001/api/send-email';
      }
    }
    
    const fallbackApiUrl = '/api/send-email';

    let response;
     
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    try {
      console.log('Sending test email to API:', apiUrl);
      console.log('Email config:', {
        provider: config.provider,
        fromEmail: config.fromEmail,
        zohoSmtpHost: config.zohoSmtpHost,
        zohoSmtpPort: config.zohoSmtpPort,
        zohoUsername: config.zohoUsername ? `${config.zohoUsername.substring(0, 3)}***` : 'not set'
      });
      
      // Add timeout to prevent hanging
      const controller = new AbortController();
      timeoutId = setTimeout(() => controller.abort(), 30000); // 30 second timeout
      
      // Get user email for authentication
      const userEmail = getUserEmail();
      
      response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Email': userEmail, // Required for API authentication
        },
        signal: controller.signal,
        body: JSON.stringify({
          config: {
            provider: config.provider,
            fromEmail: config.fromEmail,
            fromName: config.fromName,
            sesRegion: config.sesRegion,
            sesAccessKeyId: config.sesAccessKeyId,
            sesSecretAccessKey: config.sesSecretAccessKey,
            zohoSmtpHost: config.zohoSmtpHost,
            zohoSmtpPort: config.zohoSmtpPort,
            zohoUsername: config.zohoUsername,
            zohoPassword: config.zohoPassword
          },
          emailData: testEmail
        })
      });
      
      clearTimeout(timeoutId);
      console.log('API response status:', response.status, response.statusText);
    } catch (err) {
      // Clear timeout if it wasn't already cleared
      if (typeof timeoutId !== 'undefined') {
        clearTimeout(timeoutId);
      }
      
      // Check if it was a timeout/abort
      if (err instanceof Error && err.name === 'AbortError') {
        return {
          success: false,
          message: 'Email test timed out after 30 seconds. Check your network connection or try again.',
          error: 'Request timeout'
        };
      }
      
      // Fallback to Vercel API
      console.error('Backend API call failed:', err);
      console.log('Backend not available, trying Vercel API...');
      try {
        const fallbackController = new AbortController();
        const fallbackTimeoutId = setTimeout(() => fallbackController.abort(), 30000);
        
        response = await fetch(fallbackApiUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          signal: fallbackController.signal,
          body: JSON.stringify({
            config: {
              provider: config.provider,
              fromEmail: config.fromEmail,
              fromName: config.fromName,
              sesRegion: config.sesRegion,
              sesAccessKeyId: config.sesAccessKeyId,
              sesSecretAccessKey: config.sesSecretAccessKey,
              zohoSmtpHost: config.zohoSmtpHost,
              zohoSmtpPort: config.zohoSmtpPort,
              zohoUsername: config.zohoUsername,
              zohoPassword: config.zohoPassword
            },
            emailData: testEmail
          })
        });
        
        clearTimeout(fallbackTimeoutId);
      } catch (fallbackErr) {
        if (fallbackErr instanceof Error && fallbackErr.name === 'AbortError') {
          return {
            success: false,
            message: 'Email test timed out after 30 seconds. Check your network connection or try again.',
            error: 'Request timeout'
          };
        }
        console.error('Vercel API also failed:', fallbackErr);
        return {
          success: false,
          message: 'Failed to connect to email API. Make sure Vercel dev is running on port 3001.',
          error: `Connection error: ${fallbackErr instanceof Error ? fallbackErr.message : 'Unknown error'}`
        };
      }
    }

    // Parse response regardless of HTTP status code
    // The API returns 400 for failed emails but with success:false in JSON
    let result;
    try {
      result = await response.json();
    } catch (jsonError) {
      // If JSON parsing fails, handle HTTP error
      if (!response.ok) {
        return {
          success: false,
          message: `Email test failed with status ${response.status}`,
          error: `HTTP ${response.status}: ${response.statusText}`
        };
      }
      throw jsonError;
    }
    
    // If HTTP status indicates error and result doesn't have success field, treat as error
    if (!response.ok && result.success === undefined) {
      return {
        success: false,
        message: result.error || result.message || `Email test failed with status ${response.status}`,
        error: result.error || result.message || `HTTP ${response.status}`
      };
    }
    
    console.log('API response result:', {
      success: result.success,
      message: result.message,
      error: result.error,
      messageId: result.messageId
    });
    
    if (!result.success) {
      console.error('Email test failed:', result);
      // Clean emojis from error messages too
      const emojiPattern = /[\u2700-\u27BF\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu;
      const cleanedError = result.error ? result.error.replace(emojiPattern, '').trim() : '';
      const cleanedMessage = result.message ? result.message.replace(emojiPattern, '').trim() : '';
      return {
        success: false,
        message: cleanedMessage || cleanedError || 'Email test failed',
        error: cleanedError || cleanedMessage
      };
    }

    // Clean up any emojis from success message (including more emoji types)
    const emojiPattern = /[\u2700-\u27BF\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu;
    const cleanedMessage = result.message ? result.message.replace(emojiPattern, '').trim() : '';
    
    console.log('Email test successful:', cleanedMessage);
    
    return {
      success: true,
      message: cleanedMessage || 'Email test successful'
    };
  } catch (error) {
    console.error('Email test error:', error);
    return {
      success: false,
      message: 'Failed to send test email',
      error: error instanceof Error ? error.message : 'Unknown error'
    };
  }
}

/**
 * Generate Purchase Order email HTML
 */
export function generatePOEmail(po: any, vendor: any, settings?: any, warehouses?: any[]): string {
  const itemsHtml = po.items.map((item: any) => `
    <tr>
      <td style="padding: 12px; border-bottom: 1px solid #e5e7eb;">${item.item}</td>
      <td style="padding: 12px; border-bottom: 1px solid #e5e7eb; text-align: center;">${item.sku || ''}</td>
      <td style="padding: 12px; border-bottom: 1px solid #e5e7eb; text-align: center;">${item.qty}</td>
      <td style="padding: 12px; border-bottom: 1px solid #e5e7eb; text-align: right;">$${item.rate.toFixed(2)}</td>
      <td style="padding: 12px; border-bottom: 1px solid #e5e7eb; text-align: right;">$${(item.qty * item.rate).toFixed(2)}</td>
    </tr>
  `).join('');

  // Company Information (only from settings, no defaults)
  const companyName = settings?.general?.companyName || '';
  const companyAddress = settings?.general?.companyAddress || '';
  const companyCity = settings?.general?.companyCity || '';
  const companyState = settings?.general?.companyState || '';
  const companyZip = settings?.general?.companyZip || '';
  const companyCountry = settings?.general?.companyCountry || '';
  const companyTaxId = settings?.general?.companyTaxId || '';
  const companyEmail = settings?.general?.companyEmail || settings?.email?.fromEmail || '';
  
  // Deliver To Information - Use warehouse from PO if available, otherwise use settings
  const warehouse = warehouses?.find((w: any) => w.id === po.warehouse);
  const deliverToName = warehouse?.name || settings?.general?.deliverToName || '';
  const deliverToAddress = warehouse?.address || settings?.general?.deliverToAddress || '';
  const deliverToCity = warehouse?.city || settings?.general?.deliverToCity || '';
  const deliverToState = warehouse?.state || settings?.general?.deliverToState || '';
  const deliverToZip = warehouse?.zip || settings?.general?.deliverToZip || '';
  const _deliverToCountry = warehouse?.country || settings?.general?.deliverToCountry || '';
  const deliverToTaxId = settings?.general?.deliverToTaxId || '';

  return `
    <div style="font-family: Arial, sans-serif; max-width: 800px; margin: 0 auto; background: #ffffff;">
      <!-- Header with Logo and Company Info -->
      <div style="padding: 24px; background: #ffffff; border-bottom: 2px solid #e5e7eb;">
        <table style="width: 100%; border-collapse: collapse;">
          <tr>
            <td style="width: 50%; vertical-align: top;">
              ${settings?.general?.companyLogo ? `
                <img src="${settings.general.companyLogo}" alt="${companyName || 'Company'}" style="max-width: 200px; max-height: 60px; margin-bottom: 12px;" />
              ` : `
                <div style="width: 200px; height: 60px; background: #f3f4f6; border: 1px dashed #9ca3af; display: flex; align-items: center; justify-content: center; color: #6b7280; font-size: 12px; margin-bottom: 12px;">
                  LOGO PLACEHOLDER
                </div>
              `}
              ${companyName ? `<h2 style="margin: 0 0 8px 0; font-size: 18px; font-weight: 600; color: #111827;">${companyName}</h2>` : ''}
              ${companyTaxId ? `<p style="margin: 2px 0; font-size: 11px; color: #6b7280;">Tax ID: ${companyTaxId}</p>` : ''}
              ${companyAddress ? `<p style="margin: 2px 0; font-size: 11px; color: #6b7280;">${companyAddress}</p>` : ''}
              ${(companyCity || companyState || companyZip) ? `<p style="margin: 2px 0; font-size: 11px; color: #6b7280;">${[companyCity, companyState, companyZip].filter(Boolean).join(' ')}</p>` : ''}
              ${companyCountry ? `<p style="margin: 2px 0; font-size: 11px; color: #6b7280;">${companyCountry}</p>` : ''}
              ${companyEmail ? `<p style="margin: 2px 0; font-size: 11px; color: #6b7280;">${companyEmail}</p>` : ''}
            </td>
            <td style="width: 50%; vertical-align: top; padding-left: 24px;">
              <div style="margin-bottom: 20px;">
                <p style="margin: 0 0 6px 0; font-size: 10px; color: #6b7280; text-transform: uppercase; letter-spacing: 0.5px; font-weight: 600;">VENDOR ADDRESS</p>
                <p style="margin: 2px 0; font-size: 12px; color: #111827; font-weight: 600;">${vendor?.name || po.vendor}</p>
                ${vendor?.address ? `<p style="margin: 2px 0; font-size: 11px; color: #6b7280;">${vendor.address}</p>` : ''}
                ${vendor?.city && vendor?.state && vendor?.zip ? `
                  <p style="margin: 2px 0; font-size: 11px; color: #6b7280;">${vendor.city}</p>
                  <p style="margin: 2px 0; font-size: 11px; color: #6b7280;">${vendor.state} ${vendor.zip}</p>
                  ${vendor?.country ? `<p style="margin: 2px 0; font-size: 11px; color: #6b7280;">${vendor.country}</p>` : ''}
                ` : ''}
              </div>
              ${(deliverToName || deliverToAddress || deliverToTaxId) ? `
              <div>
                <p style="margin: 0 0 6px 0; font-size: 10px; color: #6b7280; text-transform: uppercase; letter-spacing: 0.5px; font-weight: 600;">DELIVER TO</p>
                ${deliverToName ? `<p style="margin: 2px 0; font-size: 12px; color: #111827; font-weight: 600;">${deliverToName}</p>` : ''}
                ${deliverToTaxId ? `<p style="margin: 2px 0; font-size: 11px; color: #6b7280;">Tax ID: ${deliverToTaxId}</p>` : ''}
                ${deliverToAddress ? `<p style="margin: 2px 0; font-size: 11px; color: #6b7280;">${deliverToAddress}</p>` : ''}
                ${(deliverToCity || deliverToState || deliverToZip) ? `<p style="margin: 2px 0; font-size: 11px; color: #6b7280;">${[deliverToCity, deliverToState, deliverToZip].filter(Boolean).join(' ')}</p>` : ''}
              </div>
              ` : ''}
            </td>
          </tr>
        </table>
      </div>
      
      <!-- PO Number Header -->
      <div style="background: linear-gradient(135deg, #3b82f6 0%, #1e40af 100%); padding: 32px; text-align: center;">
        <h1 style="color: white; margin: 0; font-size: 32px; font-weight: 700;"># ${po.poNumber}</h1>
        <p style="color: #e0e7ff; margin: 8px 0 0 0; font-size: 18px;">Purchase Order</p>
        <p style="color: #e0e7ff; margin: 12px 0 0 0; font-size: 14px;">Date: ${new Date(po.date).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</p>
      </div>
      
      <div style="padding: 32px;">

        <table style="width: 100%; border-collapse: collapse; margin: 24px 0;">
          <thead>
            <tr style="background: #f3f4f6;">
              <th style="padding: 12px; text-align: left; color: #374151; font-size: 12px; text-transform: uppercase; letter-spacing: 1px;">Item</th>
              <th style="padding: 12px; text-align: center; color: #374151; font-size: 12px; text-transform: uppercase; letter-spacing: 1px;">SKU</th>
              <th style="padding: 12px; text-align: center; color: #374151; font-size: 12px; text-transform: uppercase; letter-spacing: 1px;">Qty</th>
              <th style="padding: 12px; text-align: right; color: #374151; font-size: 12px; text-transform: uppercase; letter-spacing: 1px;">Rate</th>
              <th style="padding: 12px; text-align: right; color: #374151; font-size: 12px; text-transform: uppercase; letter-spacing: 1px;">Amount</th>
            </tr>
          </thead>
          <tbody>
            ${itemsHtml}
          </tbody>
        </table>

        <div style="text-align: right; margin-top: 24px;">
          <div style="display: inline-block; min-width: 300px;">
            <div style="display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #e5e7eb;">
              <span style="color: #6b7280;">Subtotal:</span>
              <span style="font-weight: 500;">$${po.subtotal.toFixed(2)}</span>
            </div>
            <div style="display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #e5e7eb;">
              <span style="color: #6b7280;">Tax:</span>
              <span style="font-weight: 500;">$${po.tax.toFixed(2)}</span>
            </div>
            <div style="display: flex; justify-content: space-between; padding: 12px 0; background: #f3f4f6; margin-top: 8px; padding: 12px; border-radius: 8px;">
              <span style="font-size: 18px; font-weight: 600;">Total:</span>
              <span style="font-size: 18px; font-weight: 600; color: #3b82f6;">$${po.total.toFixed(2)}</span>
            </div>
          </div>
        </div>

        ${po.notes ? `
          <div style="margin-top: 32px; padding: 16px; background: #fef3c7; border-left: 4px solid #f59e0b; border-radius: 4px;">
            <p style="margin: 0; color: #92400e; font-size: 14px;"><strong>Notes:</strong></p>
            <p style="margin: 8px 0 0 0; color: #78350f; font-size: 14px;">${po.notes}</p>
          </div>
        ` : ''}

        <div style="margin-top: 32px; padding-top: 24px; border-top: 2px solid #e5e7eb;">
          <p style="color: #6b7280; font-size: 14px; margin: 0;">Payment Terms: ${po.paymentTerms}</p>
          <p style="color: #6b7280; font-size: 14px; margin: 8px 0 0 0;">Warehouse: ${po.warehouse}</p>
        </div>
      </div>

      <div style="background: #f9fafb; padding: 24px; text-align: center; border-top: 1px solid #e5e7eb;">
        <p style="margin: 0; color: #6b7280; font-size: 12px;">
          This purchase order was generated by Woo Inventory Management System
        </p>
        <p style="margin: 8px 0 0 0; color: #9ca3af; font-size: 11px;">
          © ${new Date().getFullYear()} Woo Inventory. All rights reserved.
        </p>
      </div>
    </div>
  `;
}

/**
 * Generate Low Stock Alert email HTML
 */
export function generateLowStockEmail(products: any[]): string {
  const productsHtml = products.map(product => `
    <tr>
      <td style="padding: 12px; border-bottom: 1px solid #e5e7eb;">${product.name}</td>
      <td style="padding: 12px; border-bottom: 1px solid #e5e7eb; text-align: center;">${product.sku}</td>
      <td style="padding: 12px; border-bottom: 1px solid #e5e7eb; text-align: center; color: #ef4444; font-weight: 600;">${product.currentStock}</td>
      <td style="padding: 12px; border-bottom: 1px solid #e5e7eb; text-align: center;">${product.reorderLevel}</td>
    </tr>
  `).join('');

  return `
    <div style="font-family: Arial, sans-serif; max-width: 700px; margin: 0 auto; background: #ffffff;">
      <div style="background: linear-gradient(135deg, #ef4444 0%, #dc2626 100%); padding: 32px; text-align: center;">
        <h1 style="color: white; margin: 0; font-size: 28px;">⚠️ Low Stock Alert</h1>
        <p style="color: #fee2e2; margin: 8px 0 0 0; font-size: 14px;">Immediate attention required</p>
      </div>
      
      <div style="padding: 32px;">
        <p style="font-size: 16px; color: #111827; margin: 0 0 24px 0;">
          The following products are running low on stock and need to be reordered:
        </p>

        <table style="width: 100%; border-collapse: collapse; margin: 24px 0;">
          <thead>
            <tr style="background: #fef2f2;">
              <th style="padding: 12px; text-align: left; color: #991b1b; font-size: 12px; text-transform: uppercase; letter-spacing: 1px;">Product</th>
              <th style="padding: 12px; text-align: center; color: #991b1b; font-size: 12px; text-transform: uppercase; letter-spacing: 1px;">SKU</th>
              <th style="padding: 12px; text-align: center; color: #991b1b; font-size: 12px; text-transform: uppercase; letter-spacing: 1px;">Stock</th>
              <th style="padding: 12px; text-align: center; color: #991b1b; font-size: 12px; text-transform: uppercase; letter-spacing: 1px;">Reorder Level</th>
            </tr>
          </thead>
          <tbody>
            ${productsHtml}
          </tbody>
        </table>

        <div style="margin-top: 32px; padding: 16px; background: #fef3c7; border-left: 4px solid #f59e0b; border-radius: 4px;">
          <p style="margin: 0; color: #92400e; font-size: 14px;">
            <strong>Action Required:</strong> Please create purchase orders for these products to avoid stockouts.
          </p>
        </div>
      </div>

      <div style="background: #f9fafb; padding: 24px; text-align: center; border-top: 1px solid #e5e7eb;">
        <p style="margin: 0; color: #6b7280; font-size: 12px;">
          This alert was generated by Woo Inventory Management System
        </p>
      </div>
    </div>
  `;
}
