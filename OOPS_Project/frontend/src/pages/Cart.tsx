import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../shared/api';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { Input } from '../components/Input';

interface CartLine {
	index: number;
	itemId: string;
	title?: string;
	price?: number;
	originalPrice?: number;
	discountPrice?: number;
	ownerId?: string;
	moq?: number;
	isWholesale?: boolean;
	qty: number;
}

interface SellerGroup {
	sellerId: string;
	sellerName?: string;
	sellerRole?: string;
	isWholesale?: boolean;
	items: CartLine[];
}

interface WholesalerGroup {
	wholesalerId: string;
	sellerId?: string;
	sellerName?: string;
	sellerRole?: string;
	isWholesale?: boolean;
	items: CartLine[];
}

export function Cart() {
	const [lines, setLines] = useState<CartLine[]>([]);
	const [wholesalerGroups, setWholesalerGroups] = useState<WholesalerGroup[]>([]);
	const [sellerGroups, setSellerGroups] = useState<SellerGroup[]>([]);
	const [message, setMessage] = useState<string | undefined>();
	const [showCheckoutModal, setShowCheckoutModal] = useState(false);
	const [paymentMethod, setPaymentMethod] = useState<'cod' | 'online'>('cod');
	const [deliveryType, setDeliveryType] = useState<'home' | 'pickup'>('home');
	const [deliveryAddress, setDeliveryAddress] = useState({
		street: '',
		city: '',
		state: '',
		zipCode: '',
		country: '',
	});
	const [pickupDate, setPickupDate] = useState('');
	const [retailerAddress, setRetailerAddress] = useState<{ street?: string; city?: string; state?: string; zipCode?: string; country?: string } | null>(null);
	const [processingPayment, setProcessingPayment] = useState(false);
	const [userRole, setUserRole] = useState<string>('');
	const [savedAddresses, setSavedAddresses] = useState<Array<{ id: string; street: string; city: string; state: string; zipCode: string; country?: string; label?: string }>>([]);
	const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null);
	const [useNewAddress, setUseNewAddress] = useState(false);

	async function load() {
		const r = await api.get('/cart');
		setLines(r.data.lines || []);
		// Use groupedBySeller if available, otherwise fall back to groupedByWholesaler
		const groups = r.data.groupedBySeller || r.data.groupedByWholesaler || [];
		setSellerGroups(groups);
		setWholesalerGroups(groups); // Keep for backward compatibility
	}

	useEffect(() => { load(); }, []);

	async function updateQty(idx: number, qty: number) {
		try {
			await api.patch(`/cart/lines/${idx}`, { qty });
			load();
		} catch (e: any) {
			setMessage(e?.response?.data?.error || e?.message || 'Failed to update quantity');
		}
	}
	async function removeLine(idx: number) {
		await api.delete(`/cart/lines/${idx}`);
		load();
	}
	
	async function openCheckout() {
		setShowCheckoutModal(true);
		setPaymentMethod('cod');
		setDeliveryType('home');
		setPickupDate('');
		setRetailerAddress(null);
		
		// Load seller address if cart has items from a seller (for pickup orders)
		if (sellerGroups.length > 0 && sellerGroups[0].items.length > 0) {
			const firstItem = sellerGroups[0].items[0];
			if (firstItem.ownerId) {
				try {
					const sellerRes = await api.get(`/users/${firstItem.ownerId}`);
					if (sellerRes.data?.shopAddress) {
						setRetailerAddress(sellerRes.data.shopAddress);
					} else if (sellerRes.data?.address) {
						setRetailerAddress(sellerRes.data.address);
					}
				} catch (e) {
					console.error('Failed to load seller address', e);
				}
			}
		}
		
		// Load user info and saved addresses
		try {
			const token = localStorage.getItem('token');
			if (token && token !== 'MASTER') {
				const userRes = await api.get('/users/me');
				setUserRole(userRes.data.role || '');
				setSavedAddresses(userRes.data.savedAddresses || []);
				
				// Pre-fill with first saved address if available, otherwise use current address
				if (userRes.data.savedAddresses && userRes.data.savedAddresses.length > 0) {
					const firstAddress = userRes.data.savedAddresses[0];
					setSelectedAddressId(firstAddress.id);
					setUseNewAddress(false);
					setDeliveryAddress({
						street: firstAddress.street || '',
						city: firstAddress.city || '',
						state: firstAddress.state || '',
						zipCode: firstAddress.zipCode || '',
						country: firstAddress.country || 'India',
					});
				} else if (userRes.data.address) {
					setSelectedAddressId(null);
					setUseNewAddress(false);
					setDeliveryAddress({
						street: userRes.data.address.street || '',
						city: userRes.data.address.city || '',
						state: userRes.data.address.state || '',
						zipCode: userRes.data.address.zipCode || '',
						country: userRes.data.address.country || 'India',
					});
				} else {
					setSelectedAddressId(null);
					setUseNewAddress(true);
					setDeliveryAddress({ street: '', city: '', state: '', zipCode: '', country: 'India' });
				}
			} else {
				setSelectedAddressId(null);
				setUseNewAddress(true);
				setDeliveryAddress({ street: '', city: '', state: '', zipCode: '', country: 'India' });
			}
		} catch (e) {
			console.error('Failed to load user info', e);
			setSelectedAddressId(null);
			setUseNewAddress(true);
			setDeliveryAddress({ street: '', city: '', state: '', zipCode: '', country: 'India' });
		}
	}

	async function checkout() {
		try {
			setProcessingPayment(true);
			setMessage(undefined);

			// Validate based on delivery type
			if (userRole === 'customer') {
				if (deliveryType === 'home') {
					if (!deliveryAddress.street || !deliveryAddress.city || !deliveryAddress.state || !deliveryAddress.zipCode) {
						setMessage('Please provide a complete delivery address (street, city, state, and zip code are required).');
						setProcessingPayment(false);
						return;
					}
				} else if (deliveryType === 'pickup') {
					if (!pickupDate) {
						setMessage('Please select a pickup date.');
						setProcessingPayment(false);
						return;
					}
					// Try to load retailer address if not available
					if (!retailerAddress && lines.length > 0 && lines[0].ownerId) {
						try {
							const retailerRes = await api.get(`/users/${lines[0].ownerId}`);
							if (retailerRes.data?.address) {
								setRetailerAddress(retailerRes.data.address);
							}
						} catch (e) {
							console.warn('Could not load retailer address, proceeding with pickup order', e);
						}
					}
				}
			}

			const checkoutData: any = {
				paymentMethod,
				deliveryType,
			};

			// Add delivery address based on delivery type
			if (deliveryType === 'home') {
				if (deliveryAddress.street || deliveryAddress.city || userRole === 'customer') {
					checkoutData.delivery = {
						address: deliveryAddress,
					};
				}
			} else if (deliveryType === 'pickup') {
				// For pickup, use retailer's address (or default) and add pickup date
				const pickupAddress = retailerAddress || (lines.length > 0 && lines[0].ownerId ? {
					street: 'Pickup Location',
					city: 'Retailer Location',
					state: 'N/A',
					zipCode: 'N/A',
					country: 'India'
				} : {
					street: 'Store Location',
					city: 'Pickup Location',
					state: 'N/A',
					zipCode: 'N/A',
					country: 'India'
				});
				
				checkoutData.delivery = {
					address: pickupAddress,
					isPickup: true,
				};
				// Set time to 10 AM on the pickup date
				const pickupDateTime = new Date(pickupDate);
				pickupDateTime.setHours(10, 0, 0, 0);
				checkoutData.scheduledDate = pickupDateTime.toISOString();
				checkoutData.pickupDate = pickupDate; // Also include the date as a separate field
			}

			const r = await api.post('/cart/checkout', checkoutData);
			
			// Handle response - can be single order or multiple orders
			const orders = r.data.orders ? r.data.orders : [r.data];
			const orderCount = orders.length;
			
			// Handle online payment - redirect to payment page (only for single order with online payment)
			if (paymentMethod === 'online' && orderCount === 1 && orders[0].payment?.transactionId) {
				setShowCheckoutModal(false);
				// Redirect to payment page
				window.location.href = `/payment/${orders[0].payment.transactionId}`;
				return;
			} else {
				// For pickup orders with pickup date, offer calendar download for each order
				if (deliveryType === 'pickup' && pickupDate) {
					const calendarPromises = orders.map(async (order: any) => {
						if (!order.id) return null;
						try {
							const calendarRes = await api.get(`/orders/${order.id}/calendar`);
							return { orderId: order.id, calendarData: calendarRes.data };
						} catch (e) {
							console.error(`Failed to download calendar for order ${order.id}`, e);
							return { orderId: order.id, calendarData: null };
						}
					});
					
					const calendarResults = await Promise.all(calendarPromises);
					
					// Download calendar files
					calendarResults.forEach((result) => {
						if (result?.calendarData?.data) {
							const blob = new Blob([result.calendarData.data], { type: 'text/calendar' });
							const url = window.URL.createObjectURL(blob);
							const link = document.createElement('a');
							link.href = url;
							link.download = result.calendarData.filename || `order-${result.orderId}-pickup.ics`;
							document.body.appendChild(link);
							link.click();
							document.body.removeChild(link);
							window.URL.revokeObjectURL(url);
						}
					});
					
					// Show success message
					if (orderCount === 1) {
						const order = orders[0];
						if (calendarResults[0]?.calendarData?.googleCalendarUrl) {
							setMessage(
								`Order #${order.id} placed successfully! 📅 ` +
								`<a href="${calendarResults[0].calendarData.googleCalendarUrl}" target="_blank" style="color: var(--primary); text-decoration: underline;">Add to Google Calendar</a> ` +
								`or download .ics file above.`
							);
						} else {
							setMessage(`Order #${order.id} placed successfully! Calendar file downloaded.`);
						}
					} else {
						const orderIds = orders.map((o: any) => `#${o.id}`).join(', ');
						setMessage(`${orderCount} orders placed successfully! (${orderIds}) Calendar files downloaded.`);
					}
				} else {
					// Regular success message
					if (orderCount === 1) {
						setMessage(`Order #${orders[0].id} placed successfully!`);
					} else {
						const orderIds = orders.map((o: any) => `#${o.id}`).join(', ');
						setMessage(`${orderCount} orders placed successfully! (${orderIds})`);
					}
				}
				setShowCheckoutModal(false);
				load();
			}
		} catch (e: any) {
			const errorMsg = e?.response?.data?.error || e?.message || 'Checkout failed';
			setMessage(errorMsg);
			if (e?.response?.data?.wholesalerCount > 1) {
				setMessage(`${errorMsg} Please checkout each wholesaler separately.`);
			}
		} finally {
			setProcessingPayment(false);
		}
	}

	const total = lines.reduce((s, l) => s + (l.price ?? 0) * l.qty, 0);
	// Allow checkout if: no items, OR (only retailers), OR (one wholesaler with any retailers)
	const wholesalerCount = sellerGroups.filter(g => g.isWholesale).length;
	const canCheckout = lines.length > 0 && wholesalerCount <= 1;

	const totalSavings = lines.reduce((s, l) => {
		if (l.discountPrice && l.originalPrice) {
			return s + ((l.originalPrice - l.discountPrice) * l.qty);
		}
		return s;
	}, 0);

	return (
		<div style={{ padding: 'var(--spacing-lg) 0' }}>
			<h1 style={{ fontSize: 'var(--font-size-3xl)', marginBottom: 'var(--spacing-lg)', fontWeight: 700 }}>Shopping Cart</h1>
			
			{message && (
				<div style={{ 
					padding: 'var(--spacing-md)', 
					background: message.includes('failed') || message.includes('Failed') ? 'rgba(220, 53, 69, 0.1)' : 'rgba(40, 167, 69, 0.1)', 
					borderRadius: 'var(--radius)',
					marginBottom: 'var(--spacing-md)',
					color: message.includes('failed') || message.includes('Failed') ? 'var(--error)' : 'var(--success)',
					fontWeight: 500
				}}>
					{message}
				</div>
			)}
			
			{wholesalerCount > 1 && (
				<div className="card" style={{ background: 'rgba(255, 193, 7, 0.1)', border: '1px solid var(--warning)', marginBottom: 'var(--spacing-lg)' }}>
					<strong style={{ color: '#856404' }}>⚠️ Multiple Wholesalers Detected</strong>
					<p style={{ margin: 'var(--spacing-sm) 0 0 0', color: '#856404' }}>
						Your cart contains items from {wholesalerCount} different wholesalers. 
						You can only checkout items from one wholesaler at a time. Please remove items from other wholesalers or checkout separately.
					</p>
				</div>
			)}
			
			{lines.length === 0 ? (
				<div className="empty-state">
					<div className="empty-state-icon">🛒</div>
					<h3>Your cart is empty</h3>
					<p className="subtitle">Add some products to get started!</p>
					<Link to="/customer">
						<Button className="button-primary">Continue Shopping</Button>
					</Link>
				</div>
			) : (
				<div style={{ display: 'grid', gridTemplateColumns: '1fr 350px', gap: 'var(--spacing-lg)' }}>
					{/* Cart Items */}
					<div>
						<div className="card">
							<h2 style={{ marginTop: 0, marginBottom: 'var(--spacing-lg)' }}>Cart Items ({lines.length})</h2>
				
							{sellerGroups.map((group, gIdx) => {
								const groupKey = group.sellerId || (group as any).wholesalerId || `seller-${gIdx}`;
								return (
								<div key={groupKey} style={{ marginBottom: gIdx < sellerGroups.length - 1 ? 'var(--spacing-xl)' : 0 }}>
									{sellerGroups.length > 1 && (
										<h3 style={{ marginBottom: 'var(--spacing-md)', color: 'var(--muted)', fontSize: 'var(--font-size-lg)' }}>
											{group.isWholesale ? 'Wholesaler' : 'Retailer'} {gIdx + 1}
											{group.sellerName && ` - ${group.sellerName}`}
										</h3>
									)}
									{sellerGroups.length === 1 && group.sellerName && (
										<h3 style={{ marginBottom: 'var(--spacing-md)', color: 'var(--muted)', fontSize: 'var(--font-size-lg)' }}>
											{group.isWholesale ? 'Wholesaler' : 'Retailer'}: {group.sellerName}
										</h3>
									)}
									{group.items.map((l) => (
										<div key={l.index} style={{ 
											display: 'flex', 
											gap: 'var(--spacing-md)', 
											padding: 'var(--spacing-md)', 
											borderBottom: '1px solid var(--border-light)',
											marginBottom: 'var(--spacing-md)'
										}}>
											<div style={{ flex: 1 }}>
												<strong style={{ fontSize: 'var(--font-size-lg)', display: 'block', marginBottom: 'var(--spacing-xs)' }}>
													{l.title ?? `Item ${l.itemId}`}
												</strong>
												{l.moq && <div style={{ fontSize: 'var(--font-size-sm)', color: 'var(--muted)', marginBottom: 'var(--spacing-xs)' }}>MOQ: {l.moq} units</div>}
												<div style={{ marginTop: 'var(--spacing-xs)', marginBottom: 'var(--spacing-xs)' }}>
													{l.discountPrice ? (
														<div style={{ display: 'flex', alignItems: 'center', gap: 'var(--spacing-sm)' }}>
															<span style={{ textDecoration: 'line-through', opacity: 0.6, color: 'var(--muted)' }}>₹{l.originalPrice ?? 0}</span>
															<span className="price-current">₹{l.discountPrice}</span>
															<span className="price-discount">
																{Math.round(((l.originalPrice! - l.discountPrice) / l.originalPrice!) * 100)}% off
															</span>
														</div>
													) : (
														<div className="price-current">₹{l.price ?? 0}/unit</div>
													)}
												</div>
												<div style={{ fontSize: 'var(--font-size-sm)', color: 'var(--muted)', marginTop: 'var(--spacing-xs)' }}>
													Subtotal: <strong style={{ color: 'var(--text)' }}>₹{((l.price ?? 0) * l.qty).toFixed(2)}</strong>
												</div>
											</div>
											<div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-sm)', alignItems: 'flex-end' }}>
												<input 
													type="text" 
													value={l.qty || ''} 
													onChange={(e) => {
														const inputValue = e.target.value;
														if (inputValue === '') {
															return;
														}
														if (!/^\d+$/.test(inputValue)) {
															return;
														}
														const numValue = parseInt(inputValue);
														if (!isNaN(numValue)) {
															updateQty(l.index, numValue);
														}
													}}
													onBlur={(e) => {
														const numValue = parseInt(e.target.value) || l.moq || 1;
														const val = Math.max(l.moq || 1, numValue);
														updateQty(l.index, val);
													}}
													style={{ 
														width: 80,
														padding: '8px',
														border: '1px solid var(--border)',
														borderRadius: '4px',
														fontFamily: 'inherit',
														fontSize: 'inherit'
													}}
												/>
												<Button variant="secondary" className="button-sm" onClick={() => removeLine(l.index)}>
													Remove
												</Button>
											</div>
										</div>
									))}
								</div>
								);
							})}
						</div>
					</div>

					{/* Price Summary */}
					<div className="card" style={{ position: 'sticky', top: '100px', height: 'fit-content' }}>
						<h2 style={{ marginTop: 0, marginBottom: 'var(--spacing-lg)' }}>Order Summary</h2>
						
						<div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-sm)', marginBottom: 'var(--spacing-md)' }}>
							<div style={{ display: 'flex', justifyContent: 'space-between' }}>
								<span>Subtotal ({lines.length} items)</span>
								<strong>₹{total.toFixed(2)}</strong>
							</div>
							{totalSavings > 0 && (
								<div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--success)' }}>
									<span>You Save</span>
									<strong>₹{totalSavings.toFixed(2)}</strong>
								</div>
							)}
							<div style={{ borderTop: '1px solid var(--border-light)', paddingTop: 'var(--spacing-sm)', marginTop: 'var(--spacing-sm)' }}>
								<div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 'var(--font-size-lg)', fontWeight: 700 }}>
									<span>Total</span>
									<span className="price-large">₹{total.toFixed(2)}</span>
								</div>
							</div>
						</div>

						<Button 
							onClick={openCheckout} 
							disabled={!canCheckout}
							className="button-primary button-full"
						>
							{canCheckout ? 'Proceed to Checkout' : `Cannot checkout (${wholesalerCount} wholesaler${wholesalerCount !== 1 ? 's' : ''})`}
						</Button>
					</div>
				</div>
			)}

			{/* Checkout Modal */}
			{showCheckoutModal && (
				<div className="modal-overlay" onClick={() => !processingPayment && setShowCheckoutModal(false)}>
					<div className="modal" onClick={(e) => e.stopPropagation()}>
						<div className="modal-header">
							<h2 style={{ margin: 0 }}>Checkout</h2>
							<Button variant="secondary" className="button-sm" onClick={() => setShowCheckoutModal(false)} disabled={processingPayment}>
								✕
							</Button>
						</div>
						<div className="modal-body">
						
						{/* Delivery Type Selection */}
						<div style={{ marginBottom: 20 }}>
							<strong style={{ display: 'block', marginBottom: 8 }}>Delivery Option:</strong>
							<div style={{ display: 'flex', gap: 12 }}>
								<label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
									<input
										type="radio"
										name="deliveryType"
										value="home"
										checked={deliveryType === 'home'}
										onChange={(e) => setDeliveryType(e.target.value as 'home' | 'pickup')}
										disabled={processingPayment}
									/>
									<span>🏠 Home Delivery</span>
								</label>
								<label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
									<input
										type="radio"
										name="deliveryType"
										value="pickup"
										checked={deliveryType === 'pickup'}
										onChange={(e) => setDeliveryType(e.target.value as 'home' | 'pickup')}
										disabled={processingPayment}
									/>
									<span>🏪 Pickup</span>
								</label>
							</div>
						</div>

						{/* Payment Method Selection */}
						<div style={{ marginBottom: 20 }}>
							<strong style={{ display: 'block', marginBottom: 8 }}>Payment Method:</strong>
							<div style={{ display: 'flex', gap: 12 }}>
								<label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
									<input
										type="radio"
										name="paymentMethod"
										value="cod"
										checked={paymentMethod === 'cod'}
										onChange={(e) => setPaymentMethod(e.target.value as 'cod' | 'online')}
										disabled={processingPayment}
									/>
									<span>Cash on Delivery (COD)</span>
								</label>
								<label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
									<input
										type="radio"
										name="paymentMethod"
										value="online"
										checked={paymentMethod === 'online'}
										onChange={(e) => setPaymentMethod(e.target.value as 'cod' | 'online')}
										disabled={processingPayment}
									/>
									<span>Online Payment</span>
								</label>
							</div>
						</div>

						{/* Pickup Date (for Pickup) */}
						{deliveryType === 'pickup' && (
							<div style={{ marginBottom: 20 }}>
								<strong style={{ display: 'block', marginBottom: 8 }}>
									Pickup Date <span style={{ color: 'red' }}>*</span>:
								</strong>
								<input
									type="date"
									value={pickupDate}
									onChange={(e) => setPickupDate(e.target.value)}
									min={new Date().toISOString().split('T')[0]}
									disabled={processingPayment}
									required
									style={{
										width: '100%',
										padding: '10px',
										border: '1px solid var(--border)',
										borderRadius: '4px',
										fontSize: 'inherit',
										fontFamily: 'inherit',
									}}
								/>
								<p className="subtitle" style={{ marginTop: 4, fontSize: '0.85em' }}>
									📅 A calendar reminder will be added to your Google Calendar
								</p>
							</div>
						)}

						{/* Retailer Address (for Pickup) */}
						{deliveryType === 'pickup' && retailerAddress && (
							<div style={{ marginBottom: 20, padding: 12, backgroundColor: '#f0f9ff', borderRadius: 8, border: '1px solid #3b82f6' }}>
								<strong style={{ display: 'block', marginBottom: 8 }}>📍 Pickup Location:</strong>
								<p style={{ margin: 0, lineHeight: 1.6 }}>
									{retailerAddress.street && `${retailerAddress.street}, `}
									{retailerAddress.city && `${retailerAddress.city}, `}
									{retailerAddress.state && `${retailerAddress.state} `}
									{retailerAddress.zipCode && `${retailerAddress.zipCode}`}
									{retailerAddress.country && `, ${retailerAddress.country}`}
								</p>
							</div>
						)}

						{/* Delivery Address (for Home Delivery only) */}
						{deliveryType === 'home' && (
						<div style={{ marginBottom: 20 }}>
							<strong style={{ display: 'block', marginBottom: 8 }}>
								Delivery Address {userRole === 'customer' && <span style={{ color: 'red' }}>*</span>}
								{userRole === 'customer' ? ' (Required)' : ' (Optional)'}:
							</strong>
							{userRole === 'customer' && (
								<p style={{ fontSize: '0.9em', color: '#666', marginBottom: 8 }}>
									Address will be saved for future orders
								</p>
							)}
							
							{/* Saved Addresses Selection (for customers) */}
							{userRole === 'customer' && savedAddresses.length > 0 && (
								<div style={{ marginBottom: 12 }}>
									<label style={{ display: 'block', marginBottom: 8, fontWeight: 500 }}>Select Saved Address:</label>
									<select
										value={useNewAddress ? 'new' : (selectedAddressId || '')}
										onChange={(e) => {
											if (e.target.value === 'new') {
												setUseNewAddress(true);
												setSelectedAddressId(null);
												setDeliveryAddress({ street: '', city: '', state: '', zipCode: '', country: 'India' });
											} else {
												setUseNewAddress(false);
												const addr = savedAddresses.find(a => a.id === e.target.value);
												if (addr) {
													setSelectedAddressId(addr.id);
													setDeliveryAddress({
														street: addr.street,
														city: addr.city,
														state: addr.state,
														zipCode: addr.zipCode,
														country: addr.country || 'India',
													});
												}
											}
										}}
										disabled={processingPayment}
										style={{ width: '100%', padding: '8px', borderRadius: 4, border: '1px solid #ddd' }}
									>
										{savedAddresses.map(addr => (
											<option key={addr.id} value={addr.id}>
												{addr.label ? `${addr.label} - ` : ''}{addr.street}, {addr.city}, {addr.state} {addr.zipCode}
											</option>
										))}
										<option value="new">+ Add New Address</option>
									</select>
								</div>
							)}
							
							<div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
								<Input
									label={userRole === 'customer' ? 'Street Address *' : 'Street Address'}
									placeholder="Street Address"
									value={deliveryAddress.street}
									onChange={(e) => setDeliveryAddress({ ...deliveryAddress, street: e.target.value })}
									disabled={processingPayment}
									required={userRole === 'customer'}
								/>
								<div style={{ display: 'flex', gap: 8 }}>
									<Input
										label={userRole === 'customer' ? 'City *' : 'City'}
										placeholder="City"
										value={deliveryAddress.city}
										onChange={(e) => setDeliveryAddress({ ...deliveryAddress, city: e.target.value })}
										disabled={processingPayment}
										style={{ flex: 1 }}
										required={userRole === 'customer'}
									/>
									<Input
										label={userRole === 'customer' ? 'State *' : 'State'}
										placeholder="State"
										value={deliveryAddress.state}
										onChange={(e) => setDeliveryAddress({ ...deliveryAddress, state: e.target.value })}
										disabled={processingPayment}
										style={{ flex: 1 }}
										required={userRole === 'customer'}
									/>
								</div>
								<div style={{ display: 'flex', gap: 8 }}>
									<Input
										label={userRole === 'customer' ? 'ZIP Code *' : 'ZIP Code'}
										placeholder="ZIP Code"
										value={deliveryAddress.zipCode}
										onChange={(e) => setDeliveryAddress({ ...deliveryAddress, zipCode: e.target.value })}
										disabled={processingPayment}
										style={{ flex: 1 }}
										required={userRole === 'customer'}
									/>
									<Input
										label="Country"
										placeholder="Country"
										value={deliveryAddress.country}
										onChange={(e) => setDeliveryAddress({ ...deliveryAddress, country: e.target.value })}
										disabled={processingPayment}
										style={{ flex: 1 }}
									/>
								</div>
							</div>
						</div>
						)}

						{/* Online Payment Info */}
						{paymentMethod === 'online' && (
							<div style={{ 
								marginBottom: 20, 
								padding: 12, 
								backgroundColor: '#f0f9ff', 
								borderRadius: 8,
								border: '1px solid #3b82f6'
							}}>
								<strong style={{ display: 'block', marginBottom: 4 }}>💳 Online Payment</strong>
								<p className="subtitle" style={{ margin: 0, fontSize: '0.9em' }}>
									You will be redirected to the payment gateway after placing the order. 
									Payment verification will be required in your orders page.
								</p>
							</div>
						)}

						{/* Order Summary */}
						<div style={{ 
							marginBottom: 20, 
							padding: 12, 
							backgroundColor: '#f9fafb', 
							borderRadius: 8 
						}}>
							<strong style={{ display: 'block', marginBottom: 8 }}>Order Summary:</strong>
							<div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4 }}>
								<span>Total:</span>
								<strong>₹{total.toFixed(2)}</strong>
							</div>
							<div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4 }}>
								<span>Payment Method:</span>
								<strong>{paymentMethod === 'cod' ? 'Cash on Delivery' : 'Online Payment'}</strong>
							</div>
						</div>

						</div>
						<div className="modal-footer">
							<Button
								variant="secondary"
								onClick={() => setShowCheckoutModal(false)}
								disabled={processingPayment}
							>
								Cancel
							</Button>
							<Button
								className="button-primary"
								onClick={checkout}
								disabled={
									processingPayment ||
									(userRole === 'customer' && deliveryType === 'home' && (!deliveryAddress.street || !deliveryAddress.city || !deliveryAddress.state || !deliveryAddress.zipCode)) ||
									(userRole === 'customer' && deliveryType === 'pickup' && !pickupDate)
								}
							>
								{processingPayment ? 'Processing...' : paymentMethod === 'online' ? 'Pay Now' : 'Place Order'}
							</Button>
						</div>
					</div>
				</div>
			)}
		</div>
	);
}
