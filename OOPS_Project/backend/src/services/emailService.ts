import nodemailer from 'nodemailer';
import dotenv from 'dotenv';

dotenv.config();

const SMTP_HOST = process.env.SMTP_HOST;
const SMTP_PORT = parseInt(process.env.SMTP_PORT || '587');
const SMTP_SECURE = process.env.SMTP_SECURE === 'true' || process.env.SMTP_PORT === '465';
const SMTP_USER = process.env.SMTP_USER;
const SMTP_PASS = process.env.SMTP_PASS;
const SMTP_FROM = process.env.SMTP_FROM || SMTP_USER || 'noreply@oops-platform.com';

class EmailService {
	private transporter: nodemailer.Transporter | null = null;

	constructor() {
		// Only create transporter if SMTP is configured
		if (SMTP_HOST && SMTP_USER && SMTP_PASS) {
			try {
				this.transporter = nodemailer.createTransport({
					host: SMTP_HOST,
					port: SMTP_PORT,
					secure: SMTP_SECURE, // true for 465, false for other ports
					auth: {
						user: SMTP_USER,
						pass: SMTP_PASS,
					},
				});
				console.log('[EMAIL] SMTP transporter configured');
			} catch (error) {
				console.error('[EMAIL] Failed to create transporter:', error);
				this.transporter = null;
			}
		} else {
			console.warn('[EMAIL] SMTP not configured (SMTP_HOST, SMTP_USER, SMTP_PASS not set). Email sending disabled.');
		}
	}

	async sendOtp(to: string, code: string): Promise<boolean> {
		if (!this.transporter) {
			// Fallback to console logging if SMTP not configured
			console.log(`[OTP -> email] ${to}: ${code}`);
			console.log('[EMAIL] SMTP not configured. OTP would be sent to:', to);
			return false;
		}

		try {
			const mailOptions = {
				from: SMTP_FROM,
				to: to,
				subject: 'Your OTP Code - OOPS Platform',
				html: `
					<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
						<h2 style="color: #333;">Your OTP Code</h2>
						<p>Hello,</p>
						<p>Your One-Time Password (OTP) for registration on OOPS Platform is:</p>
						<div style="background-color: #f4f4f4; padding: 20px; text-align: center; margin: 20px 0;">
							<h1 style="color: #007bff; font-size: 32px; margin: 0; letter-spacing: 5px;">${code}</h1>
						</div>
						<p>This code will expire in 10 minutes.</p>
						<p>If you didn't request this code, please ignore this email.</p>
						<hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
						<p style="color: #666; font-size: 12px;">This is an automated message. Please do not reply to this email.</p>
					</div>
				`,
				text: `Your OTP Code: ${code}\n\nThis code will expire in 10 minutes.\n\nIf you didn't request this code, please ignore this message.`,
			};

			const info = await this.transporter.sendMail(mailOptions);
			console.log('[EMAIL] OTP sent successfully to', to, 'Message ID:', info.messageId);
			return true;
		} catch (error: any) {
			console.error('[EMAIL] Failed to send OTP to', to, ':', error?.message || error);
			// Fallback to console logging
			console.log(`[OTP -> email] ${to}: ${code}`);
			return false;
		}
	}

