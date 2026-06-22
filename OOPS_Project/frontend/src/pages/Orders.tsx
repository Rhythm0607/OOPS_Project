import { useEffect, useState, useMemo } from 'react';
import { api } from '../shared/api';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { Input } from '../components/Input';
import { useNavigate } from 'react-router-dom';

export function Orders() {
	const [orders, setOrders] = useState<Array<any>>([]);
	const [items, setItems] = useState<Array<any>>([]);
	const [loading, setLoading] = useState(true);
	const [message, setMessage] = useState<string | undefined>();
	const [userRole, setUserRole] = useState<string | null>(null);
	const [currentUserId, setCurrentUserId] = useState<string | null>(null);
	const [showFeedbackModal, setShowFeedbackModal] = useState(false);
	const [selectedOrder, setSelectedOrder] = useState<any>(null);
	const [selectedItem, setSelectedItem] = useState<any>(null);
	const [rating, setRating] = useState<number>(5);
	const [comment, setComment] = useState<string>('');
	const [existingFeedbacks, setExistingFeedbacks] = useState<Map<string, any>>(new Map());
	const [showReplacementModal, setShowReplacementModal] = useState(false);
	const [replacementOrder, setReplacementOrder] = useState<any>(null);
	const [replacementReason, setReplacementReason] = useState('');
	const [selectedReplacementItems, setSelectedReplacementItems] = useState<Map<number, number>>(new Map());
	const [replacementRequests, setReplacementRequests] = useState<Array<any>>([]);
	const [showReplacementActionModal, setShowReplacementActionModal] = useState(false);
	const [selectedReplacementOrder, setSelectedReplacementOrder] = useState<any>(null);
	const [replacementAction, setReplacementAction] = useState<'approved' | 'rejected'>('approved');
	const [replacementNote, setReplacementNote] = useState('');
	const navigate = useNavigate();

	// Filter and sort states
	const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'price-high' | 'price-low'>('newest');
	const [statusFilter, setStatusFilter] = useState<string>('all'); // 'all', 'placed', 'confirmed', 'shipped', 'delivered', 'cancelled'
	const [showFilters, setShowFilters] = useState(false);

	useEffect(() => {
		loadUserInfo().then(() => {
			loadOrders();
			loadItems();
			if (userRole === 'retailer' || userRole === 'wholesaler') {
				loadReplacementRequests();
			}
		});
	}, []);

	useEffect(() => {
		if (userRole === 'retailer' || userRole === 'wholesaler') {
			loadReplacementRequests();
		}
	}, [userRole]);

	// Load existing feedbacks for delivered orders
	useEffect(() => {
		if (orders.length > 0 && currentUserId) {
			loadFeedbacks();
		}
	}, [orders, currentUserId]);

	async function loadFeedbacks() {
		try {
			const feedbackMap = new Map<string, any>();
			for (const order of orders) {
				if (order.status === 'delivered' && order.lines) {
					for (const line of order.lines) {
						try {
							const res = await api.get(`/feedback/order/${order.id}`);
							const feedbacks = res.data.feedbacks || [];
							const feedback = feedbacks.find((f: any) => f.itemId === line.itemId);
							if (feedback) {
								feedbackMap.set(`${order.id}-${line.itemId}`, feedback);
							}
						} catch (e) {
							// Ignore errors for orders without feedback
						}
					}
				}
			}
			setExistingFeedbacks(feedbackMap);
		} catch (e) {
			console.error('Failed to load feedbacks', e);
		}
	}

	const loadUserInfo = async () => {
		try {
			const token = localStorage.getItem('token');
			if (token === 'MASTER') {
				const role = localStorage.getItem('masterRole') || 'customer';
				setUserRole(role);
				setCurrentUserId('master');
				return;
			}
			const res = await api.get('/users/me');
			setUserRole(res.data.role);
			setCurrentUserId(res.data.id);
		} catch (e: any) {
			console.error('Failed to load user info:', e);
		}
	};

	async function loadOrders() {
		try {
			const r = await api.get('/orders');
			setOrders(r.data.orders || []);
		} catch (e: any) {
			if (e?.response?.status === 401) {
				setMessage('Not logged in. Redirecting...');
				setTimeout(() => navigate('/login'), 1500);
			} else {
				setMessage(e?.response?.data?.error || 'Failed to load orders');
			}
		} finally {
			setLoading(false);
		}
	}

	async function loadItems() {
		try {
			const r = await api.get('/items');
			setItems(r.data.items || []);
		} catch (e: any) {
			console.error('Failed to load items:', e);
		}
	}

	async function loadReplacementRequests() {
		try {
			const r = await api.get('/orders/replacements');
			setReplacementRequests(r.data.orders || []);
		} catch (e: any) {
			console.error('Failed to load replacement requests:', e);
		}
	}

	const updateReplacementStatus = async (orderId: string, status: 'approved' | 'rejected' | 'dispatched' | 'completed', note?: string) => {
		try {
			await api.patch(`/orders/${orderId}/replacement`, { status, note });
			setMessage(`Replacement request ${status} successfully`);
			setShowReplacementActionModal(false);
			setSelectedReplacementOrder(null);
			setReplacementNote('');
			loadReplacementRequests();
			loadOrders();
		} catch (e: any) {
			setMessage(e?.response?.data?.error || e?.message || 'Failed to update replacement status');
		}
	};

	const updateOrderStatus = async (orderId: string, status: string, note?: string) => {
		try {
			// Find the order to check if it's a pickup order
			const order = orders.find(o => o.id === orderId);
			// Check multiple indicators: delivery.isPickup, deliveryType, or presence of scheduledDate
			const isPickup = order?.delivery?.isPickup === true 
				|| order?.deliveryType === 'pickup' 
				|| (order?.scheduledDate && order?.delivery?.isPickup !== false);
			
			// For retailers/wholesalers: STRICTLY prevent any status update except confirmed/cancelled for pickup orders
			if (isPickup && (userRole === 'retailer' || userRole === 'wholesaler')) {
				if (status !== 'confirmed' && status !== 'cancelled') {
					setMessage('Pickup orders can only be confirmed or cancelled. Status changes to shipped or delivered are not allowed and will happen automatically on the scheduled pickup date.');
					return;
				}
			}
			
			// Prevent frontend from even attempting to update pickup orders to shipped/delivered
			if (isPickup && (status === 'shipped' || status === 'delivered')) {
				setMessage('Pickup orders cannot be manually marked as shipped or delivered. They will be automatically marked as delivered on the scheduled pickup date.');
				return;
			}
			
			await api.patch(`/orders/${orderId}/status`, { status, note });
			setMessage(`Order status updated to ${status}`);
			loadOrders();
		} catch (e: any) {
			setMessage(e?.response?.data?.error || e?.message || 'Failed to update order status');
		}
	};

	const updateDelivery = async (orderId: string, trackingNumber?: string, carrier?: string, eta?: string) => {
		try {
			await api.patch(`/orders/${orderId}/delivery`, { trackingNumber, carrier, eta });
			setMessage('Delivery information updated');
			loadOrders();
		} catch (e: any) {
			setMessage(e?.response?.data?.error || e?.message || 'Failed to update delivery');
		}
	};

	const getStatusColor = (status: string) => {
		switch (status) {
			case 'delivered': return '#10b981';
			case 'shipped': return '#3b82f6';
			case 'confirmed': return '#f59e0b';
			case 'cancelled': return '#ef4444';
			default: return '#6b7280';
		}
	};

	// Helper function to calculate order total
	const getOrderTotal = (order: any) => {
		return order.lines?.reduce((sum: number, line: any) => sum + line.qty * line.unitPrice, 0) || 0;
	};

	// Helper function to filter and sort orders
	const filterAndSortOrders = (orderList: any[]) => {
		// Apply status filter
		let filtered = orderList;
		if (statusFilter !== 'all') {
			filtered = orderList.filter((order) => order.status === statusFilter);
		}

		// Apply sorting
		const sorted = [...filtered].sort((a, b) => {
			switch (sortBy) {
				case 'newest':
					return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
				case 'oldest':
					return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
				case 'price-high':
					return getOrderTotal(b) - getOrderTotal(a);
				case 'price-low':
					return getOrderTotal(a) - getOrderTotal(b);
				default:
					return 0;
			}
		});

		return sorted;
	};

	// For retailers: separate orders into received and placed
	const ordersReceived = useMemo(() => {
		if (userRole !== 'retailer' || !currentUserId) return [];
		const filtered = orders.filter((order) => {
			return order.lines?.some((line: any) => line.sellerId === currentUserId) || false;
		});
		return filterAndSortOrders(filtered);
	}, [orders, currentUserId, userRole, sortBy, statusFilter]);

	const ordersPlaced = useMemo(() => {
		if (userRole !== 'retailer' || !currentUserId) return [];
		const filtered = orders.filter((order) => {
			if (order.userId !== currentUserId) return false;
			const isSeller = order.lines?.some((line: any) => line.sellerId === currentUserId) || false;
			return !isSeller;
		});
		return filterAndSortOrders(filtered);
	}, [orders, currentUserId, userRole, sortBy, statusFilter]);

	// For wholesalers: filter orders for their products
	const wholesalerOrders = useMemo(() => {
		if (userRole !== 'wholesaler' || !currentUserId) return [];
		const filtered = orders.filter((order) => {
			return order.lines?.some((line: any) => {
				if (line.sellerId === currentUserId) return true;
				const item = items.find(i => i.id === line.itemId);
				return item && item.ownerId === currentUserId;
			}) || false;
		});
		return filterAndSortOrders(filtered);
	}, [orders, currentUserId, userRole, items, sortBy, statusFilter]);

	// For customers: filter and sort all orders
	const customerOrders = useMemo(() => {
		return filterAndSortOrders(orders);
	}, [orders, sortBy, statusFilter]);

	if (loading) return <div>Loading...</div>;

	// Filter UI Component
	const FilterUI = () => (
		<Card>
			<div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
				<h3 style={{ margin: 0 }}>Filters & Sort</h3>
				<Button variant="secondary" onClick={() => setShowFilters(!showFilters)}>
					{showFilters ? 'Hide Filters' : 'Show Filters'}
				</Button>
			</div>
			{showFilters && (
				<div className="grid" style={{ gap: 12 }}>
					<div className="row">
						<label className="field" style={{ minWidth: 200 }}>
							<span className="label">Sort By:</span>
							<select 
								className="input" 
								value={sortBy} 
								onChange={(e) => setSortBy(e.target.value as any)}
							>
								<option value="newest">Newest First</option>
								<option value="oldest">Oldest First</option>
								<option value="price-high">Price: High to Low</option>
								<option value="price-low">Price: Low to High</option>
							</select>
						</label>
						<label className="field" style={{ minWidth: 200 }}>
							<span className="label">Status Filter:</span>
							<select 
								className="input" 
								value={statusFilter} 
								onChange={(e) => setStatusFilter(e.target.value)}
							>
								<option value="all">All Statuses</option>
								<option value="placed">Placed</option>
								<option value="confirmed">Confirmed</option>
								<option value="shipped">Shipped</option>
								<option value="delivered">Delivered</option>
								<option value="cancelled">Cancelled</option>
							</select>
						</label>
					</div>
				</div>
			)}
		</Card>
	);

	// Retailer view: Show both received and placed orders
	if (userRole === 'retailer') {
		return (
			<div className="grid" style={{ gap: 16 }}>
				<h1 style={{ margin: 0 }}>Orders</h1>
				{message && <p className="subtitle">{message}</p>}
				<FilterUI />

				{/* Replacement Requests */}
				<Card>
					<h2 style={{ marginTop: 0 }}>Replacement Requests</h2>
					<p className="subtitle" style={{ marginBottom: 16 }}>
						Customer replacement requests for your products will appear here. You'll also receive email notifications when new requests are submitted.
					</p>
					{replacementRequests.length === 0 ? (
						<p className="subtitle">No replacement requests at this time.</p>
					) : (
						<div className="grid" style={{ gap: 16, marginTop: 16 }}>
							{replacementRequests.map((order) => {
								if (!order.replacementRequest) return null;
								
								const myReplacementItems = order.replacementRequest.items.filter((item: any) => {
									const line = order.lines[item.lineIndex];
									return line.sellerId === currentUserId;
								});

								if (myReplacementItems.length === 0) return null;

								return (
									<Card key={order.id} style={{ border: '2px solid #f59e0b', backgroundColor: '#fef3c7' }}>
										<div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16 }}>
											<div style={{ flex: 1 }}>
												<h3>Replacement Request - Order #{order.id}</h3>
												<p className="subtitle">Requested: {new Date(order.replacementRequest.requestedAt).toLocaleString()}</p>
												<p style={{ marginTop: 8, marginBottom: 8 }}>
													Status: <span style={{ 
														fontWeight: 'bold',
														color: 
															order.replacementRequest.status === 'approved' ? '#10b981' :
															order.replacementRequest.status === 'rejected' ? '#ef4444' :
															order.replacementRequest.status === 'completed' ? '#10b981' :
															'#f59e0b'
													}}>
														{order.replacementRequest.status.toUpperCase()}
													</span>
												</p>
												<div style={{ marginTop: 12, padding: 12, backgroundColor: '#fff', borderRadius: 8 }}>
													<strong>Reason:</strong>
													<p style={{ margin: '4px 0', fontSize: '0.9em' }}>{order.replacementRequest.reason}</p>
												</div>
												<div style={{ marginTop: 12 }}>
													<strong>Items Requested for Replacement:</strong>
													{myReplacementItems.map((item: any, idx: number) => {
														const line = order.lines[item.lineIndex];
														const product = items.find(i => i.id === line.itemId);
														return (
															<div key={idx} style={{ marginLeft: 8, marginTop: 4, fontSize: '0.9em' }}>
																{product?.title || 'Unknown Item'} - Qty: {item.qty} (Original: {line.qty})
															</div>
														);
													})}
												</div>
												{order.replacementRequest.note && (
													<div style={{ marginTop: 12, padding: 12, backgroundColor: '#fff', borderRadius: 8 }}>
														<strong>Your Note:</strong>
														<p style={{ margin: '4px 0', fontSize: '0.9em' }}>{order.replacementRequest.note}</p>
													</div>
												)}
												{order.replacementRequest.replacementOrderId && (
													<p style={{ marginTop: 8, fontSize: '0.9em' }}>
														<strong>Replacement Order:</strong> #{order.replacementRequest.replacementOrderId}
													</p>
												)}
											</div>
											<div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
												{order.replacementRequest.status === 'pending' && (
													<>
														<Button 
															onClick={() => {
																setSelectedReplacementOrder(order);
																setReplacementAction('approved');
																setReplacementNote('');
																setShowReplacementActionModal(true);
															}}
															style={{ backgroundColor: '#10b981', color: 'white' }}
														>
															Approve & Dispatch
														</Button>
														<Button 
															variant="secondary"
															onClick={() => {
																setSelectedReplacementOrder(order);
																setReplacementAction('rejected');
																setReplacementNote('');
																setShowReplacementActionModal(true);
															}}
															style={{ backgroundColor: '#fee', color: '#c00', borderColor: '#c00' }}
														>
															Reject
														</Button>
													</>
												)}
												{order.replacementRequest.status === 'approved' && (
													<Button 
														onClick={() => updateReplacementStatus(order.id, 'dispatched')}
													>
														Mark as Dispatched
													</Button>
												)}
												{order.replacementRequest.status === 'dispatched' && (
													<Button 
														onClick={() => updateReplacementStatus(order.id, 'completed')}
													>
														Mark as Completed
													</Button>
												)}
											</div>
										</div>
									</Card>
								);
							})}
						</div>
					)}
				</Card>

				{/* Orders Received from Customers */}
				<Card>
					<h2 style={{ marginTop: 0 }}>Orders Received from Customers</h2>
					{ordersReceived.length === 0 ? (
						<p className="subtitle">No orders yet for your products.</p>
					) : (
						<div className="grid" style={{ gap: 16, marginTop: 16 }}>
							{ordersReceived.map((order) => {
								const myOrderLines = order.lines?.filter((line: any) => {
									return line.sellerId === currentUserId;
								}) || [];
								
								if (myOrderLines.length === 0) return null;

								const total = myOrderLines.reduce((sum: number, line: any) => sum + line.qty * line.unitPrice, 0);
								
								return (
									<Card key={order.id}>
										<div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16 }}>
											<div style={{ flex: 1 }}>
												<h3>Order #{order.id}</h3>
												<p className="subtitle">Date: {new Date(order.createdAt).toLocaleString()}</p>
												<p className="subtitle">
													Status: <span style={{ 
														fontWeight: 'bold',
														color: getStatusColor(order.status)
													}}>{order.status}</span>
												</p>
												<div style={{ marginTop: 12 }}>
													<strong>Items:</strong>
													{myOrderLines.map((line: any, idx: number) => {
														const item = items.find(i => i.id === line.itemId);
														return (
															<div key={idx} style={{ marginLeft: 8, marginTop: 4 }}>
																{item?.title || 'Unknown Item'} - Qty: {line.qty} × ₹{line.unitPrice} = ₹{(line.qty * line.unitPrice).toFixed(2)}
															</div>
														);
													})}
												</div>
												<p style={{ marginTop: 8, fontSize: '1.1em', fontWeight: 'bold' }}>
													Total: ₹{total.toFixed(2)}
												</p>
											</div>
											<div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
												{order.status === 'placed' && (
													<Button onClick={() => updateOrderStatus(order.id, 'confirmed')}>
														Confirm Order
													</Button>
												)}
												{order.status === 'confirmed' && !(order.delivery?.isPickup || order.deliveryType === 'pickup' || (order.scheduledDate && order.delivery?.isPickup !== false)) && (
													<Button onClick={() => updateOrderStatus(order.id, 'shipped')}>
														Mark as Shipped
													</Button>
												)}
												{order.status === 'shipped' && !(order.delivery?.isPickup || order.deliveryType === 'pickup' || (order.scheduledDate && order.delivery?.isPickup !== false)) && (
													<Button onClick={() => updateOrderStatus(order.id, 'delivered')}>
														Mark as Delivered
													</Button>
												)}
												{(order.delivery?.isPickup || order.deliveryType === 'pickup' || (order.scheduledDate && order.delivery?.isPickup !== false)) && order.status !== 'delivered' && order.status !== 'cancelled' && (
													<p style={{ fontSize: '0.85em', color: '#666', margin: 0, fontStyle: 'italic' }}>
														Pickup order - will be automatically marked as delivered on scheduled date
													</p>
												)}
												{(order.status === 'placed' || order.status === 'confirmed') && (
													<Button variant="secondary" onClick={() => updateOrderStatus(order.id, 'cancelled')}>
														Cancel Order
													</Button>
												)}
											</div>
										</div>
									</Card>
								);
							})}
						</div>
					)}
				</Card>

				{/* Orders Placed to Wholesalers */}
				<Card>
					<h2 style={{ marginTop: 0 }}>Orders Placed to Wholesalers</h2>
					{ordersPlaced.length === 0 ? (
						<p className="subtitle">No orders placed to wholesalers yet.</p>
					) : (
						<div className="grid" style={{ gap: 16, marginTop: 16 }}>
							{ordersPlaced.map((order) => {
								const total = order.lines?.reduce((sum: number, line: any) => sum + line.qty * line.unitPrice, 0) || 0;
								
								return (
									<Card key={order.id}>
										<div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16 }}>
											<div style={{ flex: 1 }}>
												<h3>Order #{order.id}</h3>
												<p className="subtitle">Date: {new Date(order.createdAt).toLocaleString()}</p>
												<p className="subtitle">
													Status: <span style={{ 
														fontWeight: 'bold',
														color: getStatusColor(order.status)
													}}>{order.status}</span>
												</p>
												<div style={{ marginTop: 12 }}>
													<strong>Items:</strong>
													{order.lines?.map((line: any, idx: number) => {
														const item = items.find(i => i.id === line.itemId);
														return (
															<div key={idx} style={{ marginLeft: 8, marginTop: 4 }}>
																{item?.title || 'Unknown Item'} - Qty: {line.qty} × ₹{line.unitPrice} = ₹{(line.qty * line.unitPrice).toFixed(2)}
															</div>
														);
													})}
												</div>
												<p style={{ marginTop: 8, fontSize: '1.1em', fontWeight: 'bold' }}>
													Total: ₹{total.toFixed(2)}
												</p>
												<p className="subtitle" style={{ marginTop: 8 }}>
													Payment: {order.payment?.method?.toUpperCase() || 'N/A'} - {order.payment?.status?.toUpperCase() || 'PENDING'}
												</p>
											</div>
										</div>
									</Card>
								);
							})}
						</div>
					)}
				</Card>
			</div>
		);
	}

	// Wholesaler view: Show orders for their products
	if (userRole === 'wholesaler') {
		return (
			<div className="grid" style={{ gap: 16 }}>
				<h1 style={{ margin: 0 }}>Orders</h1>
				{message && <p className="subtitle">{message}</p>}
				<FilterUI />

				{/* Replacement Requests */}
				<Card>
					<h2 style={{ marginTop: 0 }}>Replacement Requests</h2>
					<p className="subtitle" style={{ marginBottom: 16 }}>
						Customer replacement requests for your products will appear here. You'll also receive email notifications when new requests are submitted.
					</p>
					{replacementRequests.length === 0 ? (
						<p className="subtitle">No replacement requests at this time.</p>
					) : (
						<div className="grid" style={{ gap: 16, marginTop: 16 }}>
							{replacementRequests.map((order) => {
								if (!order.replacementRequest) return null;
								
								const myReplacementItems = order.replacementRequest.items.filter((item: any) => {
									const line = order.lines[item.lineIndex];
									const itemData = items.find(i => i.id === line.itemId);
									return itemData && itemData.ownerId === currentUserId;
								});

								if (myReplacementItems.length === 0) return null;

								return (
									<Card key={order.id} style={{ border: '2px solid #f59e0b', backgroundColor: '#fef3c7' }}>
										<div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16 }}>
											<div style={{ flex: 1 }}>
												<h3>Replacement Request - Order #{order.id}</h3>
												<p className="subtitle">Requested: {new Date(order.replacementRequest.requestedAt).toLocaleString()}</p>
												<p style={{ marginTop: 8, marginBottom: 8 }}>
													Status: <span style={{ 
														fontWeight: 'bold',
														color: 
															order.replacementRequest.status === 'approved' ? '#10b981' :
															order.replacementRequest.status === 'rejected' ? '#ef4444' :
															order.replacementRequest.status === 'completed' ? '#10b981' :
															'#f59e0b'
													}}>
														{order.replacementRequest.status.toUpperCase()}
													</span>
												</p>
												<div style={{ marginTop: 12, padding: 12, backgroundColor: '#fff', borderRadius: 8 }}>
													<strong>Reason:</strong>
													<p style={{ margin: '4px 0', fontSize: '0.9em' }}>{order.replacementRequest.reason}</p>
												</div>
												<div style={{ marginTop: 12 }}>
													<strong>Items Requested for Replacement:</strong>
													{myReplacementItems.map((item: any, idx: number) => {
														const line = order.lines[item.lineIndex];
														const product = items.find(i => i.id === line.itemId);
														return (
															<div key={idx} style={{ marginLeft: 8, marginTop: 4, fontSize: '0.9em' }}>
																{product?.title || 'Unknown Item'} - Qty: {item.qty} (Original: {line.qty})
															</div>
														);
													})}
												</div>
												{order.replacementRequest.note && (
													<div style={{ marginTop: 12, padding: 12, backgroundColor: '#fff', borderRadius: 8 }}>
														<strong>Your Note:</strong>
														<p style={{ margin: '4px 0', fontSize: '0.9em' }}>{order.replacementRequest.note}</p>
													</div>
												)}
												{order.replacementRequest.replacementOrderId && (
													<p style={{ marginTop: 8, fontSize: '0.9em' }}>
														<strong>Replacement Order:</strong> #{order.replacementRequest.replacementOrderId}
													</p>
												)}
											</div>
											<div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
												{order.replacementRequest.status === 'pending' && (
													<>
														<Button 
															onClick={() => {
																setSelectedReplacementOrder(order);
																setReplacementAction('approved');
																setReplacementNote('');
																setShowReplacementActionModal(true);
															}}
															style={{ backgroundColor: '#10b981', color: 'white' }}
														>
															Approve & Dispatch
														</Button>
														<Button 
															variant="secondary"
															onClick={() => {
																setSelectedReplacementOrder(order);
																setReplacementAction('rejected');
																setReplacementNote('');
																setShowReplacementActionModal(true);
															}}
															style={{ backgroundColor: '#fee', color: '#c00', borderColor: '#c00' }}
														>
															Reject
														</Button>
													</>
												)}
												{order.replacementRequest.status === 'approved' && (
													<Button 
														onClick={() => updateReplacementStatus(order.id, 'dispatched')}
													>
														Mark as Dispatched
													</Button>
												)}
												{order.replacementRequest.status === 'dispatched' && (
													<Button 
														onClick={() => updateReplacementStatus(order.id, 'completed')}
													>
														Mark as Completed
													</Button>
												)}
											</div>
										</div>
									</Card>
								);
							})}
						</div>
					)}
				</Card>

				<Card>
					<h2 style={{ marginTop: 0 }}>Orders for My Products</h2>
					{wholesalerOrders.length === 0 ? (
						<p className="subtitle">No orders yet for your products.</p>
					) : (
						<div className="grid" style={{ gap: 16, marginTop: 16 }}>
							{wholesalerOrders.map((order) => {
								const myOrderLines = order.lines?.filter((line: any) => {
									if (line.sellerId === currentUserId) return true;
									const item = items.find(i => i.id === line.itemId);
									return item && item.ownerId === currentUserId;
								}) || [];
								
								if (myOrderLines.length === 0) return null;

								const total = myOrderLines.reduce((sum: number, line: any) => sum + line.qty * line.unitPrice, 0);
								
								return (
									<Card key={order.id}>
										<div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16 }}>
											<div style={{ flex: 1 }}>
												<h3>Order #{order.id}</h3>
												<p className="subtitle">Date: {new Date(order.createdAt).toLocaleString()}</p>
												<p className="subtitle">
													Status: <span style={{ 
														fontWeight: 'bold',
														color: getStatusColor(order.status)
													}}>{order.status}</span>
												</p>
												<div style={{ marginTop: 12 }}>
													<strong>Items:</strong>
													{myOrderLines.map((line: any, idx: number) => {
														const item = items.find(i => i.id === line.itemId);
														return (
															<div key={idx} style={{ marginLeft: 8, marginTop: 4 }}>
																{item?.title || 'Unknown Item'} - Qty: {line.qty} × ₹{line.unitPrice} = ₹{(line.qty * line.unitPrice).toFixed(2)}
															</div>
														);
													})}
												</div>
												<p style={{ marginTop: 8, fontSize: '1.1em', fontWeight: 'bold' }}>
													Total: ₹{total.toFixed(2)}
												</p>
											</div>
											<div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
												{order.status === 'placed' && (
													<Button onClick={() => updateOrderStatus(order.id, 'confirmed')}>
														Confirm Order
													</Button>
												)}
												{order.status === 'confirmed' && !(order.delivery?.isPickup || order.deliveryType === 'pickup' || (order.scheduledDate && order.delivery?.isPickup !== false)) && (
													<Button onClick={() => updateOrderStatus(order.id, 'shipped')}>
														Mark as Shipped
													</Button>
												)}
												{order.status === 'shipped' && !(order.delivery?.isPickup || order.deliveryType === 'pickup' || (order.scheduledDate && order.delivery?.isPickup !== false)) && (
													<Button onClick={() => updateOrderStatus(order.id, 'delivered')}>
														Mark as Delivered
													</Button>
												)}
												{(order.delivery?.isPickup || order.deliveryType === 'pickup' || (order.scheduledDate && order.delivery?.isPickup !== false)) && order.status !== 'delivered' && order.status !== 'cancelled' && (
													<p style={{ fontSize: '0.85em', color: '#666', margin: 0, fontStyle: 'italic' }}>
														Pickup order - will be automatically marked as delivered on scheduled date
													</p>
												)}
												{(order.status === 'placed' || order.status === 'confirmed') && (
													<Button variant="secondary" onClick={() => updateOrderStatus(order.id, 'cancelled')}>
														Cancel Order
													</Button>
												)}
											</div>
										</div>
									</Card>
								);
							})}
						</div>
					)}
				</Card>
			</div>
		);
	}

	// Customer view: Enhanced list with tracking, payment, and calendar
	const openFeedbackModal = (order: any, line: any) => {
		const existingFeedback = existingFeedbacks.get(`${order.id}-${line.itemId}`);
		setSelectedOrder(order);
		setSelectedItem({ itemId: line.itemId, ...line }); // Ensure itemId is set
		if (existingFeedback) {
			setRating(existingFeedback.rating);
			setComment(existingFeedback.comment || '');
		} else {
			setRating(5);
			setComment('');
		}
		setShowFeedbackModal(true);
	};

	const submitFeedback = async () => {
		if (!selectedOrder || !selectedItem) return;
		
		try {
			const existingFeedback = existingFeedbacks.get(`${selectedOrder.id}-${selectedItem.itemId}`);
			
			if (existingFeedback) {
				// Update existing feedback
				await api.patch(`/feedback/${existingFeedback.id}`, {
					rating,
					comment: comment || undefined,
				});
				setMessage('Feedback updated successfully!');
			} else {
				// Create new feedback
				await api.post('/feedback', {
					itemId: selectedItem.itemId,
					orderId: selectedOrder.id,
					rating,
					comment: comment || undefined,
				});
				setMessage('Thank you for your feedback!');
			}
			
			setShowFeedbackModal(false);
			loadFeedbacks();
			loadOrders();
		} catch (e: any) {
			setMessage(e?.response?.data?.error || 'Failed to submit feedback');
		}
	};

	const isWithin7DaysOfDelivery = (order: any): boolean => {
		if (order.status !== 'delivered') return false;
		const deliveredHistory = order.history?.find((h: any) => h.status === 'delivered');
		if (!deliveredHistory) return false;
		const deliveredDate = new Date(deliveredHistory.timestamp);
		const daysSinceDelivery = (Date.now() - deliveredDate.getTime()) / (1000 * 60 * 60 * 24);
		return daysSinceDelivery <= 7;
	};

	const openReplacementModal = (order: any) => {
		setReplacementOrder(order);
		setReplacementReason('');
		setSelectedReplacementItems(new Map());
		setShowReplacementModal(true);
	};

	const submitReplacementRequest = async () => {
		if (!replacementOrder) return;
		if (!replacementReason.trim()) {
			setMessage('Please provide a reason for replacement');
			return;
		}
		if (selectedReplacementItems.size === 0) {
			setMessage('Please select at least one item to replace');
			return;
		}

		try {
			const items = Array.from(selectedReplacementItems.entries()).map(([lineIndex, qty]) => ({
				lineIndex,
				qty,
			}));

			await api.post(`/orders/${replacementOrder.id}/replacement`, {
				reason: replacementReason.trim(),
				items,
			});

			setMessage('Replacement request submitted successfully! The retailer will be notified.');
			setShowReplacementModal(false);
			loadOrders();
		} catch (e: any) {
			setMessage(e?.response?.data?.error || 'Failed to submit replacement request');
		}
	};

	return (
		<div className="grid" style={{ gap: 16 }}>
			<h1 style={{ margin: 0 }}>My Orders</h1>
			{message && <p className="subtitle">{message}</p>}
			<FilterUI />
			{customerOrders.length === 0 ? (
				<Card>
					<p className="subtitle">No orders found. {orders.length === 0 ? 'Start shopping!' : 'Try adjusting your filters.'}</p>
				</Card>
			) : (
				<div className="grid">
					{customerOrders.map((o) => {
						const total = o.lines?.reduce((sum: number, l: any) => sum + l.qty * l.unitPrice, 0) || 0;

						const downloadCalendar = async () => {
							try {
								const response = await api.get(`/orders/${o.id}/calendar`, {
									responseType: 'blob',
								});
								const url = window.URL.createObjectURL(new Blob([response.data]));
								const link = document.createElement('a');
								link.href = url;
								link.setAttribute('download', `order-${o.id}.ics`);
								document.body.appendChild(link);
								link.click();
								link.remove();
								window.URL.revokeObjectURL(url);
							} catch (e: any) {
								setMessage(e?.response?.data?.error || 'Failed to download calendar');
							}
						};

						return (
							<Card key={o.id}>
								<div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
									<div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16 }}>
										<div style={{ flex: 1 }}>
											<h3>Order #{o.id}</h3>
											<p className="subtitle">Placed: {new Date(o.createdAt).toLocaleString()}</p>
											<p style={{ marginTop: 8, marginBottom: 8 }}>
												Status: <span style={{ 
													fontWeight: 'bold',
													color: getStatusColor(o.status)
												}}>{o.status.toUpperCase()}</span>
											</p>
											
											{/* Order History Timeline */}
											{o.history && o.history.length > 0 && (
												<div style={{ marginTop: 12, padding: 12, backgroundColor: '#f9fafb', borderRadius: 8 }}>
													<strong style={{ display: 'block', marginBottom: 8 }}>Order Timeline:</strong>
													{o.history.map((h: any, idx: number) => (
														<div key={idx} style={{ marginLeft: 8, marginTop: 4, fontSize: '0.9em' }}>
															<span style={{ color: '#6b7280' }}>
																{new Date(h.timestamp).toLocaleString()}
															</span>
															{' - '}
															<span style={{ fontWeight: 'bold', color: getStatusColor(h.status) }}>
																{h.status.toUpperCase()}
															</span>
															{h.note && <span style={{ color: '#6b7280' }}>: {h.note}</span>}
														</div>
													))}
												</div>
											)}

											<div style={{ marginTop: 12 }}>
												<strong>Items:</strong>
												{o.lines?.map((line: any, idx: number) => {
													const item = items.find(i => i.id === line.itemId);
													const existingFeedback = existingFeedbacks.get(`${o.id}-${line.itemId}`);
													return (
														<div key={idx} style={{ marginLeft: 8, marginTop: 8, padding: 8, backgroundColor: '#f9fafb', borderRadius: 4 }}>
															<div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
																<div>
																	<strong>{item?.title || 'Unknown Item'}</strong>
																	<div style={{ fontSize: '0.9em', color: '#666', marginTop: 2 }}>
																		Qty: {line.qty} × ₹{line.unitPrice} = ₹{(line.qty * line.unitPrice).toFixed(2)}
																	</div>
																	{existingFeedback && (
																		<div style={{ marginTop: 4, fontSize: '0.85em' }}>
																			<span style={{ color: '#10b981' }}>
																				{'⭐'.repeat(existingFeedback.rating)}{'☆'.repeat(5 - existingFeedback.rating)}
																			</span>
																			{existingFeedback.comment && (
																				<span style={{ marginLeft: 8, color: '#666' }}>"{existingFeedback.comment}"</span>
																			)}
																		</div>
																	)}
																</div>
																{o.status === 'delivered' && (
																	<Button
																		variant={existingFeedback ? "secondary" : "primary"}
																		onClick={() => openFeedbackModal(o, line)}
																		style={{ fontSize: '0.9em', padding: '6px 12px' }}
																	>
																		{existingFeedback ? 'Edit Review' : 'Leave Review'}
																	</Button>
																)}
															</div>
														</div>
													);
												})}
											</div>
											
											<p style={{ marginTop: 12, fontSize: '1.1em', fontWeight: 'bold' }}>
												Total: ${total.toFixed(2)}
											</p>
											
											{/* Payment Information */}
											<div style={{ marginTop: 12, padding: 12, backgroundColor: '#f0f9ff', borderRadius: 8 }}>
												<strong>Payment:</strong>
												<div style={{ marginLeft: 8, marginTop: 4 }}>
													Method: {o.payment?.method?.toUpperCase() || 'N/A'}
												</div>
												<div style={{ marginLeft: 8, marginTop: 4 }}>
													Status: <span style={{ 
														fontWeight: 'bold',
														color: o.payment?.status === 'paid' ? '#10b981' : '#f59e0b'
													}}>
														{o.payment?.status?.toUpperCase() || 'PENDING'}
													</span>
												</div>
												{o.payment?.transactionId && (
													<div style={{ marginLeft: 8, marginTop: 4, fontSize: '0.9em', color: '#6b7280' }}>
														Transaction: {o.payment.transactionId}
													</div>
												)}
												{o.payment?.method === 'online' && o.payment?.status === 'pending' && o.payment?.transactionId && (
													<Button 
														onClick={() => window.location.href = `/payment/${o.payment.transactionId}`}
														style={{ marginTop: 8 }}
													>
														Complete Payment
													</Button>
												)}
											</div>

											{/* Delivery Information */}
											{o.delivery && (
												<div style={{ marginTop: 12, padding: 12, backgroundColor: '#f0fdf4', borderRadius: 8 }}>
													<strong>{o.delivery.isPickup || o.deliveryType === 'pickup' ? 'Pickup Information:' : 'Delivery Information:'}</strong>
													{o.delivery.trackingNumber && (
														<div style={{ marginLeft: 8, marginTop: 4 }}>
															<strong>Tracking:</strong> {o.delivery.trackingNumber}
															{o.delivery.carrier && <span> ({o.delivery.carrier})</span>}
														</div>
													)}
													{o.delivery.eta && (
														<div style={{ marginLeft: 8, marginTop: 4 }}>
															<strong>ETA:</strong> {new Date(o.delivery.eta).toLocaleString()}
														</div>
													)}
													{o.delivery.address && (
														<div style={{ marginLeft: 8, marginTop: 4 }}>
															<strong>{o.delivery.isPickup || o.deliveryType === 'pickup' ? 'Pickup Address:' : 'Address:'}</strong>
															<div style={{ marginLeft: 8, marginTop: 2 }}>
																{o.delivery.address.street && <div>{o.delivery.address.street}</div>}
																{o.delivery.address.city && o.delivery.address.state && (
																	<div>{o.delivery.address.city}, {o.delivery.address.state} {o.delivery.address.zipCode}</div>
																)}
																{o.delivery.address.country && <div>{o.delivery.address.country}</div>}
															</div>
														</div>
													)}
												</div>
											)}

											{/* Calendar Download for Offline Orders */}
											{o.scheduledDate && o.payment?.method === 'cod' && (
												<div style={{ marginTop: 12 }}>
													<Button variant="secondary" onClick={downloadCalendar}>
														📅 Add to Calendar
													</Button>
													<p className="subtitle" style={{ marginTop: 4, fontSize: '0.85em' }}>
														Scheduled: {new Date(o.scheduledDate).toLocaleString()}
													</p>
												</div>
											)}

											{/* Replacement Request Section */}
											{o.status === 'delivered' && (
												<div style={{ marginTop: 12, padding: 12, backgroundColor: '#fef3c7', borderRadius: 8, border: '1px solid #f59e0b' }}>
													{o.replacementRequest ? (
														<div>
															<strong style={{ display: 'block', marginBottom: 8 }}>Replacement Request Status:</strong>
															<p style={{ margin: '4px 0', fontWeight: 'bold', color: 
																o.replacementRequest.status === 'approved' ? '#10b981' :
																o.replacementRequest.status === 'rejected' ? '#ef4444' :
																o.replacementRequest.status === 'completed' ? '#10b981' :
																'#f59e0b'
															}}>
																{o.replacementRequest.status.toUpperCase()}
															</p>
															<p style={{ margin: '4px 0', fontSize: '0.9em' }}>
																<strong>Reason:</strong> {o.replacementRequest.reason}
															</p>
															{o.replacementRequest.note && (
																<p style={{ margin: '4px 0', fontSize: '0.9em' }}>
																	<strong>Note:</strong> {o.replacementRequest.note}
																</p>
															)}
															{o.replacementRequest.replacementOrderId && (
																<p style={{ margin: '4px 0', fontSize: '0.9em' }}>
																	<strong>Replacement Order:</strong> #{o.replacementRequest.replacementOrderId}
																</p>
															)}
															<p className="subtitle" style={{ marginTop: 4, fontSize: '0.85em' }}>
																Requested: {new Date(o.replacementRequest.requestedAt).toLocaleString()}
															</p>
														</div>
													) : isWithin7DaysOfDelivery(o) ? (
														<div>
															<strong style={{ display: 'block', marginBottom: 8 }}>Need a Replacement?</strong>
															<p className="subtitle" style={{ marginBottom: 8, fontSize: '0.9em' }}>
																You can request a replacement within 7 days of delivery
															</p>
															<Button 
																variant="secondary"
																onClick={() => openReplacementModal(o)}
																style={{ backgroundColor: '#fef3c7', color: '#92400e', borderColor: '#f59e0b' }}
															>
																Request Replacement
															</Button>
														</div>
													) : (
														<p className="subtitle" style={{ fontSize: '0.9em', color: '#6b7280' }}>
															Replacement window has expired (7 days from delivery)
														</p>
													)}
												</div>
											)}

											{/* Cancel Order Button for Customers */}
											{o.status !== 'delivered' && o.status !== 'cancelled' && (
												<div style={{ marginTop: 12 }}>
													<Button 
														variant="secondary" 
														onClick={() => {
															if (confirm(`Are you sure you want to cancel Order #${o.id}? This action cannot be undone.`)) {
																updateOrderStatus(o.id, 'cancelled', 'Cancelled by customer');
															}
														}}
														style={{ 
															backgroundColor: '#fee', 
															color: '#c00', 
															borderColor: '#c00' 
														}}
													>
														Cancel Order
													</Button>
													<p className="subtitle" style={{ marginTop: 4, fontSize: '0.85em' }}>
														You can cancel this order as long as it hasn't been delivered
													</p>
												</div>
											)}
										</div>
									</div>
								</div>
							</Card>
						);
					})}
				</div>
			)}

			{/* Replacement Action Modal (for retailers) */}
			{showReplacementActionModal && selectedReplacementOrder && (
				<div style={{
					position: 'fixed',
					top: 0,
					left: 0,
					right: 0,
					bottom: 0,
					backgroundColor: 'rgba(0, 0, 0, 0.5)',
					display: 'flex',
					alignItems: 'center',
					justifyContent: 'center',
					zIndex: 1000,
				}} onClick={() => setShowReplacementActionModal(false)}>
					<Card style={{
						maxWidth: 500,
						width: '90%',
						maxHeight: '90vh',
						overflow: 'auto',
					}} onClick={(e) => e.stopPropagation()}>
						<h2 style={{ marginTop: 0 }}>
							{replacementAction === 'approved' ? 'Approve' : 'Reject'} Replacement Request
						</h2>
						
						<div style={{ marginBottom: 20 }}>
							<strong>Order:</strong> #{selectedReplacementOrder.id}
						</div>
						
						<div style={{ marginBottom: 20 }}>
							<strong>Customer Reason:</strong>
							<p style={{ margin: '4px 0', padding: 12, backgroundColor: '#f9fafb', borderRadius: 8 }}>
								{selectedReplacementOrder.replacementRequest?.reason}
							</p>
						</div>

						<div style={{ marginBottom: 20 }}>
							<strong>Items Requested for Replacement:</strong>
							{selectedReplacementOrder.replacementRequest?.items.map((item: any, idx: number) => {
								const line = selectedReplacementOrder.lines[item.lineIndex];
								const product = items.find(i => i.id === line.itemId);
								return (
									<div key={idx} style={{ marginLeft: 8, marginTop: 4, fontSize: '0.9em' }}>
										{product?.title || 'Unknown Item'} - Qty: {item.qty} (Original: {line.qty})
									</div>
								);
							})}
						</div>

						<div style={{ marginBottom: 20 }}>
							<label className="label" style={{ display: 'block', marginBottom: 8, fontWeight: 'bold' }}>
								Note {replacementAction === 'rejected' ? '(Required)' : '(Optional)'}:
							</label>
							<textarea
								value={replacementNote}
								onChange={(e) => setReplacementNote(e.target.value)}
								placeholder={replacementAction === 'approved' ? 'Add any notes about the replacement...' : 'Please provide a reason for rejection...'}
								style={{
									width: '100%',
									minHeight: 100,
									padding: 12,
									border: '1px solid var(--border)',
									borderRadius: 8,
									fontFamily: 'inherit',
									fontSize: '0.9em',
									resize: 'vertical',
								}}
								required={replacementAction === 'rejected'}
							/>
						</div>

						{replacementAction === 'approved' && (
							<div style={{ 
								marginBottom: 20, 
								padding: 12, 
								backgroundColor: '#d1fae5', 
								borderRadius: 8,
								border: '1px solid #10b981'
							}}>
								<strong style={{ display: 'block', marginBottom: 4 }}>✓ Approval Action:</strong>
								<p className="subtitle" style={{ margin: 0, fontSize: '0.9em' }}>
									A replacement order will be automatically created and you can dispatch it.
								</p>
							</div>
						)}

						<div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
							<Button
								variant="secondary"
								onClick={() => {
									setShowReplacementActionModal(false);
									setSelectedReplacementOrder(null);
									setReplacementNote('');
								}}
							>
								Cancel
							</Button>
							<Button
								onClick={() => updateReplacementStatus(selectedReplacementOrder.id, replacementAction, replacementNote || undefined)}
								disabled={replacementAction === 'rejected' && !replacementNote.trim()}
								style={replacementAction === 'rejected' ? { backgroundColor: '#fee', color: '#c00', borderColor: '#c00' } : {}}
							>
								{replacementAction === 'approved' ? 'Approve & Create Replacement Order' : 'Reject Request'}
							</Button>
						</div>
					</Card>
				</div>
			)}

			{/* Replacement Request Modal */}
			{showReplacementModal && replacementOrder && (
				<div style={{
					position: 'fixed',
					top: 0,
					left: 0,
					right: 0,
					bottom: 0,
					backgroundColor: 'rgba(0, 0, 0, 0.5)',
					display: 'flex',
					alignItems: 'center',
					justifyContent: 'center',
					zIndex: 1000,
				}} onClick={() => setShowReplacementModal(false)}>
					<Card style={{
						maxWidth: 600,
						width: '90%',
						maxHeight: '90vh',
						overflow: 'auto',
						position: 'relative',
						zIndex: 1001,
					}} onClick={(e) => e.stopPropagation()}>
						<h2 style={{ marginTop: 0 }}>Request Replacement - Order #{replacementOrder.id}</h2>
						
						<div style={{ marginBottom: 20 }}>
							<strong style={{ display: 'block', marginBottom: 8 }}>Select Items to Replace:</strong>
							{replacementOrder.lines?.map((line: any, idx: number) => {
								const item = items.find(i => i.id === line.itemId);
								const selectedQty = selectedReplacementItems.get(idx) || 0;
								return (
									<div 
										key={idx} 
										style={{ 
											marginBottom: 12, 
											padding: 12, 
											backgroundColor: selectedQty > 0 ? '#fef3c7' : '#f9fafb', 
											borderRadius: 8,
											border: selectedQty > 0 ? '2px solid var(--primary)' : '1px solid var(--border)',
											cursor: 'pointer',
											userSelect: 'none'
										}}
										onClick={(e) => {
											e.preventDefault();
											e.stopPropagation();
											setSelectedReplacementItems(prev => {
												const newMap = new Map(prev);
												const currentQty = newMap.get(idx) || 0;
												if (currentQty > 0) {
													newMap.delete(idx);
												} else {
													newMap.set(idx, line.qty);
												}
												return newMap;
											});
										}}
										onMouseDown={(e) => {
											// Prevent text selection but allow clicks
											if (e.detail > 1) {
												e.preventDefault();
											}
										}}
									>
										<div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
											<div style={{ flex: 1 }}>
												<strong>{item?.title || 'Unknown Item'}</strong>
												<p className="subtitle" style={{ margin: '4px 0', fontSize: '0.9em' }}>
													Original Qty: {line.qty} × ₹{line.unitPrice}
												</p>
											</div>
											{selectedQty > 0 ? (
												<span style={{ color: 'var(--primary)', fontWeight: 'bold', marginLeft: 12 }}>✓ Selected</span>
											) : (
												<span style={{ color: '#6b7280', fontSize: '0.9em', marginLeft: 12 }}>Click to select</span>
											)}
										</div>
										{selectedQty > 0 && (
											<div style={{ marginTop: 8 }} onClick={(e) => e.stopPropagation()}>
												<label className="label" style={{ fontSize: '0.9em' }}>Replacement Quantity:</label>
												<input
													type="text"
													value={selectedQty || ''}
													onChange={(e) => {
														const inputValue = e.target.value;
														if (inputValue === '') {
															const newMap = new Map(selectedReplacementItems);
															newMap.set(idx, 0);
															setSelectedReplacementItems(newMap);
															return;
														}
														if (!/^\d+$/.test(inputValue)) {
															return;
														}
														const numValue = parseInt(inputValue);
														if (!isNaN(numValue)) {
															const newMap = new Map(selectedReplacementItems);
															newMap.set(idx, numValue);
															setSelectedReplacementItems(newMap);
														}
													}}
													onBlur={(e) => {
														const numValue = parseInt(e.target.value) || 1;
														const qty = Math.max(1, Math.min(line.qty, numValue));
														const newMap = new Map(selectedReplacementItems);
														newMap.set(idx, qty);
														setSelectedReplacementItems(newMap);
													}}
													style={{ 
														width: 100,
														padding: '8px',
														border: '1px solid var(--border)',
														borderRadius: '4px',
														fontFamily: 'inherit',
														fontSize: 'inherit'
													}}
												/>
												<p className="subtitle" style={{ marginTop: 4, fontSize: '0.85em' }}>
													Maximum: {line.qty} units
												</p>
											</div>
										)}
									</div>
								);
							})}
						</div>

						<div style={{ marginBottom: 20 }}>
							<label className="label" style={{ display: 'block', marginBottom: 8, fontWeight: 'bold' }}>
								Reason for Replacement <span style={{ color: 'red' }}>*</span>:
							</label>
							<textarea
								value={replacementReason}
								onChange={(e) => setReplacementReason(e.target.value)}
								placeholder="Please describe why you need a replacement (e.g., damaged item, wrong item received, defective product)..."
								style={{
									width: '100%',
									minHeight: 120,
									padding: 12,
									border: '1px solid var(--border)',
									borderRadius: 8,
									fontFamily: 'inherit',
									fontSize: '0.9em',
									resize: 'vertical',
								}}
								maxLength={500}
								required
							/>
							<p className="subtitle" style={{ marginTop: 4, fontSize: '0.85em' }}>
								{replacementReason.length}/500 characters
							</p>
						</div>

						<div style={{ 
							marginBottom: 20, 
							padding: 12, 
							backgroundColor: '#fef3c7', 
							borderRadius: 8,
							border: '1px solid #f59e0b'
						}}>
							<strong style={{ display: 'block', marginBottom: 4 }}>⚠️ Important:</strong>
							<p className="subtitle" style={{ margin: 0, fontSize: '0.9em' }}>
								• Replacement requests must be made within 7 days of delivery<br/>
								• The retailer will review your request and notify you of the decision<br/>
								• If approved, a replacement order will be created and dispatched
							</p>
						</div>

						<div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
							<Button
								variant="secondary"
								onClick={() => setShowReplacementModal(false)}
							>
								Cancel
							</Button>
							<Button
								onClick={(e) => {
									e.preventDefault();
									e.stopPropagation();
									submitReplacementRequest();
								}}
								disabled={!replacementReason.trim() || selectedReplacementItems.size === 0}
								style={{ 
									position: 'relative',
									zIndex: 10,
									cursor: (!replacementReason.trim() || selectedReplacementItems.size === 0) ? 'not-allowed' : 'pointer'
								}}
							>
								Submit Replacement Request
							</Button>
						</div>
						{(!replacementReason.trim() || selectedReplacementItems.size === 0) && (
							<p className="subtitle" style={{ marginTop: 8, fontSize: '0.85em', color: '#ef4444', textAlign: 'right' }}>
								{!replacementReason.trim() && selectedReplacementItems.size === 0 
									? 'Please provide a reason and select at least one item'
									: !replacementReason.trim() 
									? 'Please provide a reason for replacement'
									: 'Please select at least one item to replace'}
							</p>
						)}
					</Card>
				</div>
			)}

			{/* Feedback Modal */}
			{showFeedbackModal && selectedOrder && selectedItem && (
				<div style={{
					position: 'fixed',
					top: 0,
					left: 0,
					right: 0,
					bottom: 0,
					backgroundColor: 'rgba(0, 0, 0, 0.5)',
					display: 'flex',
					alignItems: 'center',
					justifyContent: 'center',
					zIndex: 1000,
				}} onClick={() => setShowFeedbackModal(false)}>
					<Card style={{
						maxWidth: 500,
						width: '90%',
						maxHeight: '90vh',
						overflow: 'auto',
					}} onClick={(e) => e.stopPropagation()}>
						<h2 style={{ marginTop: 0 }}>Leave a Review</h2>
						
						{selectedItem && selectedItem.itemId ? (() => {
							const item = items.find(i => i.id === selectedItem.itemId);
							return (
								<div style={{ marginBottom: 20 }}>
									<strong>{item?.title || 'Product'}</strong>
									<p className="subtitle" style={{ margin: '4px 0 0 0' }}>
										Order #{selectedOrder.id} • Delivered
									</p>
								</div>
							);
						})() : (
							<div style={{ marginBottom: 20, padding: 12, backgroundColor: '#fee', borderRadius: 8 }}>
								<p style={{ margin: 0, color: '#ef4444' }}>Error: Product information not available</p>
							</div>
						)}

						<div style={{ marginBottom: 20 }}>
							<strong style={{ display: 'block', marginBottom: 8 }}>Rating:</strong>
							<div style={{ display: 'flex', gap: 8, fontSize: '2em', cursor: 'pointer' }}>
								{[1, 2, 3, 4, 5].map((star) => (
									<span
										key={star}
										onClick={() => setRating(star)}
										style={{
											color: star <= rating ? '#fbbf24' : '#d1d5db',
											cursor: 'pointer',
											transition: 'color 0.2s',
										}}
									>
										★
									</span>
								))}
							</div>
							<p className="subtitle" style={{ marginTop: 4, fontSize: '0.9em' }}>
								{rating === 5 && 'Excellent'}
								{rating === 4 && 'Good'}
								{rating === 3 && 'Average'}
								{rating === 2 && 'Poor'}
								{rating === 1 && 'Very Poor'}
							</p>
						</div>

						<div style={{ marginBottom: 20 }}>
							<label style={{ display: 'block', marginBottom: 8, fontWeight: 'bold' }}>
								Review (Optional):
							</label>
							<textarea
								value={comment}
								onChange={(e) => setComment(e.target.value)}
								placeholder="Share your experience with this product..."
								style={{
									width: '100%',
									minHeight: 100,
									padding: 8,
									border: '1px solid #d1d5db',
									borderRadius: 4,
									fontFamily: 'inherit',
									fontSize: '0.9em',
									resize: 'vertical',
								}}
								maxLength={1000}
							/>
							<p className="subtitle" style={{ marginTop: 4, fontSize: '0.85em' }}>
								{comment.length}/1000 characters
							</p>
						</div>

						<div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
							<Button
								variant="secondary"
								onClick={() => setShowFeedbackModal(false)}
							>
								Cancel
							</Button>
							<Button
								onClick={submitFeedback}
								disabled={!selectedItem || !selectedItem.itemId}
							>
								{selectedItem && selectedItem.itemId && existingFeedbacks.get(`${selectedOrder.id}-${selectedItem.itemId}`) ? 'Update Review' : 'Submit Review'}
							</Button>
						</div>
					</Card>
				</div>
			)}
		</div>
	);
}
