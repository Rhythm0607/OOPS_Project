import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '../shared/api';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { Input } from '../components/Input';

export function Payment() {
	const { transactionId } = useParams<{ transactionId: string }>();
	const navigate = useNavigate();
	const [loading, setLoading] = useState(true);
	const [processing, setProcessing] = useState(false);
	const [paymentData, setPaymentData] = useState<any>(null);
	const [error, setError] = useState<string | undefined>();
	const [success, setSuccess] = useState(false);
	
	const [cardNumber, setCardNumber] = useState('');
	const [cardHolder, setCardHolder] = useState('');
	const [expiryDate, setExpiryDate] = useState('');
	const [cvv, setCvv] = useState('');

	useEffect(() => {
		if (!transactionId) {
			setError('Invalid payment session');
			setLoading(false);
			return;
		}

		loadPaymentSession();
	}, [transactionId]);

	async function loadPaymentSession() {
		try {
			const res = await api.get(`/payment/${transactionId}`);
			setPaymentData(res.data);
			
			if (res.data.status === 'paid') {
				setSuccess(true);
			}
		} catch (e: any) {
			setError(e?.response?.data?.error || 'Failed to load payment session');
		} finally {
			setLoading(false);
		}
	}

	function formatCardNumber(value: string) {
		// Remove all non-digits
		const digits = value.replace(/\D/g, '');
		// Add spaces every 4 digits
		return digits.match(/.{1,4}/g)?.join(' ') || digits;
	}

	function handleCardNumberChange(e: React.ChangeEvent<HTMLInputElement>) {
		const formatted = formatCardNumber(e.target.value);
		if (formatted.replace(/\s/g, '').length <= 19) {
			setCardNumber(formatted);
		}
	}

	function handleExpiryChange(e: React.ChangeEvent<HTMLInputElement>) {
		let value = e.target.value.replace(/\D/g, '');
		if (value.length >= 2) {
			value = value.substring(0, 2) + '/' + value.substring(2, 4);
		}
		if (value.length <= 5) {
			setExpiryDate(value);
		}
	}

	async function handlePayment() {
		if (!cardNumber || !cardHolder || !expiryDate || !cvv) {
			setError('Please fill in all fields');
			return;
		}

		const cardNumberDigits = cardNumber.replace(/\s/g, '');
		if (cardNumberDigits.length < 13 || cardNumberDigits.length > 19) {
			setError('Invalid card number');
			return;
		}

		if (!/^\d{2}\/\d{2}$/.test(expiryDate)) {
			setError('Invalid expiry date (use MM/YY format)');
			return;
		}

		if (!/^\d{3,4}$/.test(cvv)) {
			setError('Invalid CVV');
			return;
		}

		setProcessing(true);
		setError(undefined);

		try {
			const res = await api.post(`/payment/${transactionId}/process`, {
				cardNumber: cardNumberDigits,
				cardHolder,
				expiryDate,
				cvv,
			});

			if (res.data.success) {
				// Update order payment status
				try {
					// Find order by transaction ID and update payment status
					const ordersRes = await api.get('/orders');
					const orders = ordersRes.data.orders || [];
					const order = orders.find((o: any) => o.payment?.transactionId === transactionId);
					
					if (order) {
						await api.post(`/orders/${order.id}/payment/complete`, {
							transactionId,
						});
					}
				} catch (e) {
					console.error('Failed to update order payment status', e);
				}
				
				setSuccess(true);
				// Redirect to orders page after 2 seconds
				setTimeout(() => {
					navigate('/orders');
				}, 2000);
			} else {
				setError(res.data.message || 'Payment failed. Please try again.');
			}
		} catch (e: any) {
			setError(e?.response?.data?.error || e?.response?.data?.message || 'Payment failed. Please try again.');
		} finally {
			setProcessing(false);
		}
	}

	if (loading) {
		return (
			<div className="grid" style={{ gap: 16, maxWidth: 600, margin: '0 auto' }}>
				<Card>
					<p>Loading payment session...</p>
				</Card>
			</div>
		);
	}

	if (error && !paymentData) {
		return (
			<div className="grid" style={{ gap: 16, maxWidth: 600, margin: '0 auto' }}>
				<Card>
					<h2 style={{ marginTop: 0, color: '#ef4444' }}>Payment Error</h2>
					<p>{error}</p>
					<Button onClick={() => navigate('/orders')}>Go to Orders</Button>
				</Card>
			</div>
		);
	}

	if (success) {
		return (
			<div className="grid" style={{ gap: 16, maxWidth: 600, margin: '0 auto' }}>
				<Card style={{ textAlign: 'center' }}>
					<div style={{ fontSize: '4em', marginBottom: 16 }}>✅</div>
					<h2 style={{ marginTop: 0, color: '#10b981' }}>Payment Successful!</h2>
					<p>Your payment has been processed successfully.</p>
					<p className="subtitle">Transaction ID: {transactionId}</p>
					<p className="subtitle">Redirecting to orders...</p>
				</Card>
			</div>
		);
	}

	return (
		<div className="grid" style={{ gap: 16, maxWidth: 600, margin: '0 auto' }}>
			<Card>
				<h2 style={{ marginTop: 0 }}>Complete Payment</h2>
				
				{paymentData && (
					<div style={{ 
						marginBottom: 24, 
						padding: 16, 
						backgroundColor: '#f9fafb', 
						borderRadius: 8 
					}}>
						<div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
							<span>Order ID:</span>
							<strong>{paymentData.orderId}</strong>
						</div>
						<div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
							<span>Amount:</span>
							<strong>₹{paymentData.amount.toFixed(2)}</strong>
						</div>
						<div style={{ display: 'flex', justifyContent: 'space-between' }}>
							<span>Status:</span>
							<strong style={{ color: paymentData.status === 'paid' ? '#10b981' : '#f59e0b' }}>
								{paymentData.status.toUpperCase()}
							</strong>
						</div>
					</div>
				)}

				{error && (
					<div style={{ 
						marginBottom: 16, 
						padding: 12, 
						backgroundColor: '#fee', 
						borderRadius: 8,
						color: '#ef4444'
					}}>
						{error}
					</div>
				)}

				<div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
					<div>
						<label style={{ display: 'block', marginBottom: 4, fontWeight: 'bold' }}>
							Card Number
						</label>
						<Input
							type="text"
							placeholder="1234 5678 9012 3456"
							value={cardNumber}
							onChange={handleCardNumberChange}
							maxLength={19}
							disabled={processing}
						/>
					</div>

					<div>
						<label style={{ display: 'block', marginBottom: 4, fontWeight: 'bold' }}>
							Card Holder Name
						</label>
						<Input
							type="text"
							placeholder="John Doe"
							value={cardHolder}
							onChange={(e) => setCardHolder(e.target.value.toUpperCase())}
							disabled={processing}
						/>
					</div>

					<div style={{ display: 'flex', gap: 12 }}>
						<div style={{ flex: 1 }}>
							<label style={{ display: 'block', marginBottom: 4, fontWeight: 'bold' }}>
								Expiry Date
							</label>
							<Input
								type="text"
								placeholder="MM/YY"
								value={expiryDate}
								onChange={handleExpiryChange}
								maxLength={5}
								disabled={processing}
							/>
						</div>
						<div style={{ flex: 1 }}>
							<label style={{ display: 'block', marginBottom: 4, fontWeight: 'bold' }}>
								CVV
							</label>
							<Input
								type="text"
								placeholder="123"
								value={cvv}
								onChange={(e) => {
									const value = e.target.value.replace(/\D/g, '');
									if (value.length <= 4) setCvv(value);
								}}
								maxLength={4}
								disabled={processing}
							/>
						</div>
					</div>

					<div style={{ 
						marginTop: 8, 
						padding: 12, 
						backgroundColor: '#f0f9ff', 
						borderRadius: 8,
						fontSize: '0.85em'
					}}>
						<strong>🔒 Secure Payment</strong>
						<p style={{ margin: '4px 0 0 0' }}>
							This is a demo payment gateway. Your card details are not stored or processed by a real payment provider.
						</p>
					</div>

					<div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
						<Button
							variant="secondary"
							onClick={() => navigate('/orders')}
							disabled={processing}
							style={{ flex: 1 }}
						>
							Cancel
						</Button>
						<Button
							onClick={handlePayment}
							disabled={processing}
							style={{ flex: 2 }}
						>
							{processing ? 'Processing...' : `Pay ₹${paymentData?.amount.toFixed(2) || '0.00'}`}
						</Button>
					</div>
				</div>
			</Card>
		</div>
	);
}

