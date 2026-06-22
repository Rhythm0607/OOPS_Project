import { useEffect, useMemo, useRef, useState } from 'react';
import { api, resolveAssetUrl } from '../shared/api';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { Input } from '../components/Input';
import { Link, useNavigate } from 'react-router-dom';

type Product = {
	id: string;
	ownerId: string;
	title: string;
	description?: string;
	category?: string;
	price?: number | null;
	discountPrice?: number;
	stockQty: number;
	moq: number;
	isWholesale: boolean;
	images?: string[];
	bulkDiscounts?: Array<{ minQty: number; pricePerUnit: number }>;
	priceVisibility?: string;
	distanceKm?: number;
	averageRating?: number;
	totalReviews?: number;
};

type Shop = {
	id: string;
	name: string;
	role: 'retailer' | 'wholesaler';
	email?: string;
	phone?: string;
	location?: { lat: number; lng: number };
	distanceKm?: number;
};

interface Review {
	id: string;
	rating: number;
	comment?: string;
	userName?: string;
	createdAt: string;
}

interface ReviewData {
	feedbacks: Review[];
	averageRating: number;
	totalReviews: number;
}

export function CustomerDashboard() {
	const navigate = useNavigate();
	const [items, setItems] = useState<Product[]>([]);
	const [totalItems, setTotalItems] = useState<number>(0);
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | undefined>();
	const [message, setMessage] = useState<string | undefined>();

	const [shops, setShops] = useState<Shop[]>([]);
	const [loadingShops, setLoadingShops] = useState(false);
	const [shopError, setShopError] = useState<string | undefined>();
	const [productFeedbacks, setProductFeedbacks] = useState<Map<string, { averageRating: number; totalReviews: number }>>(new Map());

	// Product details dialog
	const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
	const [productReviews, setProductReviews] = useState<ReviewData | null>(null);
	const [loadingReviews, setLoadingReviews] = useState(false);
	const [productQty, setProductQty] = useState(1);
	const reviewsSectionRef = useRef<HTMLDivElement | null>(null);
	const [currentImageIndex, setCurrentImageIndex] = useState(0);
	const [touchStart, setTouchStart] = useState<number | null>(null);
	const [touchEnd, setTouchEnd] = useState<number | null>(null);

	// Buy now modal
	const [showBuyNowModal, setShowBuyNowModal] = useState(false);
	const [buyNowProduct, setBuyNowProduct] = useState<Product | null>(null);
	const [buyNowQty, setBuyNowQty] = useState(1);
	const [paymentMethod, setPaymentMethod] = useState<'cod' | 'online'>('cod');
	const [deliveryType, setDeliveryType] = useState<'home' | 'pickup'>('home');
	const [pickupDate, setPickupDate] = useState<string>('');
	const [retailerAddress, setRetailerAddress] = useState<{ street?: string; city?: string; state?: string; zipCode?: string; country?: string } | null>(null);
	const [processingPayment, setProcessingPayment] = useState(false);
	const [savedAddresses, setSavedAddresses] = useState<Array<{ id: string; street: string; city: string; state: string; zipCode: string; country?: string; label?: string }>>([]);
	const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null);
	const [useNewAddress, setUseNewAddress] = useState(false);
	const [deliveryAddress, setDeliveryAddress] = useState<{ street: string; city: string; state: string; zipCode: string; country?: string }>({
		street: '',
		city: '',
		state: '',
		zipCode: '',
		country: 'India',
	});
	const [userRole, setUserRole] = useState<string>('');
	const [addingToCart, setAddingToCart] = useState<string | null>(null);
	const [cartSuccessMessage, setCartSuccessMessage] = useState<string | null>(null);

	// Filter states
	const [searchQuery, setSearchQuery] = useState<string>('');
	const [minPrice, setMinPrice] = useState<number | ''>('');
	const [maxPrice, setMaxPrice] = useState<number | ''>('');
	const [minStock, setMinStock] = useState<number | ''>('');
	const [includeOutOfStock, setIncludeOutOfStock] = useState(true);
	const [category, setCategory] = useState<string>('');
	const [showFilters, setShowFilters] = useState(false);
	const [minOrderQty, setMinOrderQty] = useState<number | ''>('');

	// Location filters
	const [useLocation, setUseLocation] = useState(false);
	const [userLat, setUserLat] = useState<number | ''>('');
	const [userLng, setUserLng] = useState<number | ''>('');
	const [radiusKm, setRadiusKm] = useState<number>(10);
	const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);

	const getCurrentLocation = () => {
		if (!navigator.geolocation) {
			setMessage('Geolocation is not supported in this browser.');
			return;
		}
		setMessage(undefined);
		navigator.geolocation.getCurrentPosition(
			(position) => {
				setUserLat(position.coords.latitude);
				setUserLng(position.coords.longitude);
				setUserLocation({ lat: position.coords.latitude, lng: position.coords.longitude });
				setUseLocation(true);
			},
			(err) => {
				console.error('Geolocation error', err);
				setMessage('Unable to access your current location. Please enter coordinates manually.');
			},
		);
	};

	// Load items from backend with filters applied server-side
	useEffect(() => {
		let cancelled = false;
		setLoading(true);
		setError(undefined);

		const params = new URLSearchParams();
		if (searchQuery) params.append('search', searchQuery);
		if (minPrice !== '') params.append('minPrice', String(minPrice));
		if (maxPrice !== '') params.append('maxPrice', String(maxPrice));
		if (minStock !== '') params.append('minStock', String(minStock));
		if (minOrderQty !== '') params.append('minQty', String(minOrderQty));
		if (!includeOutOfStock) params.append('inStock', 'true');
		if (category) params.append('category', category);

		const hasLocation = useLocation && userLocation;
		const endpoint = hasLocation || searchQuery ? '/search' : '/items';
		if (hasLocation && endpoint === '/search') {
			params.append('near', `${userLocation!.lat},${userLocation!.lng}`);
			params.append('radius', String(radiusKm));
		}

		const url = params.toString() ? `${endpoint}?${params.toString()}` : endpoint;

		api.get(url)
			.then((r) => {
				if (cancelled) return;
				const result = r.data?.items || [];
				setItems(result);
				setTotalItems(r.data?.count ?? result.length);
			})
			.catch((e) => {
				if (cancelled) return;
				setError(e?.response?.data?.error || e?.message || 'Failed to load products');
			})
			.finally(() => {
				if (cancelled) return;
				setLoading(false);
			});

		return () => {
			cancelled = true;
		};
	}, [searchQuery, minPrice, maxPrice, minStock, includeOutOfStock, category, minOrderQty, useLocation, userLocation?.lat, userLocation?.lng, radiusKm]);

	// Fetch nearby shops when location filter is active
	useEffect(() => {
		if (!useLocation || !userLocation) {
			setShops([]);
			setShopError(undefined);
			return;
		}

		let cancelled = false;
		setLoadingShops(true);
		setShopError(undefined);

		const params = new URLSearchParams({
			lat: String(userLocation.lat),
			lng: String(userLocation.lng),
			radius: String(radiusKm),
		});

		api.get(`/shops/nearby?${params.toString()}`)
			.then((r) => {
				if (cancelled) return;
				setShops(r.data?.shops || []);
			})
			.catch((e) => {
				if (cancelled) return;
				setShopError(e?.response?.data?.error || e?.message || 'Failed to load nearby shops');
			})
			.finally(() => {
				if (cancelled) return;
				setLoadingShops(false);
			});

		return () => {
			cancelled = true;
		};
	}, [useLocation, userLocation?.lat, userLocation?.lng, radiusKm]);

	// Load feedback for products
	useEffect(() => {
		if (items.length > 0) {
			loadProductFeedbacks();
		}
	}, [items]);

	// Keyboard navigation for image carousel
	useEffect(() => {
		if (!selectedProduct || !selectedProduct.images || selectedProduct.images.length <= 1) {
			return;
		}

		const handleKeyDown = (e: KeyboardEvent) => {
			if (!selectedProduct.images) return;
			if (e.key === 'ArrowLeft' && currentImageIndex > 0) {
				e.preventDefault();
				setCurrentImageIndex(currentImageIndex - 1);
			} else if (e.key === 'ArrowRight' && currentImageIndex < selectedProduct.images.length - 1) {
				e.preventDefault();
				setCurrentImageIndex(currentImageIndex + 1);
			}
		};

		window.addEventListener('keydown', handleKeyDown);
		return () => {
			window.removeEventListener('keydown', handleKeyDown);
		};
	}, [selectedProduct, currentImageIndex]);

	async function loadProductFeedbacks() {
		try {
			const feedbackMap = new Map<string, { averageRating: number; totalReviews: number }>();
			for (const item of items) {
				try {
					const res = await api.get(`/feedback/item/${item.id}`);
					if (res.data.totalReviews > 0) {
						feedbackMap.set(item.id, {
							averageRating: res.data.averageRating,
							totalReviews: res.data.totalReviews,
						});
					}
				} catch (e) {
					// Ignore errors for items without feedback
				}
			}
			setProductFeedbacks(feedbackMap);
		} catch (e) {
			console.error('Failed to load product feedbacks', e);
		}
	}

	// With server-side filtering, we can use items directly
	const filteredItems = useMemo(() => items, [items]);
	const retailerProducts = useMemo(() => filteredItems.filter((item) => !item.isWholesale), [filteredItems]);
	const wholesalerProducts = useMemo(() => filteredItems.filter((item) => item.isWholesale), [filteredItems]);

	const openBuyNow = async (item: Product) => {
		setBuyNowProduct(item);
		setBuyNowQty(item.moq || 1);
		setPaymentMethod('cod');
		setDeliveryType('home');
		setPickupDate('');
		setRetailerAddress(null);

		// Load retailer address if item has ownerId
		if (item.ownerId) {
			try {
				const retailerRes = await api.get(`/users/${item.ownerId}`);
				if (retailerRes.data?.address) {
					setRetailerAddress(retailerRes.data.address);
				}
			} catch (e) {
				console.error('Failed to load retailer address', e);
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

		setShowBuyNowModal(true);
	};

	const buyNowCheckout = async () => {
		if (!buyNowProduct) return;

		try {
			setProcessingPayment(true);
			setMessage(undefined);

			// Validate quantity
			if (buyNowQty < 1) {
				setMessage('Quantity must be at least 1');
				setProcessingPayment(false);
				return;
			}

			// Check MOQ
			if (buyNowProduct.moq && buyNowQty < buyNowProduct.moq) {
				setMessage(`Minimum Order Quantity (MOQ) is ${buyNowProduct.moq} units. Please order at least ${buyNowProduct.moq} units.`);
				setProcessingPayment(false);
				return;
			}

			// Check stock
			if (buyNowQty > buyNowProduct.stockQty) {
				setMessage(`Insufficient stock. Available: ${buyNowProduct.stockQty}, Requested: ${buyNowQty}`);
				setProcessingPayment(false);
				return;
			}

			const unitPrice = buyNowProduct.discountPrice ?? buyNowProduct.price;
			if (unitPrice === null || unitPrice === undefined) {
				setMessage('Price not available for this product. Please contact the seller.');
				setProcessingPayment(false);
				return;
			}

			// Validate based on delivery type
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
				// Note: Retailer shop address will be automatically fetched by the backend when creating the order
				// No need to fetch it here - backend will use the retailer's shopAddress from their account
			}

			const orderData: any = {
				lines: [{ itemId: buyNowProduct.id, qty: buyNowQty, unitPrice }],
				payment: {
					method: paymentMethod,
					status: paymentMethod === 'online' ? 'pending' : 'pending'
				},
				deliveryType,
			};

			// Add delivery address for home delivery
			if (deliveryType === 'home') {
				orderData.delivery = {
					address: deliveryAddress,
				};
			} else if (deliveryType === 'pickup') {
				// For pickup, backend will automatically use retailer's shopAddress
				// We don't need to send address here - backend will fetch it from retailer's account
				orderData.delivery = {
					isPickup: true,
				};
				// Set time to 10 AM on the pickup date
				const pickupDateTime = new Date(pickupDate);
				pickupDateTime.setHours(10, 0, 0, 0);
				orderData.scheduledDate = pickupDateTime.toISOString();
				orderData.pickupDate = pickupDate; // Also include the date as a separate field
			}

			const res = await api.post('/orders', orderData);

			// Handle online payment - redirect to payment page
			if (paymentMethod === 'online' && res.data.payment?.transactionId) {
				setShowBuyNowModal(false);
				// Redirect to payment page
				window.location.href = `/payment/${res.data.payment.transactionId}`;
				return;
			} else {
				// For pickup orders with pickup date, offer calendar download and Google Calendar link
				if (deliveryType === 'pickup' && pickupDate && res.data.id) {
					try {
						const calendarRes = await api.get(`/orders/${res.data.id}/calendar`);
						if (calendarRes.data) {
							// Auto-download .ics file
							if (calendarRes.data.data) {
								const blob = new Blob([calendarRes.data.data], { type: 'text/calendar' });
								const url = window.URL.createObjectURL(blob);
								const link = document.createElement('a');
								link.href = url;
								link.download = calendarRes.data.filename || 'order-pickup.ics';
								document.body.appendChild(link);
								link.click();
								document.body.removeChild(link);
								window.URL.revokeObjectURL(url);
							}

							// Show Google Calendar link in message
							if (calendarRes.data.googleCalendarUrl) {
								setMessage(
									`Order #${res.data.id} placed successfully! 📅 ` +
									`<a href="${calendarRes.data.googleCalendarUrl}" target="_blank" style="color: var(--primary); text-decoration: underline;">Add to Google Calendar</a> ` +
									`or download .ics file above.`
								);
							} else {
								setMessage(`Order #${res.data.id} placed successfully! Calendar file downloaded.`);
							}
						}
					} catch (e) {
						console.error('Failed to download calendar', e);
						setMessage(`Order #${res.data.id} placed successfully!`);
					}
				} else {
					setMessage(`Order #${res.data.id} placed successfully!`);
				}
				setShowBuyNowModal(false);
				setBuyNowQty(1);
				setBuyNowProduct(null);
				setPickupDate('');
			}
		} catch (e: any) {
			setMessage(e?.response?.data?.error || e?.message || 'Failed to place order');
		} finally {
			setProcessingPayment(false);
		}
	};

	async function addToCart(item: Product, qty: number) {
		try {
			setMessage(undefined);
			setCartSuccessMessage(null);
			setAddingToCart(item.id);

			// Validate quantity
			if (qty < 1) {
				setMessage('Quantity must be at least 1');
				setAddingToCart(null);
				return;
			}

			// Check MOQ
			if (item.moq && qty < item.moq) {
				setMessage(`Minimum Order Quantity (MOQ) is ${item.moq} units. Please add at least ${item.moq} units.`);
				setAddingToCart(null);
				return;
			}

			// Check stock
			if (qty > item.stockQty) {
				setMessage(`Insufficient stock. Available: ${item.stockQty}, Requested: ${qty}`);
				setAddingToCart(null);
				return;
			}

			await api.post('/cart/lines', { itemId: item.id, qty });

			// Show success message
			const successMsg = `✅ ${item.title} added to cart (${qty} ${qty === 1 ? 'unit' : 'units'})`;
			setCartSuccessMessage(successMsg);
			setMessage(successMsg);

			// Trigger cart count update by dispatching a custom event
			window.dispatchEvent(new Event('cartUpdated'));

			// Auto-hide success message after 3 seconds
			setTimeout(() => {
				setCartSuccessMessage(null);
			}, 3000);
		} catch (e: any) {
			setMessage(e?.response?.data?.error || e?.message || 'Failed to add to cart');
			setCartSuccessMessage(null);
		} finally {
			setAddingToCart(null);
		}
	}

	const clearFilters = () => {
		setSearchQuery('');
		setMinPrice('');
		setMaxPrice('');
		setMinStock('');
		setIncludeOutOfStock(true);
		setCategory('');
		setMinOrderQty('');
		setUseLocation(false);
		setUserLat('');
		setUserLng('');
		setUserLocation(null);
		setRadiusKm(10);
		setShops([]);
		setShopError(undefined);
		setMessage(undefined);
	};

	const openProductDetails = async (item: Product) => {
		setSelectedProduct(item);
		setProductQty(item.moq || 1); // Set initial quantity to MOQ
		setCurrentImageIndex(0); // Reset to first image
		setLoadingReviews(true);
		setProductReviews(null);

		try {
			// Fetch full product details including description
			const itemRes = await api.get(`/items/${item.id}`);
			const fullItem = itemRes.data;
			setSelectedProduct({ ...item, ...fullItem });
			setProductQty(fullItem.moq || item.moq || 1); // Update quantity based on fetched MOQ

			// Fetch reviews
			try {
				const reviewRes = await api.get(`/feedback/item/${item.id}`);
				setProductReviews({
					feedbacks: reviewRes.data.feedbacks || [],
					averageRating: reviewRes.data.averageRating || 0,
					totalReviews: reviewRes.data.totalReviews || 0,
				});
			} catch (e) {
				// Reviews might not exist yet, that's okay
				setProductReviews({
					feedbacks: [],
					averageRating: 0,
					totalReviews: 0,
				});
			}
		} catch (e: any) {
			setMessage(e?.response?.data?.error || e?.message || 'Failed to load product details');
		} finally {
			setLoadingReviews(false);
		}
	};

	const closeProductDetails = () => {
		setSelectedProduct(null);
		setProductReviews(null);
		setProductQty(1);
		setCurrentImageIndex(0);
	};

	// Swipe handlers for image carousel
	const minSwipeDistance = 50;

	const onTouchStart = (e: React.TouchEvent) => {
		setTouchEnd(null);
		setTouchStart(e.targetTouches[0].clientX);
	};

	const onTouchMove = (e: React.TouchEvent) => {
		setTouchEnd(e.targetTouches[0].clientX);
	};

	const onTouchEnd = () => {
		if (!touchStart || !touchEnd) return;
		const distance = touchStart - touchEnd;
		const isLeftSwipe = distance > minSwipeDistance;
		const isRightSwipe = distance < -minSwipeDistance;

		if (selectedProduct?.images && selectedProduct.images.length > 0) {
			if (isLeftSwipe && currentImageIndex < selectedProduct.images.length - 1) {
				setCurrentImageIndex(currentImageIndex + 1);
			}
			if (isRightSwipe && currentImageIndex > 0) {
				setCurrentImageIndex(currentImageIndex - 1);
			}
		}
	};

	const goToPreviousImage = () => {
		if (selectedProduct?.images && currentImageIndex > 0) {
			setCurrentImageIndex(currentImageIndex - 1);
		}
	};

	const goToNextImage = () => {
		if (selectedProduct?.images && currentImageIndex < selectedProduct.images.length - 1) {
			setCurrentImageIndex(currentImageIndex + 1);
		}
	};

	return (
		<div className="grid" style={{ gap: 16 }}>
			{/* Toast Notification for Cart Success */}
			{cartSuccessMessage && (
				<div style={{
					position: 'fixed',
					top: '80px',
					right: '20px',
					padding: '16px 20px',
					borderRadius: '8px',
					backgroundColor: '#10b981',
					color: 'white',
					border: '1px solid #059669',
					display: 'flex',
					alignItems: 'center',
					gap: '12px',
					fontWeight: 600,
					zIndex: 3000,
					boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
					animation: 'slideIn 0.3s ease-out',
					minWidth: '300px',
				}}>
					<span style={{ fontSize: '24px' }}>✅</span>
					<span>{cartSuccessMessage.replace('✅ ', '')}</span>
					<button
						onClick={() => setCartSuccessMessage(null)}
						style={{
							background: 'transparent',
							border: 'none',
							color: 'white',
							cursor: 'pointer',
							fontSize: '20px',
							marginLeft: 'auto',
							padding: '0 4px',
						}}
					>
						×
					</button>
				</div>
			)}

			<h1 style={{ margin: 0 }}>Customer</h1>
			{loading && <p>Loading...</p>}
			{error && (
				<div style={{
					padding: '12px 16px',
					borderRadius: '8px',
					backgroundColor: '#fee2e2',
					color: '#991b1b',
					border: '1px solid #ef4444',
					display: 'flex',
					alignItems: 'center',
					gap: '8px',
					fontWeight: 500,
				}}>
					❌ {error}
				</div>
			)}
			{message && !cartSuccessMessage && (
				<div style={{
					padding: '12px 16px',
					borderRadius: '8px',
					backgroundColor: '#fee2e2',
					color: '#991b1b',
					border: '1px solid #ef4444',
					display: 'flex',
					alignItems: 'center',
					gap: '8px',
					fontWeight: 500,
				}}>
					{message}
				</div>
			)}
			<div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
				<Link className="nav-link" to="/cart">Go to Cart →</Link>
				<Button variant="secondary" onClick={() => setShowFilters(!showFilters)}>
					{showFilters ? 'Hide Filters' : 'Show Filters'}
				</Button>
			</div>

			<Card>
				<Input
					label="Search Products"
					type="text"
					placeholder="Search by name or description..."
					value={searchQuery}
					onChange={(e) => setSearchQuery(e.target.value)}
				/>
			</Card>

			{showFilters && (
				<Card>
					<h3 style={{ marginTop: 0 }}>Filter Products</h3>
					<div className="grid" style={{ gap: 12 }}>
						<div className="row">
							<Input
								label="Min Price (₹)"
								type="number"
								placeholder="0"
								value={minPrice}
								onChange={(e) => setMinPrice(e.target.value === '' ? '' : Number(e.target.value))}
							/>
							<Input
								label="Max Price (₹)"
								type="number"
								placeholder="No limit"
								value={maxPrice}
								onChange={(e) => setMaxPrice(e.target.value === '' ? '' : Number(e.target.value))}
							/>
							<Input
								label="Min Stock Quantity"
								type="number"
								placeholder="0"
								value={minStock}
								onChange={(e) => setMinStock(e.target.value === '' ? '' : Number(e.target.value))}
							/>
						</div>
						<div className="row">
							<Input
								label="Max MOQ (Minimum Order Quantity)"
								type="number"
								placeholder="No limit"
								value={minOrderQty}
								onChange={(e) => setMinOrderQty(e.target.value === '' ? '' : Number(e.target.value))}
							/>
							<Input
								label="Category"
								type="text"
								placeholder="Category name"
								value={category}
								onChange={(e) => setCategory(e.target.value)}
							/>
						</div>
						<div style={{ borderTop: '1px solid var(--border)', paddingTop: 12 }}>
							<h4 style={{ marginTop: 0 }}>Location Filter</h4>
							<div className="row" style={{ alignItems: 'center', gap: 12 }}>
								<label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
									<input
										type="checkbox"
										checked={useLocation}
										onChange={(e) => {
											const enabled = e.target.checked;
											setUseLocation(enabled);
											if (enabled && !userLocation) {
												getCurrentLocation();
											}
										}}
									/>
									<span>Show products and shops near me</span>
								</label>
								<Button variant="secondary" onClick={getCurrentLocation}>
									Use Current Location
								</Button>
							</div>
							{useLocation && (
								<div className="row" style={{ gap: 12, marginTop: 12 }}>
									<Input
										label="Latitude"
										type="number"
										placeholder="e.g. 19.0760"
										value={userLat}
										onChange={(e) => {
											const val = e.target.value === '' ? '' : Number(e.target.value);
											setUserLat(val);
											if (val !== '' && userLng !== '') {
												setUserLocation({ lat: Number(val), lng: Number(userLng) });
											}
										}}
									/>
									<Input
										label="Longitude"
										type="number"
										placeholder="e.g. 72.8777"
										value={userLng}
										onChange={(e) => {
											const val = e.target.value === '' ? '' : Number(e.target.value);
											setUserLng(val);
											if (val !== '' && userLat !== '') {
												setUserLocation({ lat: Number(userLat), lng: Number(val) });
											}
										}}
									/>
									<Input
										label="Radius (km)"
										type="number"
										placeholder="10"
										value={radiusKm}
										onChange={(e) => setRadiusKm(e.target.value === '' ? 10 : Math.max(1, Number(e.target.value)))}
									/>
								</div>
							)}
							{useLocation && userLocation && (
								<p className="subtitle" style={{ marginTop: 8 }}>
									Filtering items and shops within {radiusKm} km of ({userLocation.lat.toFixed(4)}, {userLocation.lng.toFixed(4)})
								</p>
							)}
						</div>
						<div className="row" style={{ alignItems: 'center' }}>
							<label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
								<input
									type="checkbox"
									checked={includeOutOfStock}
									onChange={(e) => setIncludeOutOfStock(e.target.checked)}
								/>
								<span>Include out of stock items</span>
							</label>
							<Button variant="secondary" onClick={clearFilters}>Clear Filters</Button>
						</div>
						<p className="subtitle" style={{ margin: 0 }}>
							Showing {filteredItems.length} of {totalItems} products ({retailerProducts.length} retailer, {wholesalerProducts.length} wholesaler)
						</p>
					</div>
				</Card>
			)}

			{filteredItems.length === 0 && !loading && (
				<p className="subtitle">No products match your filters. Try adjusting your criteria.</p>
			)}

			{useLocation && (
				<Card>
					<h2 style={{ marginTop: 0 }}>Nearby Shops</h2>
					{loadingShops && <p>Loading nearby shops…</p>}
					{shopError && <p style={{ color: 'salmon' }}>{shopError}</p>}
					{!loadingShops && shops.length === 0 && !shopError && (
						<p className="subtitle">No shops found within {radiusKm} km.</p>
					)}
					<div className="grid" style={{ gap: 12 }}>
						{shops.map((shop) => (
							<Card key={shop.id}>
								<h3 style={{ marginTop: 0 }}>{shop.name}</h3>
								<p className="subtitle" style={{ marginBottom: 4, textTransform: 'capitalize' }}>
									{shop.role}
								</p>
								{shop.distanceKm !== undefined && (
									<p className="subtitle" style={{ marginBottom: 4 }}>
										📍 {shop.distanceKm} km away
									</p>
								)}
								{shop.email && (
									<p style={{ marginBottom: 4 }}>
										<strong>Email:</strong> {shop.email}
									</p>
								)}
								{shop.phone && (
									<p style={{ marginBottom: 0 }}>
										<strong>Phone:</strong> {shop.phone}
									</p>
								)}
							</Card>
						))}
					</div>
				</Card>
			)}

			{/* Retailer Products Section */}
			{retailerProducts.length > 0 && (
				<div>
					<h2 style={{ marginTop: 24, marginBottom: 16 }}>Retailer Products</h2>
					<div className="grid grid-3">
						{retailerProducts.map((i) => (
							<Card
								key={i.id}
								style={{
									cursor: 'pointer',
									transition: 'transform 0.2s, box-shadow 0.2s',
									position: 'relative',
								}}
								onMouseEnter={(e) => {
									e.currentTarget.style.transform = 'translateY(-2px)';
									e.currentTarget.style.boxShadow = '0 4px 12px rgba(0,0,0,0.15)';
								}}
								onMouseLeave={(e) => {
									e.currentTarget.style.transform = 'translateY(0)';
									e.currentTarget.style.boxShadow = '';
								}}
							>
								<div
									onClick={() => openProductDetails(i)}
									style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 10, pointerEvents: 'auto', cursor: 'pointer' }}
								/>
								<div style={{ position: 'relative', zIndex: 11, pointerEvents: 'none' }}>
									{i.images && i.images.length > 0 && (
										<div style={{ marginBottom: 12 }}>
											<img src={resolveAssetUrl(i.images[0])} alt={i.title} style={{ width: '100%', height: 200, objectFit: 'cover', borderRadius: 8 }} onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
										</div>
									)}
									<h3>{i.title}</h3>
									<p className="subtitle">{i.category ?? 'general'}</p>
									{productFeedbacks.get(i.id) && (() => {
										const fb = productFeedbacks.get(i.id)!;
										return (
											<div style={{ marginBottom: 8, fontSize: '0.9em' }}>
												<span style={{ color: '#fbbf24' }}>
													{'★'.repeat(Math.round(fb.averageRating))}{'☆'.repeat(5 - Math.round(fb.averageRating))}
												</span>
												<span style={{ marginLeft: 8, color: '#666' }}>
													<strong>{fb.averageRating.toFixed(1)}</strong> ({fb.totalReviews} {fb.totalReviews === 1 ? 'review' : 'reviews'})
												</span>
											</div>
										);
									})()}
									{!productFeedbacks.get(i.id) && (
										<div style={{ marginBottom: 8, fontSize: '0.9em', color: '#999' }}>
											No reviews yet
										</div>
									)}
									<div>
										{i.discountPrice ? (
											<div>
												<span style={{ textDecoration: 'line-through', opacity: 0.6, marginRight: 8 }}>₹{i.price}</span>
												<span className="price" style={{ color: 'green', fontWeight: 'bold' }}>₹{i.discountPrice}</span>
											</div>
										) : (
											<p className="price">₹{i.price}</p>
										)}
									</div>
								</div>
								<div style={{ height: 8 }} />
								<div style={{ position: 'relative', zIndex: 11, pointerEvents: 'none' }}>
									<p className="stock-left" style={{
										color: i.stockQty === 0 ? '#ef4444' : i.stockQty < 10 ? '#f59e0b' : 'var(--muted)',
										fontWeight: i.stockQty === 0 ? 'bold' : 'normal'
									}}>
										{i.stockQty === 0 ? 'Out of Stock' : `Stock left: ${i.stockQty}`}
									</p>
									{i.distanceKm !== undefined && (
										<p className="subtitle" style={{ fontSize: '0.85em', marginTop: 4 }}>
											📍 {i.distanceKm} km away
										</p>
									)}
								</div>
							</Card>
						))}
					</div>
				</div>
			)}

			{/* Wholesaler Products Section */}
			{wholesalerProducts.length > 0 && (
				<div>
					<h2 style={{ marginTop: 24, marginBottom: 16 }}>Wholesaler Products</h2>
					<div className="grid grid-3">
						{wholesalerProducts.map((i) => (
							<Card
								key={i.id}
								style={{
									cursor: 'pointer',
									transition: 'transform 0.2s, box-shadow 0.2s',
									position: 'relative',
								}}
								onMouseEnter={(e) => {
									e.currentTarget.style.transform = 'translateY(-2px)';
									e.currentTarget.style.boxShadow = '0 4px 12px rgba(0,0,0,0.15)';
								}}
								onMouseLeave={(e) => {
									e.currentTarget.style.transform = 'translateY(0)';
									e.currentTarget.style.boxShadow = '';
								}}
							>
								<div
									onClick={() => openProductDetails(i)}
									style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 10, pointerEvents: 'auto', cursor: 'pointer' }}
								/>
								<div style={{ position: 'relative', zIndex: 11, pointerEvents: 'none' }}>
									{i.images && i.images.length > 0 && (
										<div style={{ marginBottom: 12 }}>
											<img src={resolveAssetUrl(i.images[0])} alt={i.title} style={{ width: '100%', height: 200, objectFit: 'cover', borderRadius: 8 }} onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
										</div>
									)}
									<h3>{i.title}</h3>
									<p className="subtitle">{i.category ?? 'general'}</p>
									{productFeedbacks.get(i.id) && (() => {
										const fb = productFeedbacks.get(i.id)!;
										return (
											<div style={{ marginBottom: 8, fontSize: '0.9em' }}>
												<span style={{ color: '#fbbf24' }}>
													{'★'.repeat(Math.round(fb.averageRating))}{'☆'.repeat(5 - Math.round(fb.averageRating))}
												</span>
												<span style={{ marginLeft: 8, color: '#666' }}>
													{fb.averageRating.toFixed(1)} ({fb.totalReviews} {fb.totalReviews === 1 ? 'review' : 'reviews'})
												</span>
											</div>
										);
									})()}
									<div>
										{i.price !== null && i.price !== undefined ? (
											<p className="price">₹{i.price}</p>
										) : (
											<p className="subtitle" style={{ fontStyle: 'italic' }}>Price available on request (wholesale only)</p>
										)}
										{i.moq && i.moq > 1 && (
											<p className="subtitle" style={{ fontSize: '0.9em', marginTop: 4 }}>
												Minimum Order Quantity: {i.moq} units
											</p>
										)}
									</div>
								</div>
								<div style={{ height: 8 }} />
								<div style={{ position: 'relative', zIndex: 11, pointerEvents: 'none' }}>
									<p className="stock-left" style={{
										color: i.stockQty === 0 ? '#ef4444' : i.stockQty < 10 ? '#f59e0b' : 'var(--muted)',
										fontWeight: i.stockQty === 0 ? 'bold' : 'normal'
									}}>
										{i.stockQty === 0 ? 'Out of Stock' : `Stock left: ${i.stockQty}`}
									</p>
									{i.distanceKm !== undefined && (
										<p className="subtitle" style={{ fontSize: '0.85em', marginTop: 4 }}>
											📍 {i.distanceKm} km away
										</p>
									)}
								</div>
							</Card>
						))}
					</div>
				</div>
			)}

			{/* Product Details Dialog */}
			{selectedProduct && (
				<div
					style={{
						position: 'fixed',
						top: 0,
						left: 0,
						right: 0,
						bottom: 0,
						background: 'rgba(0, 0, 0, 0.7)',
						display: 'flex',
						alignItems: 'center',
						justifyContent: 'center',
						zIndex: 2000,
						padding: 20,
						overflowY: 'auto',
					}}
					onClick={closeProductDetails}
				>
					<Card
						style={{
							maxWidth: 900,
							width: '100%',
							maxHeight: '90vh',
							overflowY: 'auto',
							position: 'relative',
						}}
						onClick={(e) => e.stopPropagation()}
					>
						<button
							onClick={closeProductDetails}
							style={{
								position: 'absolute',
								top: 16,
								right: 16,
								background: 'transparent',
								border: 'none',
								fontSize: '28px',
								cursor: 'pointer',
								color: 'var(--muted)',
								width: 32,
								height: 32,
								display: 'flex',
								alignItems: 'center',
								justifyContent: 'center',
								borderRadius: '50%',
								transition: 'background 0.2s',
							}}
							onMouseEnter={(e) => {
								e.currentTarget.style.background = 'rgba(0,0,0,0.1)';
							}}
							onMouseLeave={(e) => {
								e.currentTarget.style.background = 'transparent';
							}}
						>
							×
						</button>

						<div style={{ display: 'flex', gap: 24, flexWrap: 'wrap' }}>
							{/* Product Image Carousel */}
							<div style={{ flex: '1 1 300px', minWidth: 300, position: 'relative' }}>
								{selectedProduct.images && selectedProduct.images.length > 0 ? (
									<div
										style={{
											position: 'relative',
											width: '100%',
											backgroundColor: '#f5f5f5',
											borderRadius: 8,
											overflow: 'hidden',
										}}
										onTouchStart={onTouchStart}
										onTouchMove={onTouchMove}
										onTouchEnd={onTouchEnd}
									>
										{/* Main Image */}
										<img
											src={resolveAssetUrl(selectedProduct.images[currentImageIndex])}
											alt={`${selectedProduct.title} - Image ${currentImageIndex + 1}`}
											style={{
												width: '100%',
												maxHeight: 500,
												objectFit: 'contain',
												display: 'block',
											}}
											onError={(e) => {
												(e.target as HTMLImageElement).style.display = 'none';
											}}
										/>

										{/* Navigation Buttons */}
										{selectedProduct.images.length > 1 && (
											<>
												{/* Previous Button */}
												{currentImageIndex > 0 && (
													<button
														onClick={goToPreviousImage}
														style={{
															position: 'absolute',
															left: 10,
															top: '50%',
															transform: 'translateY(-50%)',
															background: 'rgba(0, 0, 0, 0.5)',
															color: 'white',
															border: 'none',
															borderRadius: '50%',
															width: 40,
															height: 40,
															cursor: 'pointer',
															display: 'flex',
															alignItems: 'center',
															justifyContent: 'center',
															fontSize: '20px',
															zIndex: 10,
															transition: 'background 0.2s',
														}}
														onMouseEnter={(e) => {
															e.currentTarget.style.background = 'rgba(0, 0, 0, 0.7)';
														}}
														onMouseLeave={(e) => {
															e.currentTarget.style.background = 'rgba(0, 0, 0, 0.5)';
														}}
													>
														‹
													</button>
												)}

												{/* Next Button */}
												{currentImageIndex < selectedProduct.images.length - 1 && (
													<button
														onClick={goToNextImage}
														style={{
															position: 'absolute',
															right: 10,
															top: '50%',
															transform: 'translateY(-50%)',
															background: 'rgba(0, 0, 0, 0.5)',
															color: 'white',
															border: 'none',
															borderRadius: '50%',
															width: 40,
															height: 40,
															cursor: 'pointer',
															display: 'flex',
															alignItems: 'center',
															justifyContent: 'center',
															fontSize: '20px',
															zIndex: 10,
															transition: 'background 0.2s',
														}}
														onMouseEnter={(e) => {
															e.currentTarget.style.background = 'rgba(0, 0, 0, 0.7)';
														}}
														onMouseLeave={(e) => {
															e.currentTarget.style.background = 'rgba(0, 0, 0, 0.5)';
														}}
													>
														›
													</button>
												)}

												{/* Image Indicators */}
												<div style={{
													position: 'absolute',
													bottom: 10,
													left: '50%',
													transform: 'translateX(-50%)',
													display: 'flex',
													gap: 8,
													zIndex: 10,
												}}>
													{selectedProduct.images.map((_, index) => (
														<button
															key={index}
															onClick={() => setCurrentImageIndex(index)}
															style={{
																width: currentImageIndex === index ? 24 : 8,
																height: 8,
																borderRadius: 4,
																border: 'none',
																background: currentImageIndex === index ? 'white' : 'rgba(255, 255, 255, 0.5)',
																cursor: 'pointer',
																transition: 'all 0.2s',
																padding: 0,
															}}
														/>
													))}
												</div>

												{/* Image Counter */}
												<div style={{
													position: 'absolute',
													top: 10,
													right: 10,
													background: 'rgba(0, 0, 0, 0.5)',
													color: 'white',
													padding: '4px 12px',
													borderRadius: 12,
													fontSize: '0.85em',
													zIndex: 10,
												}}>
													{currentImageIndex + 1} / {selectedProduct.images.length}
												</div>
											</>
										)}
									</div>
								) : (
									<div style={{
										width: '100%',
										height: 400,
										display: 'flex',
										alignItems: 'center',
										justifyContent: 'center',
										backgroundColor: '#f5f5f5',
										borderRadius: 8,
										color: 'var(--muted)',
									}}>
										No Image Available
									</div>
								)}
							</div>

							{/* Product Details */}
							<div style={{ flex: '1 1 400px', minWidth: 300 }}>
								<h1 style={{ marginTop: 0, marginBottom: 8 }}>{selectedProduct.title}</h1>
								<p className="subtitle" style={{ marginBottom: 16, fontSize: '1.1em' }}>
									{selectedProduct.category ?? 'General'}
								</p>

								{/* Price */}
								<div style={{ marginBottom: 16 }}>
									{selectedProduct.price !== null && selectedProduct.price !== undefined && (
										<div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
											{(() => {
												// Show discount price as main if available, otherwise show regular price
												// discountPrice is the discounted/sale price (should be lower than price)
												const hasDiscount = selectedProduct.discountPrice != null && selectedProduct.discountPrice !== undefined && selectedProduct.discountPrice > 0;
												const displayPrice = hasDiscount ? selectedProduct.discountPrice : selectedProduct.price;
												const originalPrice = hasDiscount ? selectedProduct.price : null;

												return (
													<>
														<span style={{ fontSize: '1.8em', fontWeight: 'bold', color: 'var(--primary)' }}>
															₹{displayPrice}
														</span>
														{originalPrice && (
															<span style={{
																fontSize: '1.3em',
																textDecoration: 'line-through',
																color: 'var(--muted)'
															}}>
																₹{originalPrice}
															</span>
														)}
														<span className="subtitle">per unit</span>
													</>
												);
											})()}
										</div>
									)}
									{selectedProduct.price === null || selectedProduct.price === undefined ? (
										<p className="subtitle" style={{ fontStyle: 'italic' }}>Price available on request</p>
									) : null}
								</div>

								{/* Quantity Selection and Add to Cart */}
								<div style={{ marginBottom: 24 }}>
									<div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12, flexWrap: 'wrap' }}>
										<label style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 'bold' }}>
											Quantity:
											<input
												type="text"
												value={productQty || ''}
												onChange={(e) => {
													const inputValue = e.target.value;
													// Allow empty string for typing
													if (inputValue === '') {
														setProductQty(0);
														return;
													}
													// Only allow numbers
													if (!/^\d+$/.test(inputValue)) {
														return;
													}
													const numValue = parseInt(inputValue);
													if (!isNaN(numValue)) {
														// Allow any number while typing, validation happens on blur/submit
														setProductQty(numValue);
													}
												}}
												onBlur={(e) => {
													// Ensure value is within bounds when user leaves the field
													const numValue = parseInt(e.target.value) || 0;
													if (numValue > 0) {
														const val = Math.max(selectedProduct.moq || 1, Math.min(selectedProduct.stockQty, numValue));
														setProductQty(val);
													}
												}}
												placeholder={`Min: ${selectedProduct.moq || 1}`}
												style={{
													width: 100,
													padding: '8px',
													border: '1px solid var(--border)',
													borderRadius: '4px',
													fontFamily: 'inherit',
													fontSize: 'inherit'
												}}
											/>
										</label>
										<span className="subtitle" style={{ fontSize: '0.9em' }}>
											Available: {selectedProduct.stockQty} units
										</span>
									</div>
									{selectedProduct.moq && selectedProduct.moq > 1 && (
										<div style={{
											marginBottom: 12,
											padding: 8,
											backgroundColor: productQty < selectedProduct.moq ? '#fef3c7' : '#d1fae5',
											borderRadius: 4,
											border: `1px solid ${productQty < selectedProduct.moq ? '#f59e0b' : '#10b981'}`
										}}>
											<strong style={{ color: productQty < selectedProduct.moq ? '#f59e0b' : '#10b981' }}>
												{productQty < selectedProduct.moq ? '⚠️' : '✓'} Minimum Order Quantity (MOQ): {selectedProduct.moq} units
											</strong>
											{productQty < selectedProduct.moq && (
												<p style={{ margin: '4px 0 0 0', fontSize: '0.85em', color: '#92400e' }}>
													Please increase quantity to at least {selectedProduct.moq} units to proceed.
												</p>
											)}
										</div>
									)}
									{productQty >= (selectedProduct.moq || 1) && selectedProduct.price !== null && selectedProduct.price !== undefined && (
										<div style={{ marginBottom: 12, fontSize: '0.9em', color: '#666' }}>
											Total Price: ₹{((selectedProduct.discountPrice ?? selectedProduct.price) * productQty).toFixed(2)}
										</div>
									)}
								</div>

								{/* Action Buttons */}
								<div className="row" style={{ gap: 12, marginBottom: 24 }}>
									<Button
										onClick={() => addToCart(selectedProduct, productQty)}
										variant="secondary"
										disabled={
											selectedProduct.stockQty === 0 ||
											selectedProduct.price === null ||
											selectedProduct.price === undefined ||
											productQty < (selectedProduct.moq || 1) ||
											productQty > selectedProduct.stockQty ||
											addingToCart === selectedProduct.id
										}
										style={{ flex: 1 }}
									>
										{addingToCart === selectedProduct.id ? (
											<>⏳ Adding...</>
										) : (
											<>🛒 Add to Cart</>
										)}
									</Button>
									<Button
										onClick={() => {
											openBuyNow(selectedProduct);
											closeProductDetails();
										}}
										disabled={
											selectedProduct.stockQty === 0 ||
											selectedProduct.price === null ||
											selectedProduct.price === undefined
										}
										style={{ flex: 1 }}
									>
										Buy Now
									</Button>
									<Button
										variant="secondary"
										style={{ flex: 1 }}
										onClick={() => {
											reviewsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
										}}
									>
										⭐ View Reviews
									</Button>
								</div>

								{/* Description */}
								{selectedProduct.description && (
									<div style={{ marginBottom: 24 }}>
										<h3 style={{ marginBottom: 8 }}>Description</h3>
										<p style={{ lineHeight: 1.6, color: 'var(--text)', whiteSpace: 'pre-wrap' }}>
											{selectedProduct.description}
										</p>
									</div>
								)}

								{/* Product Info */}
								<div style={{ marginBottom: 24, padding: 16, backgroundColor: '#f9f9f9', borderRadius: 8 }}>
									<p style={{ margin: '4px 0' }}>
										<strong>MOQ:</strong> {selectedProduct.moq} units
									</p>
									<p style={{ margin: '4px 0' }}>
										<strong>Stock:</strong> {selectedProduct.stockQty} units
									</p>
									{selectedProduct.bulkDiscounts && selectedProduct.bulkDiscounts.length > 0 && (
										<div style={{ marginTop: 8 }}>
											<strong>Bulk Discounts:</strong>
											{selectedProduct.bulkDiscounts
												.sort((a, b) => a.minQty - b.minQty)
												.map((tier, idx) => (
													<div key={idx} style={{ marginLeft: 16, color: '#666', marginTop: 4 }}>
														{tier.minQty}+ units: ₹{tier.pricePerUnit}/unit
													</div>
												))}
										</div>
									)}
									{selectedProduct.distanceKm !== undefined && (
										<p style={{ margin: '4px 0' }}>
											<strong>Distance:</strong> {selectedProduct.distanceKm.toFixed(1)} km away
										</p>
									)}
								</div>
							</div>
						</div>

						{/* Reviews Section */}
						<div
							ref={reviewsSectionRef}
							style={{ marginTop: 32, borderTop: '1px solid var(--border)', paddingTop: 24 }}
						>
							<h2 style={{ marginTop: 0, marginBottom: 16 }}>Reviews</h2>

							{loadingReviews ? (
								<p className="subtitle">Loading reviews...</p>
							) : productReviews && productReviews.totalReviews > 0 ? (
								<>
									<div style={{
										display: 'flex',
										gap: 16,
										alignItems: 'center',
										marginBottom: 24,
										padding: 16,
										backgroundColor: '#fff7ed',
										borderRadius: 8,
									}}>
										<div style={{ textAlign: 'center' }}>
											<div style={{ fontSize: '2.5em', fontWeight: 'bold', color: '#fbbf24' }}>
												{productReviews.averageRating.toFixed(1)}
											</div>
											<div style={{ fontSize: '1.2em', color: '#fbbf24', marginTop: 4 }}>
												{'★'.repeat(Math.round(productReviews.averageRating))}
												{'☆'.repeat(5 - Math.round(productReviews.averageRating))}
											</div>
											<p className="subtitle" style={{ marginTop: 8, marginBottom: 0 }}>
												{productReviews.totalReviews} {productReviews.totalReviews === 1 ? 'review' : 'reviews'}
											</p>
										</div>
									</div>

									<div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
										{productReviews.feedbacks.map((review) => (
											<Card key={review.id} style={{ padding: 16 }}>
												<div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
													<div style={{ fontSize: '1.2em', color: '#fbbf24' }}>
														{'★'.repeat(review.rating)}{'☆'.repeat(5 - review.rating)}
													</div>
													<strong>{review.userName || 'Anonymous'}</strong>
													<span className="subtitle" style={{ fontSize: '0.85em' }}>
														{new Date(review.createdAt).toLocaleDateString()}
													</span>
												</div>
												{review.comment && (
													<p style={{ margin: 0, lineHeight: 1.6 }}>{review.comment}</p>
												)}
												{!review.comment && (
													<p className="subtitle" style={{ fontStyle: 'italic', margin: 0 }}>
														No comment provided
													</p>
												)}
											</Card>
										))}
									</div>
								</>
							) : (
								<p className="subtitle">No reviews yet. Be the first to review this product!</p>
							)}
						</div>
					</Card>
				</div>
			)}

			{/* Buy Now Modal */}
			{showBuyNowModal && buyNowProduct && (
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
				}} onClick={() => !processingPayment && setShowBuyNowModal(false)}>
					<Card style={{
						maxWidth: 600,
						width: '90%',
						maxHeight: '90vh',
						overflow: 'auto',
					}} onClick={(e) => e.stopPropagation()}>
						<h2 style={{ marginTop: 0 }}>Buy Now - {buyNowProduct.title}</h2>

						{/* Quantity Selection */}
						<div style={{ marginBottom: 20 }}>
							<strong style={{ display: 'block', marginBottom: 8 }}>Quantity:</strong>
							<div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
								<input
									type="text"
									value={buyNowQty || ''}
									onChange={(e) => {
										const inputValue = e.target.value;
										if (inputValue === '') {
											setBuyNowQty(0);
											return;
										}
										if (!/^\d+$/.test(inputValue)) {
											return;
										}
										const numValue = parseInt(inputValue);
										if (!isNaN(numValue)) {
											setBuyNowQty(numValue);
										}
									}}
									onBlur={(e) => {
										const numValue = parseInt(e.target.value) || 0;
										if (numValue > 0) {
											const val = Math.max(buyNowProduct.moq || 1, Math.min(buyNowProduct.stockQty, numValue));
											setBuyNowQty(val);
										}
									}}
									disabled={processingPayment}
									placeholder={`Min: ${buyNowProduct.moq || 1}`}
									style={{
										width: 100,
										padding: '8px',
										border: '1px solid var(--border)',
										borderRadius: '4px',
										fontFamily: 'inherit',
										fontSize: 'inherit'
									}}
								/>
								<span className="subtitle" style={{ fontSize: '0.9em' }}>
									Available: {buyNowProduct.stockQty} units
								</span>
							</div>
							{buyNowProduct.moq && buyNowProduct.moq > 1 && (
								<div style={{
									marginTop: 8,
									padding: 8,
									backgroundColor: buyNowQty < buyNowProduct.moq ? '#fef3c7' : '#d1fae5',
									borderRadius: 4,
									border: `1px solid ${buyNowQty < buyNowProduct.moq ? '#f59e0b' : '#10b981'}`
								}}>
									<strong style={{ color: buyNowQty < buyNowProduct.moq ? '#f59e0b' : '#10b981' }}>
										{buyNowQty < buyNowProduct.moq ? '⚠️' : '✓'} Minimum Order Quantity (MOQ): {buyNowProduct.moq} units
									</strong>
									{buyNowQty < buyNowProduct.moq && (
										<p style={{ margin: '4px 0 0 0', fontSize: '0.85em', color: '#92400e' }}>
											Please increase quantity to at least {buyNowProduct.moq} units to proceed.
										</p>
									)}
								</div>
							)}
							{buyNowQty >= (buyNowProduct.moq || 1) && (
								<div style={{ marginTop: 8, fontSize: '0.9em', color: '#666' }}>
									Price: ₹{((buyNowProduct.discountPrice ?? buyNowProduct.price ?? 0) * buyNowQty).toFixed(2)}
								</div>
							)}
						</div>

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
									Delivery Address <span style={{ color: 'red' }}>*</span> (Required):
								</strong>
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
										label="Street Address *"
										placeholder="Street Address"
										value={deliveryAddress.street}
										onChange={(e) => setDeliveryAddress({ ...deliveryAddress, street: e.target.value })}
										disabled={processingPayment}
										required
									/>
									<div style={{ display: 'flex', gap: 8 }}>
										<Input
											label="City *"
											placeholder="City"
											value={deliveryAddress.city}
											onChange={(e) => setDeliveryAddress({ ...deliveryAddress, city: e.target.value })}
											disabled={processingPayment}
											style={{ flex: 1 }}
											required
										/>
										<Input
											label="State *"
											placeholder="State"
											value={deliveryAddress.state}
											onChange={(e) => setDeliveryAddress({ ...deliveryAddress, state: e.target.value })}
											disabled={processingPayment}
											style={{ flex: 1 }}
											required
										/>
									</div>
									<div style={{ display: 'flex', gap: 8 }}>
										<Input
											label="ZIP Code *"
											placeholder="ZIP Code"
											value={deliveryAddress.zipCode}
											onChange={(e) => setDeliveryAddress({ ...deliveryAddress, zipCode: e.target.value })}
											disabled={processingPayment}
											style={{ flex: 1 }}
											required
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
								<strong>₹{((buyNowProduct.discountPrice ?? buyNowProduct.price ?? 0) * buyNowQty).toFixed(2)}</strong>
							</div>
							<div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4 }}>
								<span>Payment Method:</span>
								<strong>{paymentMethod === 'cod' ? 'Cash on Delivery' : 'Online Payment'}</strong>
							</div>
						</div>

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

						<div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
							<Button
								variant="secondary"
								onClick={() => setShowBuyNowModal(false)}
								disabled={processingPayment}
							>
								Cancel
							</Button>
							<Button
								className="button-primary"
								onClick={buyNowCheckout}
								disabled={
									processingPayment ||
									buyNowQty < (buyNowProduct.moq || 1) ||
									buyNowQty > buyNowProduct.stockQty ||
									(deliveryType === 'home' && (!deliveryAddress.street || !deliveryAddress.city || !deliveryAddress.state || !deliveryAddress.zipCode)) ||
									(deliveryType === 'pickup' && !pickupDate)
								}
							>
								{processingPayment ? 'Processing...' : paymentMethod === 'online' ? 'Pay Now' : 'Place Order'}
							</Button>
						</div>
					</Card>
				</div>
			)}
		</div>
	);
}
