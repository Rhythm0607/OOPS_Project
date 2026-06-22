import { emailService } from './emailService.js';
import { smsService } from './smsService.js';

type Channel = 'sms' | 'email';

interface SendOtpInput { channel: Channel; destination: string }
interface VerifyOtpInput { destination: string; code: string }

class InMemoryOtpService {
	private store = new Map<string, string>();

	async sendOtp(input: SendOtpInput): Promise<void> {
		const code = Math.floor(100000 + Math.random() * 900000).toString();
		this.store.set(input.destination, code);
		
		// Actually send OTP via email or SMS using the existing services
		try {
			if (input.channel === 'email') {
				await emailService.sendOtp(input.destination, code);
			} else if (input.channel === 'sms') {
				await smsService.sendOtp(input.destination, code);
			}
			
			// Always log for debugging (even if actual sending succeeded)
			console.log(`[OTP -> ${input.channel}] ${input.destination}: ${code}`);
		} catch (error: any) {
			// Log error but don't fail - code is still stored and can be verified
			console.error(`[OTP] Error sending ${input.channel} to ${input.destination}:`, error?.message || error);
			// Still log the code for debugging
			console.log(`[OTP -> ${input.channel}] ${input.destination}: ${code}`);
		}
	}

	async verifyOtp(input: VerifyOtpInput): Promise<boolean> {
		const code = this.store.get(input.destination);
		const ok = !!code && code === input.code;
		if (ok) this.store.delete(input.destination);
		return ok;
	}

	peek(destination: string): string | undefined {
		return this.store.get(destination);
	}
}

export const otpService = new InMemoryOtpService();
export type { SendOtpInput, VerifyOtpInput };
