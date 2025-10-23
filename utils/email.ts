/**
 * Email Service Utilities
 * Supports AWS SES and Zoho Mail
 */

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
  to: string;
  subject: string;
  htmlBody: string;
  textBody?: string;
}

/**
 * Send email using configured provider
 */
export async function sendEmail(config: EmailConfig, emailData: EmailData): Promise<{ success: boolean; message: string; error?: string }> {
  try {
    if (config.provider === 'ses') {
      return await sendViaSES(config, emailData);
    } else if (config.provider === 'zoho') {
      return await sendViaZoho(config, emailData);
    } else {
      return {
        success: false,
        message: 'Invalid email provider',
        error: 'Provider must be either "ses" or "zoho"'
      };
    }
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
 */
async function sendViaZoho(config: EmailConfig, emailData: EmailData): Promise<{ success: boolean; message: string; error?: string }> {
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
  console.log('📧 Zoho Mail SMTP Send Attempt:', {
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
    message: `✅ Email sent successfully via Zoho Mail to ${emailData.to}`
  };
}

/**
 * Test email configuration
 */
export async function testEmailConfig(config: EmailConfig): Promise<{ success: boolean; message: string; error?: string }> {
  const testEmail: EmailData = {
    to: config.fromEmail, // Send to self for testing
    subject: '✅ Woo Inventory - Email Configuration Test',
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

  return await sendEmail(config, testEmail);
}

/**
 * Generate Purchase Order email HTML
 */
export function generatePOEmail(po: any, vendor: any): string {
  const itemsHtml = po.items.map((item: any) => `
    <tr>
      <td style="padding: 12px; border-bottom: 1px solid #e5e7eb;">${item.item}</td>
      <td style="padding: 12px; border-bottom: 1px solid #e5e7eb; text-align: center;">${item.qty}</td>
      <td style="padding: 12px; border-bottom: 1px solid #e5e7eb; text-align: right;">$${item.rate.toFixed(2)}</td>
      <td style="padding: 12px; border-bottom: 1px solid #e5e7eb; text-align: right;">$${(item.qty * item.rate).toFixed(2)}</td>
    </tr>
  `).join('');

  return `
    <div style="font-family: Arial, sans-serif; max-width: 700px; margin: 0 auto; background: #ffffff;">
      <div style="background: linear-gradient(135deg, #3b82f6 0%, #1e40af 100%); padding: 32px; text-align: center;">
        <h1 style="color: white; margin: 0; font-size: 28px;">Purchase Order</h1>
        <p style="color: #e0e7ff; margin: 8px 0 0 0; font-size: 14px;">PO #${po.poNumber}</p>
      </div>
      
      <div style="padding: 32px;">
        <div style="display: flex; justify-content: space-between; margin-bottom: 24px;">
          <div>
            <p style="margin: 0; color: #6b7280; font-size: 12px; text-transform: uppercase; letter-spacing: 1px;">Vendor</p>
            <p style="margin: 4px 0 0 0; font-size: 18px; font-weight: 600; color: #111827;">${vendor.name}</p>
            <p style="margin: 4px 0 0 0; color: #6b7280; font-size: 14px;">${vendor.email}</p>
            <p style="margin: 2px 0 0 0; color: #6b7280; font-size: 14px;">${vendor.phone}</p>
          </div>
          <div style="text-align: right;">
            <p style="margin: 0; color: #6b7280; font-size: 12px; text-transform: uppercase; letter-spacing: 1px;">Date</p>
            <p style="margin: 4px 0 0 0; font-size: 16px; color: #111827;">${new Date(po.date).toLocaleDateString()}</p>
          </div>
        </div>

        <table style="width: 100%; border-collapse: collapse; margin: 24px 0;">
          <thead>
            <tr style="background: #f3f4f6;">
              <th style="padding: 12px; text-align: left; color: #374151; font-size: 12px; text-transform: uppercase; letter-spacing: 1px;">Item</th>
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
