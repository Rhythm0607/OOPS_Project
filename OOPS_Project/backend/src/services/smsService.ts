import twilio from 'twilio';
import dotenv from 'dotenv';

dotenv.config();

const TWILIO_ACCOUNT_SID = process.env.TWILIO_ACCOUNT_SID;
const TWILIO_AUTH_TOKEN = process.env.TWILIO_AUTH_TOKEN;
const TWILIO_PHONE_NUMBER = process.env.TWILIO_PHONE_NUMBER;

/**
 * Formats a phone number to E.164 format for India (+91)
 * Handles various input formats:
 * - 9123456789 -> +919123456789
 * - 09123456789 -> +919123456789
 * - 919123456789 -> +919123456789
 * - +919123456789 -> +919123456789
 */
function formatIndianPhoneNumber(phone: string): string {
	// Remove all spaces, dashes, and other non-digit characters except +
	let cleaned = phone.replace(/[\s\-\(\)]/g, '');
	
	// If it already starts with +, check if it's a valid Indian number
	if (cleaned.startsWith('+')) {
		// If it's already +91XXXXXXXXXX (13 chars: +91 + 10 digits), return as is
		if (cleaned.startsWith('+91') && cleaned.length === 13) {
			return cleaned;
		}
		// If it's +91 but wrong length, try to fix
		if (cleaned.startsWith('+91')) {
			const numberPart = cleaned.substring(3);
			// Remove leading zeros from the number part
			const cleanNumber = numberPart.replace(/^0+/, '');
			if (cleanNumber.length === 10) {
				return `+91${cleanNumber}`;
			}
		}
		// If it starts with + but not +91, return as is (might be another country)
		return cleaned;
	}
	
	// Check if it's 11 digits starting with 0 (common Indian format: 0XXXXXXXXXX)
	if (cleaned.length === 11 && cleaned.startsWith('0')) {
		const numberPart = cleaned.substring(1);
		if (numberPart.length === 10 && /^\d+$/.test(numberPart)) {
			return `+91${numberPart}`;
		}
	}
	
	// Remove leading zeros (for cases like 09123456789)
	cleaned = cleaned.replace(/^0+/, '');
	
	// If it starts with 91 (country code without +)
	if (cleaned.startsWith('91') && cleaned.length >= 12) {
		const numberPart = cleaned.substring(2);
		// Remove any additional leading zeros
		const cleanNumber = numberPart.replace(/^0+/, '');
		if (cleanNumber.length === 10) {
			return `+91${cleanNumber}`;
		}
		// If the full number is 12 digits, it might be correct
		if (cleaned.length === 12) {
			return `+${cleaned}`;
		}
	}
	
	// If it's a 10-digit number, assume it's an Indian number and add +91
	if (cleaned.length === 10 && /^\d+$/.test(cleaned)) {
		return `+91${cleaned}`;
	}
	
	// Default: just add + if not present
	return cleaned.startsWith('+') ? cleaned : `+${cleaned}`;
}

class SmsService {
	private client: twilio.Twilio | null = null;

	constructor() {
		// Only create Twilio client if credentials are configured
		if (TWILIO_ACCOUNT_SID && TWILIO_AUTH_TOKEN && TWILIO_PHONE_NUMBER) {
			try {
				this.client = twilio(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN);
				console.log('[SMS] Twilio client configured');
			} catch (error) {
				console.error('[SMS] Failed to create Twilio client:', error);
				this.client = null;
			}
		} else {
			console.warn('[SMS] Twilio not configured (TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_PHONE_NUMBER not set). SMS sending disabled.');
		}
	}

	async sendOtp(to: string, code: string): Promise<boolean> {
		if (!this.client || !TWILIO_PHONE_NUMBER) {
			// Fallback to console logging if Twilio not configured
			console.log(`[OTP -> sms] ${to}: ${code}`);
			console.log('[SMS] Twilio not configured. OTP would be sent to:', to);
			return false;
		}

		try {
			// Format phone number properly for India (+91)
			const formattedPhone = formatIndianPhoneNumber(to);
			console.log('[SMS] Formatting phone number:', to, '->', formattedPhone);

			const message = await this.client.messages.create({
				body: `Your OTP code for OOPS Platform registration is: ${code}. This code will expire in 10 minutes.`,
				from: TWILIO_PHONE_NUMBER,
				to: formattedPhone,
			});

			console.log('[SMS] OTP sent successfully to', formattedPhone, 'SID:', message.sid);
			return true;
		} catch (error: any) {
			console.error('[SMS] Failed to send OTP to', to, ':', error?.message || error);
			// Log more details about the error
			if (error?.code) {
				console.error('[SMS] Twilio error code:', error.code);
			}
			// Fallback to console logging
			console.log(`[OTP -> sms] ${to}: ${code}`);
			return false;
		}
	}
}

export const smsService = new SmsService();

