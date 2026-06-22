/**
 * Calendar Service
 * Handles calendar integration for offline orders and reminders
 * Can integrate with Google Calendar, Outlook, or generate .ics files
 */

export interface CalendarEvent {
	title: string;
	description: string;
	startDate: Date;
	endDate?: Date;
	location?: string;
	reminderMinutes?: number[]; // Minutes before event to send reminder
}

export interface CalendarReminder {
	orderId: string;
	eventDate: Date;
	reminderSent: boolean;
	reminderTime?: Date;
}

class CalendarService {
	/**
	 * Create a calendar event for an offline order
	 */
	async createEvent(event: CalendarEvent): Promise<string> {
		console.log('[CALENDAR] Creating event', {
			title: event.title,
			startDate: event.startDate,
		});

		// In production, this would:
		// 1. Create event in Google Calendar API
		// 2. Or generate .ics file for download
		// 3. Or integrate with Outlook Calendar API

		// For now, return a mock event ID
		const eventId = `cal_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
		
		// Generate .ics file content (iCalendar format)
		const icsContent = this.generateICS(event);
		
		return eventId;
	}

	/**
	 * Generate .ics file content for calendar import (RFC 5545 compliant)
	 * Fixed for Outlook compatibility
	 */
	generateICS(event: CalendarEvent): string {
		const formatDate = (date: Date): string => {
			return date.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
		};

		const start = formatDate(event.startDate);
		const end = event.endDate ? formatDate(event.endDate) : formatDate(new Date(event.startDate.getTime() + 3600000)); // Default 1 hour
		const now = formatDate(new Date());
		const uid = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}@oops-platform.com`;

		// Use CRLF line endings for RFC 5545 compliance (Outlook requires this)
		const CRLF = '\r\n';
		
		let ics = 'BEGIN:VCALENDAR' + CRLF;
		ics += 'VERSION:2.0' + CRLF;
		ics += 'PRODID:-//OOPS Platform//EN' + CRLF;
		ics += 'CALSCALE:GREGORIAN' + CRLF;
		ics += 'METHOD:PUBLISH' + CRLF;
		ics += 'BEGIN:VEVENT' + CRLF;
		ics += `UID:${uid}` + CRLF;
		ics += `DTSTAMP:${now}` + CRLF;
		ics += `DTSTART:${start}` + CRLF;
		ics += `DTEND:${end}` + CRLF;
		ics += `SUMMARY:${this.escapeICS(event.title)}` + CRLF;
		
		// Description with proper line folding (max 75 chars per line)
		const description = this.escapeICS(event.description);
		ics += this.foldLine(`DESCRIPTION:${description}`) + CRLF;
		
		if (event.location) {
			ics += `LOCATION:${this.escapeICS(event.location)}` + CRLF;
		}

		// Add ORGANIZER (required by Outlook)
		ics += 'ORGANIZER;CN=OOPS Platform:mailto:noreply@oops-platform.com' + CRLF;
		
		// Add STATUS
		ics += 'STATUS:CONFIRMED' + CRLF;
		
		// Add SEQUENCE
		ics += 'SEQUENCE:0' + CRLF;

		// Add reminders
		if (event.reminderMinutes && event.reminderMinutes.length > 0) {
			for (const minutes of event.reminderMinutes) {
				ics += 'BEGIN:VALARM' + CRLF;
				ics += `TRIGGER:-PT${minutes}M` + CRLF;
				ics += 'ACTION:DISPLAY' + CRLF;
				ics += `DESCRIPTION:${this.escapeICS(event.title)}` + CRLF;
				ics += 'END:VALARM' + CRLF;
			}
		}

		ics += 'END:VEVENT' + CRLF;
		ics += 'END:VCALENDAR' + CRLF;

		return ics;
	}

	/**
	 * Fold long lines according to RFC 5545 (max 75 chars, fold with space + CRLF)
	 */
	private foldLine(line: string): string {
		if (line.length <= 75) {
			return line;
		}
		
		let folded = '';
		let remaining = line;
		
		while (remaining.length > 75) {
			folded += remaining.substring(0, 75) + '\r\n ';
			remaining = remaining.substring(75);
		}
		
		folded += remaining;
		return folded;
	}

	/**
	 * Escape special characters for ICS format (RFC 5545)
	 */
	private escapeICS(text: string): string {
		return text
			.replace(/\\/g, '\\\\')
			.replace(/;/g, '\\;')
			.replace(/,/g, '\\,')
			.replace(/\n/g, '\\n')
			.replace(/\r/g, '');
	}

	/**
	 * Schedule a reminder for an order
	 */
	async scheduleReminder(orderId: string, reminderDate: Date, reminderMinutes: number = 60): Promise<CalendarReminder> {
		console.log('[CALENDAR] Scheduling reminder', {
			orderId,
			reminderDate,
			reminderMinutes,
		});

		const reminderTime = new Date(reminderDate.getTime() - reminderMinutes * 60000);

		return {
			orderId,
			eventDate: reminderDate,
			reminderSent: false,
			reminderTime,
		};
	}

	/**
	 * Check and send pending reminders
	 */
	async checkReminders(): Promise<CalendarReminder[]> {
		// In production, this would:
		// 1. Query database for orders with scheduledDate in the future
		// 2. Check if reminder should be sent (e.g., 1 hour before)
		// 3. Send reminders via notification service
		// 4. Mark reminders as sent

		console.log('[CALENDAR] Checking reminders');
		return [];
	}

	/**
	 * Generate calendar download URL or data
	 */
	async getCalendarDownload(event: CalendarEvent): Promise<{ url?: string; data?: string; filename: string }> {
		const icsContent = this.generateICS(event);
		const filename = `order-${Date.now()}.ics`;

		// In production, could upload to cloud storage and return URL
		// For now, return data for direct download
		return {
			data: icsContent,
			filename,
		};
	}
}

export const calendarService = new CalendarService();

