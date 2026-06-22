import nodemailer from 'nodemailer';
import dotenv from 'dotenv';

dotenv.config();

const SMTP_HOST = process.env.SMTP_HOST;
const SMTP_PORT = parseInt(process.env.SMTP_PORT || '587');
const SMTP_SECURE = process.env.SMTP_SECURE === 'true' || process.env.SMTP_PORT === '465';
const SMTP_USER = process.env.SMTP_USER;
const SMTP_PASS = process.env.SMTP_PASS;
const SMTP_FROM = process.env.SMTP_FROM || SMTP_USER || 'noreply@oops-platform.com';

type Channel = 'sms' | 'email';

class NotificationService {
	private transporter: nodemailer.Transporter | null = null;

	constructor() {
		// Only create transporter if SMTP is configured
		if (SMTP_HOST && SMTP_USER && SMTP_PASS) {
			try {
				this.transporter = nodemailer.createTransport({
					host: SMTP_HOST,
					port: SMTP_PORT,
					secure: SMTP_SECURE,
					auth: {
						user: SMTP_USER,
						pass: SMTP_PASS,
					},
				});
				console.log('[NOTIFICATION] SMTP transporter configured');
			} catch (error) {
				console.error('[NOTIFICATION] Failed to create transporter:', error);
				this.transporter = null;
			}
		}
	}

	async send(channel: Channel, to: string, subjectOrText: string, body?: string): Promise<void> {
		if (channel === 'sms') {
			console.log(`[SMS] to=${to} text=${subjectOrText}`);
			return;
		}
		
		// For email channel, send actual emails
		if (channel === 'email') {
			if (!this.transporter) {
				// Fallback to console logging if SMTP not configured
				console.log(`[EMAIL] to=${to} subject=${subjectOrText} body=${body ?? ''}`);
				return;
			}

			try {
				await this.transporter.sendMail({
					from: SMTP_FROM,
					to: to,
					subject: subjectOrText,
					text: body || subjectOrText,
					html: body ? body.replace(/\n/g, '<br>') : subjectOrText.replace(/\n/g, '<br>'),
				});
				console.log(`[EMAIL] Sent to ${to}: ${subjectOrText}`);
			} catch (error: any) {
				console.error(`[EMAIL] Failed to send to ${to}:`, error?.message || error);
				console.log(`[EMAIL] to=${to} subject=${subjectOrText} body=${body ?? ''}`);
			}
		}
	}
}

export const notificationService = new NotificationService();