	async sendPasswordResetOtp(to: string, code: string): Promise<boolean> {
		console.log('[EMAIL] sendPasswordResetOtp called with to:', to, 'code:', code);
		if (!this.transporter) {
			// Fallback to console logging if SMTP not configured
			console.log(`[Password Reset OTP -> email] ${to}: ${code}`);
			console.log('[EMAIL] SMTP not configured. Password reset OTP would be sent to:', to);
			return false;
		}

		try {
			const mailOptions = {
				from: SMTP_FROM,
				to: to,
				subject: 'Password Reset Code - OOPS Platform',
				html: `
					<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
						<h2 style="color: #333;">Password Reset Request</h2>
						<p>Hello,</p>
						<p>You requested to reset your password on OOPS Platform. Your verification code is:</p>
						<div style="background-color: #f4f4f4; padding: 20px; text-align: center; margin: 20px 0;">
							<h1 style="color: #007bff; font-size: 32px; margin: 0; letter-spacing: 5px;">${code}</h1>
						</div>
						<p>This code will expire in 10 minutes.</p>
						<p>If you didn't request a password reset, please ignore this email and your password will remain unchanged.</p>
						<hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
						<p style="color: #666; font-size: 12px;">This is an automated message. Please do not reply to this email.</p>
					</div>
				`,
				text: `Password Reset Code: ${code}\n\nThis code will expire in 10 minutes.\n\nIf you didn't request a password reset, please ignore this email and your password will remain unchanged.`,
			};

			console.log('[EMAIL] Attempting to send password reset email:', { from: SMTP_FROM, to: to, subject: mailOptions.subject });
			const info = await this.transporter.sendMail(mailOptions);
			console.log('[EMAIL] Password reset OTP sent successfully to', to, 'Message ID:', info.messageId, 'Accepted recipients:', info.accepted, 'Rejected recipients:', info.rejected);
			return true;
		} catch (error: any) {
			console.error('[EMAIL] Failed to send password reset OTP to', to, ':', error?.message || error);
			// Fallback to console logging
			console.log(`[Password Reset OTP -> email] ${to}: ${code}`);
			return false;
		}
	}

