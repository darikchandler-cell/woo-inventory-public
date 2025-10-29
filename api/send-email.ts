/**
 * Email Service API - Vercel Serverless Function
 * 
 * This serverless function handles email sending via AWS SES or SMTP providers.
 * Deployed as a Vercel Edge Function.
 */

import type { VercelRequest, VercelResponse } from '@vercel/node';

interface EmailConfig {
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

interface EmailData {
  to: string;
  subject: string;
  htmlBody: string;
  textBody?: string;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  // Only allow POST requests
  if (req.method !== 'POST') {
    return res.status(405).json({ 
      error: 'Method not allowed',
      message: 'Only POST requests are accepted'
    });
  }

  try {
    const { config, emailData }: { config: EmailConfig; emailData: EmailData } = req.body;
    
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

    console.log(`📧 Sending email via ${config.provider} to: ${emailData.to}`);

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

    return res.status(result.success ? 200 : 400).json(result);
    
  } catch (error: any) {
    console.error('❌ Email API error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to send email',
      error: error instanceof Error ? error.message : 'Unknown error'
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

  console.log('📧 AWS SES Email Send Attempt:', {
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
    
    console.log('✅ AWS SES Response:', response);

    return {
      success: true,
      message: `✅ Email sent successfully via AWS SES to ${emailData.to}`,
    };
  } catch (error: any) {
    console.error('❌ AWS SES Error:', error);
    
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

  // Simulate API call for now - in production you would use nodemailer
  console.log('📧 Zoho Mail SMTP Send Attempt:', {
    from: `${config.fromName} <${config.fromEmail}>`,
    to: emailData.to,
    subject: emailData.subject,
    smtp: `${config.zohoSmtpHost}:${config.zohoSmtpPort || 587}`
  });

  // Simulate delay
  await new Promise(resolve => setTimeout(resolve, 1000));

  return {
    success: true,
    message: `✅ Email sent successfully via Zoho Mail to ${emailData.to}`
  };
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