	async sendDeliveryConfirmation(to: string, orderId: string, orderDetails: {
		items: Array<{ title: string; qty: number; unitPrice: number }>;
		total: number;
		deliveryAddress?: { street?: string; city?: string; state?: string; zipCode?: string; country?: string };
		trackingNumber?: string;
		carrier?: string;
		isPickup?: boolean;
	}): Promise<boolean> {
		if (!this.transporter) {
			// Fallback to console logging if SMTP not configured
			console.log(`[Delivery Confirmation -> email] ${to}: Order #${orderId} has been delivered`);
			console.log('[EMAIL] SMTP not configured. Delivery confirmation would be sent to:', to);
			return false;
		}

		try {
			const itemsHtml = orderDetails.items.map(item => `
				<tr>
					<td style="padding: 12px; border-bottom: 1px solid #eee;">${item.title}</td>
					<td style="padding: 12px; border-bottom: 1px solid #eee; text-align: center;">${item.qty}</td>
					<td style="padding: 12px; border-bottom: 1px solid #eee; text-align: right;">₹${item.unitPrice.toFixed(2)}</td>
					<td style="padding: 12px; border-bottom: 1px solid #eee; text-align: right;">₹${(item.qty * item.unitPrice).toFixed(2)}</td>
				</tr>
			`).join('');

			const deliveryInfo = orderDetails.isPickup 
				? '<p><strong>Delivery Type:</strong> Pickup</p>'
				: orderDetails.deliveryAddress 
					? `
						<p><strong>Delivery Address:</strong></p>
						<p style="margin-left: 20px;">
							${orderDetails.deliveryAddress.street || ''}<br>
							${orderDetails.deliveryAddress.city || ''}, ${orderDetails.deliveryAddress.state || ''} ${orderDetails.deliveryAddress.zipCode || ''}<br>
							${orderDetails.deliveryAddress.country || ''}
						</p>
					`
					: '';

			const trackingInfo = orderDetails.trackingNumber 
				? `
					<p><strong>Tracking Number:</strong> ${orderDetails.trackingNumber}</p>
					${orderDetails.carrier ? `<p><strong>Carrier:</strong> ${orderDetails.carrier}</p>` : ''}
				`
				: '';

			const mailOptions = {
				from: SMTP_FROM,
				to: to,
				subject: `Order #${orderId} Delivered - OOPS Platform`,
				html: `
					<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
						<div style="background-color: #4CAF50; color: white; padding: 20px; border-radius: 8px 8px 0 0; text-align: center;">
							<h1 style="margin: 0; font-size: 24px;">✓ Order Delivered!</h1>
						</div>
						<div style="background-color: #f9f9f9; padding: 20px; border: 1px solid #ddd; border-top: none; border-radius: 0 0 8px 8px;">
							<p style="font-size: 16px; color: #333;">Hello,</p>
							<p style="font-size: 16px; color: #333;">Great news! Your order <strong>#${orderId}</strong> has been successfully delivered.</p>
							
							<div style="background-color: white; padding: 20px; margin: 20px 0; border-radius: 8px; border: 1px solid #ddd;">
								<h2 style="margin-top: 0; color: #333; font-size: 18px;">Order Summary</h2>
								<table style="width: 100%; border-collapse: collapse;">
									<thead>
										<tr style="background-color: #f5f5f5;">
											<th style="padding: 12px; text-align: left; border-bottom: 2px solid #ddd;">Item</th>
											<th style="padding: 12px; text-align: center; border-bottom: 2px solid #ddd;">Quantity</th>
											<th style="padding: 12px; text-align: right; border-bottom: 2px solid #ddd;">Unit Price</th>
											<th style="padding: 12px; text-align: right; border-bottom: 2px solid #ddd;">Total</th>
										</tr>
									</thead>
									<tbody>
										${itemsHtml}
									</tbody>
									<tfoot>
										<tr>
											<td colspan="3" style="padding: 12px; text-align: right; font-weight: bold; border-top: 2px solid #ddd;">Total:</td>
											<td style="padding: 12px; text-align: right; font-weight: bold; border-top: 2px solid #ddd;">₹${orderDetails.total.toFixed(2)}</td>
										</tr>
									</tfoot>
								</table>
							</div>

							<div style="background-color: white; padding: 20px; margin: 20px 0; border-radius: 8px; border: 1px solid #ddd;">
								<h2 style="margin-top: 0; color: #333; font-size: 18px;">Delivery Information</h2>
								${deliveryInfo}
								${trackingInfo}
							</div>

							<div style="background-color: #fff7ed; padding: 15px; margin: 20px 0; border-radius: 8px; border-left: 4px solid #f59e0b;">
								<p style="margin: 0; color: #92400e;">
									<strong>💡 Next Steps:</strong> We hope you're satisfied with your purchase! Please consider leaving a review for the products you received. Your feedback helps us improve our service.
								</p>
							</div>

							<p style="color: #666; font-size: 14px; margin-top: 30px;">
								If you have any questions or concerns about your order, please don't hesitate to contact our support team.
							</p>

							<hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;">
							<p style="color: #999; font-size: 12px; text-align: center;">
								This is an automated message. Please do not reply to this email.<br>
								© OOPS Platform - Your trusted marketplace
							</p>
						</div>
					</div>
				`,
				text: `
Order Delivered - Order #${orderId}

Hello,

Great news! Your order #${orderId} has been successfully delivered.

Order Summary:
${orderDetails.items.map(item => `- ${item.title} (Qty: ${item.qty}) - ₹${item.unitPrice.toFixed(2)} each = ₹${(item.qty * item.unitPrice).toFixed(2)}`).join('\n')}

Total: ₹${orderDetails.total.toFixed(2)}

Delivery Information:
${orderDetails.isPickup ? 'Delivery Type: Pickup' : orderDetails.deliveryAddress ? `Delivery Address:\n${orderDetails.deliveryAddress.street || ''}\n${orderDetails.deliveryAddress.city || ''}, ${orderDetails.deliveryAddress.state || ''} ${orderDetails.deliveryAddress.zipCode || ''}\n${orderDetails.deliveryAddress.country || ''}` : ''}
${orderDetails.trackingNumber ? `Tracking Number: ${orderDetails.trackingNumber}${orderDetails.carrier ? `\nCarrier: ${orderDetails.carrier}` : ''}` : ''}

Next Steps: We hope you're satisfied with your purchase! Please consider leaving a review for the products you received.

If you have any questions or concerns about your order, please contact our support team.

This is an automated message. Please do not reply to this email.
© OOPS Platform
				`.trim(),
			};

			const info = await this.transporter.sendMail(mailOptions);
			console.log('[EMAIL] Delivery confirmation sent successfully to', to, 'Message ID:', info.messageId);
			return true;
		} catch (error: any) {
			console.error('[EMAIL] Failed to send delivery confirmation to', to, ':', error?.message || error);
			// Fallback to console logging
			console.log(`[Delivery Confirmation -> email] ${to}: Order #${orderId} has been delivered`);
			return false;
		}
	}
}

export const emailService = new EmailService();

