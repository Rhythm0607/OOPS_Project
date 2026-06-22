import { useState, useEffect, useMemo } from 'react';
import { api, resolveAssetUrl } from '../shared/api';
import { Input } from '../components/Input';
import { Button } from '../components/Button';
import { Card } from '../components/Card';

interface Item {
	id: string;
	ownerId: string;
	title: string;
	category: string;
	price: number | null; // Can be null if price visibility restricted
	discountPrice?: number | null;
	moq: number;
	bulkDiscounts?: Array<{ minQty: number; pricePerUnit: number }>;
	stockQty: number;
	isWholesale: boolean;
	images?: string[];
	description?: string;
}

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

export function RetailerDashboard() {
	const [items, setItems] = useState<Item[]>([]); // Wholesale items to buy
	const [myProducts, setMyProducts] = useState<Item[]>([]); // Products I'm selling
	const [allItems, setAllItems] = useState<Item[]>([]); // All items for order lookup
	const [loading, setLoading] = useState(false);
	const [message, setMessage] = useState<string | undefined>();
	const [selectedItem, setSelectedItem] = useState<Item | null>(null);
	const [orderQty, setOrderQty] = useState(0);
	const [currentUserId, setCurrentUserId] = useState<string | null>(null);

	// Add Item form (for retailer to sell)
	const [newTitle, setNewTitle] = useState('');
	const [newCategory, setNewCategory] = useState('');
	const [newPrice, setNewPrice] = useState<number | ''>('');
	const [newStock, setNewStock] = useState<number | ''>('');
	const [newMoq, setNewMoq] = useState<number | ''>('');
	const [newImageUrl, setNewImageUrl] = useState('');
	const [newImages, setNewImages] = useState<string[]>([]);
	const [uploadingImages, setUploadingImages] = useState(false);
	const [showUrlInput, setShowUrlInput] = useState(false);
	const [newDiscountPrice, setNewDiscountPrice] = useState<number | ''>('');
	const [newDescription, setNewDescription] = useState('');
	const [editingProduct, setEditingProduct] = useState<Item | null>(null);
	const [editTitle, setEditTitle] = useState('');
	const [editCategory, setEditCategory] = useState('');
	const [editPrice, setEditPrice] = useState<number | ''>('');
	const [editStock, setEditStock] = useState<number | ''>('');
	const [editMoq, setEditMoq] = useState<number | ''>('');
	const [editDiscountPrice, setEditDiscountPrice] = useState<number | ''>('');
	const [editDescription, setEditDescription] = useState('');
	const [updatingProduct, setUpdatingProduct] = useState(false);
	
	// Restock modal
	const [restockItemId, setRestockItemId] = useState<string | null>(null);
	const [restockQuantity, setRestockQuantity] = useState<number | ''>('');
	const [restocking, setRestocking] = useState(false);
	
	// Product details dialog
	const [selectedProduct, setSelectedProduct] = useState<Item | null>(null);
	const [productReviews, setProductReviews] = useState<ReviewData | null>(null);
	const [loadingReviews, setLoadingReviews] = useState(false);
	const [currentImageIndex, setCurrentImageIndex] = useState(0);
	const [touchStart, setTouchStart] = useState<number | null>(null);
	const [touchEnd, setTouchEnd] = useState<number | null>(null);
	
	// Quote request modal
	const [showQuoteModal, setShowQuoteModal] = useState(false);
	const [quoteQty, setQuoteQty] = useState(0);
	const [quotePrice, setQuotePrice] = useState(0);
	const [quoteMessage, setQuoteMessage] = useState('');
	
	// Contact modal
	const [showContactModal, setShowContactModal] = useState(false);
	const [contactSubject, setContactSubject] = useState('');
	const [contactMessage, setContactMessage] = useState('');
	
	// Buy now modal
	const [showBuyNowModal, setShowBuyNowModal] = useState(false);
	const [buyNowQty, setBuyNowQty] = useState(0);
	const [paymentMethod, setPaymentMethod] = useState<'cod' | 'online'>('cod');
	const [processingPayment, setProcessingPayment] = useState(false);
	const [savedAddresses, setSavedAddresses] = useState<Array<{ id: string; street: string; city: string; state: string; zipCode: string; country?: string; label?: string }>>([]);
	const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null);
	const [useNewAddress, setUseNewAddress] = useState(false);
	const [deliveryAddress, setDeliveryAddress] = useState<{ street: string; city: string; state: string; zipCode: string; country?: string; label?: string }>({
		street: '',
		city: '',
		state: '',
		zipCode: '',
		country: 'India',
	});
	
	// Filter states
	const [minPrice, setMinPrice] = useState<number | ''>('');
	const [maxPrice, setMaxPrice] = useState<number | ''>('');
	const [minStock, setMinStock] = useState<number | ''>('');
	const [includeOutOfStock, setIncludeOutOfStock] = useState(true);
	const [showFilters, setShowFilters] = useState(false);
	
	// Image carousel state for product listings
	const [productImageIndices, setProductImageIndices] = useState<Map<string, number>>(new Map());

	useEffect(() => {
		loadUserInfo().then(() => {
			loadItems();
		});
	}, []);

	useEffect(() => {
		if (currentUserId && allItems.length > 0) {
			loadMyProducts();
		}
	}, [currentUserId, allItems]);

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

	const loadUserInfo = async () => {
		try {
			const userRes = await api.get('/users/me');
			setCurrentUserId(userRes.data.id);
		} catch (e: any) {
			console.error('Failed to load user info:', e);
		}
	};
	
	// Filter items based on criteria
	const filteredItems = useMemo(() => {
		return items.filter((item) => {
			// Price filter
			const price = item.price;
			if (price !== null && price !== undefined) {
				if (minPrice !== '' && price < Number(minPrice)) return false;
				if (maxPrice !== '' && price > Number(maxPrice)) return false;
			}
			
			// Stock quantity filter
			if (minStock !== '' && item.stockQty < Number(minStock)) return false;
			
			// Out of stock filter
			if (!includeOutOfStock && item.stockQty === 0) return false;
			
			return true;
		});
	}, [items, minPrice, maxPrice, minStock, includeOutOfStock]);

	const loadItems = async () => {
		setLoading(true);
		try {
			const res = await api.get('/items');
			// Only show wholesale products that have prices (visible to retailers)
			const itemsData = res.data.items || [];
			setAllItems(itemsData);
			// Filter for wholesale items that have price visible (not null)
			// The API should return price for retailers, or priceVisibility might be set
			const filtered = itemsData.filter((i: Item) => {
				return i.isWholesale && i.price !== null && i.price !== undefined;
			});
			setItems(filtered);
			
			// Also load my products if we have user ID
			if (currentUserId) {
				const myItems = itemsData.filter((i: Item) => i.ownerId === currentUserId && !i.isWholesale);
				setMyProducts(myItems);
			}
			
			// Debug logging
			console.log('Retailer - Loaded items:', {
				total: itemsData.length,
				wholesale: itemsData.filter((i: Item) => i.isWholesale).length,
				visible: filtered.length
			});
		} catch (e: any) {
			setMessage(e?.response?.data?.error || e?.message || 'Failed to load items');
		} finally {
			setLoading(false);
		}
	};

	const loadMyProducts = async () => {
		try {
			let userId = currentUserId;
			if (!userId) {
				const userRes = await api.get('/users/me');
				userId = userRes.data.id;
				setCurrentUserId(userId);
			}
			// Filter items owned by this retailer
			const myItems = allItems.filter((i: Item) => i.ownerId === userId && !i.isWholesale);
			setMyProducts(myItems);
		} catch (e: any) {
			console.error('Failed to load my products:', e);
			// Don't throw - just log the error to prevent white screen
		}
	};

	const openEditProduct = (item: Item) => {
		setEditingProduct(item);
		setEditTitle(item.title);
		setEditCategory(item.category);
		setEditPrice(item.price ?? '');
		setEditStock(item.stockQty);
		setEditMoq(item.moq);
		setEditDiscountPrice(item.discountPrice ?? '');
		setEditDescription(item.description ?? '');
	};

	const closeEditProduct = () => {
		setEditingProduct(null);
		setEditTitle('');
		setEditCategory('');
		setEditPrice('');
		setEditStock('');
		setEditMoq('');
		setEditDiscountPrice('');
		setEditDescription('');
	};

	const handleUpdateProduct = async () => {
		if (!editingProduct) return;
		try {
			setMessage(undefined);
			if (!editTitle.trim() || !editCategory.trim()) {
				setMessage('Please fill in title and category');
				return;
			}
			const priceNum = editPrice === '' ? 0 : Number(editPrice);
			const stockNum = editStock === '' ? 0 : Number(editStock);
			const moqNum = editMoq === '' ? 1 : Number(editMoq);

			if (priceNum <= 0) {
				setMessage('Price must be greater than 0');
				return;
			}
			if (moqNum <= 0) {
				setMessage('MOQ must be greater than 0');
				return;
			}
			if (stockNum < 0) {
				setMessage('Stock quantity cannot be negative');
				return;
			}

			setUpdatingProduct(true);

			const updateData: any = {
				title: editTitle.trim(),
				category: editCategory.trim(),
				price: priceNum,
				stockQty: stockNum,
				moq: moqNum,
			};

			// Only include description if it's not empty
			if (editDescription && editDescription.trim()) {
				updateData.description = editDescription.trim();
			}

			// Handle discount price - backend expects null to remove, or a number
			if (editDiscountPrice === '' || editDiscountPrice === null || editDiscountPrice === undefined) {
				updateData.discountPrice = null; // Explicitly set to null to remove discount
			} else {
				const discountNum = Number(editDiscountPrice);
				if (discountNum <= 0) {
					setMessage('Discounted price must be greater than 0');
					setUpdatingProduct(false);
					return;
				}
				updateData.discountPrice = discountNum;
			}

			console.log('Updating product with data:', updateData);
			await api.patch(`/items/${editingProduct.id}`, updateData);
			setMessage('Product updated successfully');
			closeEditProduct();
			// Load items first, then load my products (which depends on allItems)
			await loadItems();
			await loadMyProducts();
		} catch (e: any) {
			console.error('Failed to update product', e);
			// Handle error response - could be string or object
			let errorMsg = 'Failed to update product';
			if (e?.response?.data?.error) {
				if (typeof e.response.data.error === 'string') {
					errorMsg = e.response.data.error;
				} else if (typeof e.response.data.error === 'object') {
					// Handle zod validation errors
					const errorObj = e.response.data.error;
					if (errorObj.fieldErrors) {
						errorMsg = Object.entries(errorObj.fieldErrors)
							.map(([field, errors]) => `${field}: ${Array.isArray(errors) ? errors.join(', ') : errors}`)
							.join('; ');
					} else {
						errorMsg = JSON.stringify(errorObj);
					}
				}
			} else if (e?.message) {
				errorMsg = e.message;
			}
			setMessage(errorMsg);
		} finally {
			setUpdatingProduct(false);
		}
	};

	const deleteItem = async (id: string) => {
		if (!confirm('Are you sure you want to delete this item?')) return;
		try {
			await api.delete(`/items/${id}`);
			setMessage('Item deleted');
			await Promise.all([loadItems(), loadMyProducts()]);
			if (selectedProduct?.id === id) {
				setSelectedProduct(null);
			}
			if (editingProduct?.id === id) {
				closeEditProduct();
			}
		} catch (e: any) {
			setMessage(e?.response?.data?.error || e?.message || 'Failed to delete');
		}
	};

	const calculatePrice = (item: Item, qty: number): number => {
		if (!item.price) return 0; // Safety check
		if (!item.bulkDiscounts || item.bulkDiscounts.length === 0) {
			return item.price;
		}
		const sortedTiers = [...item.bulkDiscounts].sort((a, b) => b.minQty - a.minQty);
		for (const tier of sortedTiers) {
			if (qty >= tier.minQty) {
				return tier.pricePerUnit;
			}
		}
		return item.price;
	};

	const addToCart = async (item: Item, qty: number) => {
		try {
			if (qty < item.moq) {
				setMessage(`Minimum order quantity (MOQ) is ${item.moq} units`);
				return;
			}
			
			// Show confirmation popup for wholesale products
			if (item.isWholesale) {
				const unitPrice = calculatePrice(item, qty);
				const totalPrice = unitPrice * qty;
				const confirmMessage = `Add to Cart?\n\nProduct: ${item.title}\nQuantity: ${qty} units\nPrice per unit: ₹${unitPrice.toFixed(2)}\nTotal: ₹${totalPrice.toFixed(2)}\n\nDo you want to add this item to your cart?`;
				
				if (!confirm(confirmMessage)) {
					return;
				}
			}
			
			await api.post('/cart/lines', { itemId: item.id, qty });
			setMessage(`${item.title} added to cart (${qty} units)`);
			setOrderQty(0);
			setSelectedItem(null);
		} catch (e: any) {
			setMessage(e?.response?.data?.error || e?.message || 'Failed to add to cart');
		}
	};

	const requestQuote = async () => {
		if (!selectedItem) return;
		try {
			if (quoteQty <= 0) {
				setMessage('Please enter a valid quantity');
				return;
			}
			await api.post('/quotes', {
				wholesalerId: selectedItem.ownerId,
				itemId: selectedItem.id,
				requestedQty: quoteQty,
				requestedPrice: quotePrice > 0 ? quotePrice : undefined,
				message: quoteMessage || undefined,
			});
			setMessage('Quote request sent successfully');
			setShowQuoteModal(false);
			setQuoteQty(0);
			setQuotePrice(0);
			setQuoteMessage('');
			setSelectedItem(null);
		} catch (e: any) {
			setMessage(e?.response?.data?.error || e?.message || 'Failed to request quote');
		}
	};

	const contactWholesaler = async () => {
		if (!selectedItem) return;
		try {
			if (!contactSubject || !contactMessage) {
				setMessage('Please fill all fields');
				return;
			}
			await api.post('/contacts', {
				toUserId: selectedItem.ownerId,
				subject: contactSubject,
				message: contactMessage,
			});
			setMessage('Message sent successfully');
			setShowContactModal(false);
			setContactSubject('');
			setContactMessage('');
			setSelectedItem(null);
		} catch (e: any) {
			setMessage(e?.response?.data?.error || e?.message || 'Failed to send message');
		}
	};

	const openBuyNow = async (item: Item) => {
		setSelectedItem(item);
		setBuyNowQty(item.moq || 1);
		setPaymentMethod('cod');
		
		// Load saved addresses from user profile
		try {
			const userRes = await api.get('/users/me');
			setSavedAddresses(userRes.data.savedAddresses || []);
			
			// Pre-fill with first saved address if available, otherwise use current address or new
			if (userRes.data.savedAddresses && userRes.data.savedAddresses.length > 0) {
				const firstAddress = userRes.data.savedAddresses[0];
				setSelectedAddressId(firstAddress.id);
				setUseNewAddress(false);
				setDeliveryAddress({
					street: firstAddress.street,
					city: firstAddress.city,
					state: firstAddress.state,
					zipCode: firstAddress.zipCode,
					country: firstAddress.country || 'India',
					label: firstAddress.label,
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
		} catch (e) {
			console.error('Failed to load user info', e);
			setSelectedAddressId(null);
			setUseNewAddress(true);
			setDeliveryAddress({ street: '', city: '', state: '', zipCode: '', country: 'India' });
		}
		
		setShowBuyNowModal(true);
	};

	const handleRestock = async () => {
		if (!restockItemId || restockQuantity === '' || Number(restockQuantity) <= 0) {
			setMessage('Please enter a valid quantity to add');
			return;
		}
		
		setRestocking(true);
		setMessage(undefined);
		
		try {
			await api.post(`/items/${restockItemId}/restock`, {
				quantity: Number(restockQuantity)
			});
			
			setMessage(`Successfully added ${restockQuantity} units to stock`);
			setRestockItemId(null);
			setRestockQuantity('');
			await Promise.all([loadItems(), loadMyProducts()]);
		} catch (e: any) {
			setMessage(e?.response?.data?.error || e?.message || 'Failed to restock item');
		} finally {
			setRestocking(false);
		}
	};

	const buyNowCheckout = async () => {
		if (!selectedItem) return;
		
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
			if (selectedItem.moq && buyNowQty < selectedItem.moq) {
				setMessage(`Minimum Order Quantity (MOQ) is ${selectedItem.moq} units. Please order at least ${selectedItem.moq} units.`);
				setProcessingPayment(false);
				return;
			}

			// Check stock
			if (buyNowQty > selectedItem.stockQty) {
				setMessage(`Insufficient stock. Available: ${selectedItem.stockQty}, Requested: ${buyNowQty}`);
				setProcessingPayment(false);
				return;
			}

			const unitPrice = calculatePrice(selectedItem, buyNowQty);
			if (unitPrice === null || unitPrice === undefined || unitPrice === 0) {
				setMessage('Price not available for this product. Please contact the seller.');
				setProcessingPayment(false);
				return;
			}

			// Validate delivery address
			if (!deliveryAddress.street || !deliveryAddress.city || !deliveryAddress.state || !deliveryAddress.zipCode) {
				setMessage('Please provide a complete delivery address (street, city, state, and zip code are required).');
				setProcessingPayment(false);
				return;
			}

			const orderData: any = {
				lines: [{ itemId: selectedItem.id, qty: buyNowQty, unitPrice }],
				payment: { 
					method: paymentMethod, 
					status: paymentMethod === 'online' ? 'pending' : 'pending' 
				},
				delivery: {
					address: deliveryAddress,
				},
			};

			const res = await api.post('/orders', orderData);
			
			// Handle online payment - redirect to payment page
			if (paymentMethod === 'online' && res.data.payment?.transactionId) {
				setShowBuyNowModal(false);
				// Redirect to payment page
				window.location.href = `/payment/${res.data.payment.transactionId}`;
				return;
			} else {
				setMessage(`Order #${res.data.id} placed successfully!`);
				setShowBuyNowModal(false);
				setBuyNowQty(0);
				setSelectedItem(null);
			}
		} catch (e: any) {
			setMessage(e?.response?.data?.error || e?.message || 'Failed to place order');
		} finally {
			setProcessingPayment(false);
		}
	};

	const openProductDetails = async (item: Item) => {
		setSelectedProduct(item);
		setSelectedItem(item);
		setOrderQty(item.moq || 1);
		setCurrentImageIndex(0); // Reset to first image
		setLoadingReviews(true);
		setProductReviews(null);
		
		try {
			// Fetch full product details including description
			const itemRes = await api.get(`/items/${item.id}`);
			const fullItem = itemRes.data;
			setSelectedProduct({ ...item, ...fullItem });
			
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
		setOrderQty(0);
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
			<h1 style={{ margin: 0 }}>Retailer Dashboard</h1>
			<p className="subtitle">Browse and purchase from wholesalers, and add your own products</p>

			{/* Add Item (Retailer Selling) */}
			<Card>
				<h2 style={{ marginTop: 0 }}>Add Your Product</h2>
				<div className="grid" style={{ gap: 12 }}>
					<div className="row">
						<Input label="Title" placeholder="Product title" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} />
						<Input label="Category" placeholder="Category" value={newCategory} onChange={(e) => setNewCategory(e.target.value)} />
					</div>
					<div className="row">
						<label className="field">
							<span className="label">Price</span>
							<input
								type="text"
								placeholder="0"
								value={newPrice || ''}
								onChange={(e) => {
									const inputValue = e.target.value;
									if (inputValue === '') {
										setNewPrice('');
										return;
									}
									if (!/^\d*\.?\d*$/.test(inputValue)) {
										return;
									}
									const numValue = parseFloat(inputValue);
									if (!isNaN(numValue)) {
										setNewPrice(numValue);
									} else {
										setNewPrice('');
									}
								}}
								onBlur={(e) => {
									const numValue = parseFloat(e.target.value);
									if (!isNaN(numValue) && numValue > 0) {
										setNewPrice(numValue);
									} else {
										setNewPrice('');
									}
								}}
								className="input"
							/>
						</label>
						<label className="field">
							<span className="label">Stock Qty</span>
							<input
								type="text"
								placeholder="0"
								value={newStock || ''}
								onChange={(e) => {
									const inputValue = e.target.value;
									if (inputValue === '') {
										setNewStock('');
										return;
									}
									if (!/^\d+$/.test(inputValue)) {
										return;
									}
									const numValue = parseInt(inputValue);
									if (!isNaN(numValue)) {
										setNewStock(numValue);
									}
								}}
								onBlur={(e) => {
									const numValue = parseInt(e.target.value);
									if (!isNaN(numValue) && numValue >= 0) {
										setNewStock(numValue);
									} else if (e.target.value === '') {
										setNewStock('');
									}
								}}
								className="input"
							/>
						</label>
						<label className="field">
							<span className="label">MOQ</span>
							<input
								type="text"
								placeholder="1"
								value={newMoq || ''}
								onChange={(e) => {
									const inputValue = e.target.value;
									if (inputValue === '') {
										setNewMoq('');
										return;
									}
									if (!/^\d+$/.test(inputValue)) {
										return;
									}
									const numValue = parseInt(inputValue);
									if (!isNaN(numValue)) {
										setNewMoq(numValue);
									}
								}}
								onBlur={(e) => {
									const numValue = parseInt(e.target.value);
									if (!isNaN(numValue) && numValue > 0) {
										setNewMoq(numValue);
									} else if (e.target.value === '') {
										setNewMoq('');
									}
								}}
								className="input"
							/>
						</label>
					</div>
					<div className="row">
						<label className="field">
							<span className="label">Discounted Price (optional)</span>
							<input
								type="text"
								placeholder="Leave empty for none"
								value={newDiscountPrice || ''}
								onChange={(e) => {
									const inputValue = e.target.value;
									if (inputValue === '') {
										setNewDiscountPrice('');
										return;
									}
									if (!/^\d*\.?\d*$/.test(inputValue)) {
										return;
									}
									const numValue = parseFloat(inputValue);
									if (!isNaN(numValue)) {
										setNewDiscountPrice(numValue);
									} else {
										setNewDiscountPrice('');
									}
								}}
								onBlur={(e) => {
									const numValue = parseFloat(e.target.value);
									if (!isNaN(numValue) && numValue > 0) {
										setNewDiscountPrice(numValue);
									} else {
										setNewDiscountPrice('');
									}
								}}
								className="input"
							/>
						</label>
					</div>
					<div>
						<label className="label" style={{ display: 'block', marginBottom: 8 }}>Description (optional)</label>
						<textarea
							placeholder="Describe your product, specifications, or offer details"
							value={newDescription}
							onChange={(e) => setNewDescription(e.target.value)}
							className="input"
							style={{ minHeight: 100, resize: 'vertical' }}
						/>
					</div>
					<div className="row">
						<div style={{ flex: 1 }}>
							<label className="label" style={{ display: 'block', marginBottom: 8 }}>Product Images</label>
							<input
								type="file"
								accept="image/*"
								multiple
								onChange={async (e) => {
									const files = e.target.files;
									if (!files || files.length === 0) return;
									
									setUploadingImages(true);
									setMessage(undefined);
									try {
										const formData = new FormData();
										Array.from(files).forEach(file => {
											formData.append('images', file);
										});
										
										const response = await api.post('/upload/images', formData, {
											headers: {
												'Content-Type': 'multipart/form-data',
											},
										});
										
										if (response.data.urls && Array.isArray(response.data.urls)) {
											console.log('Uploaded image URLs:', response.data.urls);
											setNewImages([...newImages, ...response.data.urls]);
											setMessage(`Successfully uploaded ${response.data.urls.length} image(s)`);
										} else {
											console.error('Unexpected response format:', response.data);
											setMessage('Upload succeeded but no URLs returned');
										}
										e.target.value = ''; // Reset input
									} catch (error: any) {
										setMessage(error?.response?.data?.error || 'Failed to upload images');
									} finally {
										setUploadingImages(false);
									}
								}}
								disabled={uploadingImages}
								style={{ width: '100%', padding: 8, border: '1px solid var(--border)', borderRadius: 4 }}
							/>
							<p style={{ fontSize: '0.85em', color: 'var(--muted)', marginTop: 4, marginBottom: 0 }}>
								{uploadingImages ? 'Uploading...' : 'You can select multiple images at once (max 5MB per image)'}
							</p>
						</div>
						{showUrlInput && (
							<div style={{ flex: 1 }}>
								<Input label="Or Image URL" type="url" placeholder="https://example.com/image.jpg" value={newImageUrl} onChange={(e) => setNewImageUrl(e.target.value)} />
								<div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
									<Button variant="secondary" onClick={() => {
										if (newImageUrl.trim()) {
											setNewImages([...newImages, newImageUrl.trim()]);
											setNewImageUrl('');
										}
									}}>Add URL</Button>
									<Button variant="secondary" onClick={() => {
										setShowUrlInput(false);
										setNewImageUrl('');
									}} style={{ background: 'transparent', color: 'var(--text)', border: '1px solid var(--border)' }}>Cancel</Button>
								</div>
							</div>
						)}
						{!showUrlInput && (
							<Button variant="secondary" onClick={() => setShowUrlInput(true)} style={{ alignSelf: 'flex-end' }}>
								Or Use URL
							</Button>
						)}
					</div>
					{newImages.length > 0 && (
						<div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
							{newImages.map((url, idx) => (
								<div key={idx} style={{ position: 'relative', display: 'inline-block' }}>
									<img 
										src={resolveAssetUrl(url)} 
										alt={`Preview ${idx + 1}`} 
										style={{ width: 80, height: 80, objectFit: 'cover', borderRadius: 4, border: '1px solid #ddd' }} 
										onError={(e) => { 
											console.error('Image failed to load:', url);
											(e.target as HTMLImageElement).style.display = 'none'; 
										}} 
										onLoad={() => console.log('Image loaded successfully:', url)}
									/>
									<button 
										onClick={() => setNewImages(newImages.filter((_, i) => i !== idx))} 
										style={{ position: 'absolute', top: -8, right: -8, background: '#f00', color: '#fff', border: 'none', borderRadius: '50%', width: 20, height: 20, cursor: 'pointer', fontSize: 14, lineHeight: '20px' }}
									>×</button>
								</div>
							))}
						</div>
					)}
					<div className="row">
						<Button 
							onClick={async () => {
								try {
									setMessage(undefined);
									
									// Validate required fields
									if (!newTitle || !newCategory) {
										setMessage('Please fill in title and category');
										return;
									}
									
									const priceNum = newPrice === '' ? 0 : Number(newPrice);
									const stockNum = newStock === '' ? 0 : Number(newStock);
									const moqNum = newMoq === '' ? 1 : Number(newMoq);
									
									if (priceNum <= 0) {
										setMessage('Price must be greater than 0');
										return;
									}
									if (moqNum <= 0) {
										setMessage('MOQ must be greater than 0');
										return;
									}
									if (stockNum < 0) {
										setMessage('Stock quantity cannot be negative');
										return;
									}
									
									const itemData: any = {
										title: newTitle.trim(),
										category: newCategory.trim(),
										price: priceNum,
										stockQty: stockNum,
										moq: moqNum,
										isWholesale: false,
									};
									
									if (newDescription.trim()) {
										itemData.description = newDescription.trim();
									}
									
									if (newDiscountPrice !== '' && Number(newDiscountPrice) > 0) {
										itemData.discountPrice = Number(newDiscountPrice);
									}
									
									if (newImages.length > 0) {
										itemData.images = newImages;
									}
									
									console.log('Creating item with data:', itemData);
									setLoading(true);
									
									const response = await api.post('/items', itemData);
									console.log('Item created successfully:', response.data);
									
									setMessage('Item created successfully!');
									setNewTitle('');
									setNewCategory('');
									setNewPrice('');
									setNewStock('');
									setNewMoq('');
									setNewImageUrl('');
									setNewImages([]);
									setNewDiscountPrice('');
									setNewDescription('');
									setShowUrlInput(false);
									
									await Promise.all([loadItems(), loadMyProducts()]);
								} catch (e: any) {
									console.error('Error creating item:', e);
									const errorMsg = e?.response?.data?.error || e?.response?.data?.message || e?.message || 'Failed to create item';
									
									// Handle validation errors
									if (e?.response?.data?.error && typeof e.response.data.error === 'object') {
										const validationErrors = Object.values(e.response.data.error).flat().join(', ');
										setMessage(`Validation error: ${validationErrors}`);
									} else {
										setMessage(`Error: ${errorMsg}`);
									}
								} finally {
									setLoading(false);
								}
							}}
							disabled={loading || uploadingImages}
						>
							{loading ? 'Creating...' : 'Add Item'}
						</Button>
					</div>
				</div>
			</Card>

			{/* My Products Section */}
			<Card>
				<h2 style={{ marginTop: 0 }}>My Products</h2>
				{myProducts.length === 0 ? (
					<p className="subtitle">You haven't added any products yet. Add products above to start selling.</p>
				) : (
					<div className="grid grid-3" style={{ gap: 16, marginTop: 16 }}>
						{myProducts.map((item) => (
							<Card 
								key={item.id}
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
									onClick={() => openProductDetails(item)}
									style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 10, pointerEvents: 'auto', cursor: 'pointer' }}
								/>
								<div style={{ position: 'relative', zIndex: 11, pointerEvents: 'none' }}>
									{item.images && item.images.length > 0 && (
										<div style={{ marginBottom: 12, position: 'relative' }}>
											{/* Image Carousel */}
											<div style={{ position: 'relative', width: '100%', height: 200, overflow: 'hidden', borderRadius: 8, backgroundColor: '#f5f5f5' }}>
												<img 
													src={resolveAssetUrl(item.images[productImageIndices.get(item.id) || 0])} 
													alt={item.title} 
													style={{ width: '100%', height: 200, objectFit: 'cover', display: 'block' }} 
													onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} 
												/>
												
												{/* Image Indicators - only show if multiple images */}
												{item.images.length > 1 && (
													<div style={{
														position: 'absolute',
														bottom: 8,
														left: '50%',
														transform: 'translateX(-50%)',
														display: 'flex',
														gap: 6,
														zIndex: 12,
													}}>
														{item.images.map((_, index) => (
															<button
																key={index}
																onClick={(e) => {
																	e.stopPropagation();
																	const newIndices = new Map(productImageIndices);
																	newIndices.set(item.id, index);
																	setProductImageIndices(newIndices);
																}}
																style={{
																	width: (productImageIndices.get(item.id) || 0) === index ? 20 : 8,
																	height: 8,
																	borderRadius: 4,
																	border: 'none',
																	background: (productImageIndices.get(item.id) || 0) === index ? 'white' : 'rgba(255, 255, 255, 0.5)',
																	cursor: 'pointer',
																	transition: 'all 0.2s',
																	padding: 0,
																	pointerEvents: 'auto',
																}}
															/>
														))}
													</div>
												)}
												
												{/* Image Counter */}
												{item.images.length > 1 && (
													<div style={{
														position: 'absolute',
														top: 8,
														right: 8,
														background: 'rgba(0, 0, 0, 0.5)',
														color: 'white',
														padding: '2px 8px',
														borderRadius: 10,
														fontSize: '0.75em',
														zIndex: 12,
														pointerEvents: 'none',
													}}>
														{(productImageIndices.get(item.id) || 0) + 1} / {item.images.length}
													</div>
												)}
												
												{/* Navigation Arrows */}
												{item.images.length > 1 && (
													<>
														{(productImageIndices.get(item.id) || 0) > 0 && (
															<button
																onClick={(e) => {
																	e.stopPropagation();
																	const currentIndex = productImageIndices.get(item.id) || 0;
																	const newIndices = new Map(productImageIndices);
																	newIndices.set(item.id, currentIndex - 1);
																	setProductImageIndices(newIndices);
																}}
																style={{
																	position: 'absolute',
																	left: 8,
																	top: '50%',
																	transform: 'translateY(-50%)',
																	background: 'rgba(0, 0, 0, 0.5)',
																	color: 'white',
																	border: 'none',
																	borderRadius: '50%',
																	width: 32,
																	height: 32,
																	cursor: 'pointer',
																	display: 'flex',
																	alignItems: 'center',
																	justifyContent: 'center',
																	fontSize: '18px',
																	zIndex: 12,
																	pointerEvents: 'auto',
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
														{(productImageIndices.get(item.id) || 0) < item.images.length - 1 && (
															<button
																onClick={(e) => {
																	e.stopPropagation();
																	const currentIndex = productImageIndices.get(item.id) || 0;
																	const newIndices = new Map(productImageIndices);
																	newIndices.set(item.id, currentIndex + 1);
																	setProductImageIndices(newIndices);
																}}
																style={{
																	position: 'absolute',
																	right: 8,
																	top: '50%',
																	transform: 'translateY(-50%)',
																	background: 'rgba(0, 0, 0, 0.5)',
																	color: 'white',
																	border: 'none',
																	borderRadius: '50%',
																	width: 32,
																	height: 32,
																	cursor: 'pointer',
																	display: 'flex',
																	alignItems: 'center',
																	justifyContent: 'center',
																	fontSize: '18px',
																	zIndex: 12,
																	pointerEvents: 'auto',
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
													</>
												)}
											</div>
										</div>
									)}
									<h3>{item.title}</h3>
									<p className="subtitle">{item.category}</p>
									{item.price !== null && item.price !== undefined && (
										<p style={{ marginTop: 8, fontSize: '1.1em', fontWeight: 'bold' }}>
											{(() => {
												// Show discount price as main if available, otherwise show regular price
												// discountPrice is the discounted/sale price (should be lower than price)
												const hasDiscount = item.discountPrice != null && item.discountPrice !== undefined && item.discountPrice > 0;
												const displayPrice = hasDiscount ? item.discountPrice : item.price;
												const originalPrice = hasDiscount ? item.price : null;
												
												return (
													<>
														₹{displayPrice}
														{originalPrice && (
															<span style={{ textDecoration: 'line-through', color: 'var(--muted)', marginLeft: 8, fontSize: '0.9em', fontWeight: 'normal' }}>
																₹{originalPrice}
															</span>
														)}
													</>
												);
											})()}
										</p>
									)}
								</div>
								<div style={{ marginTop: 12, display: 'flex', gap: 8, flexWrap: 'wrap', position: 'relative', zIndex: 12, pointerEvents: 'auto' }}>
									<Button 
										variant="secondary"
										onClick={(e) => {
											e.stopPropagation();
											openEditProduct(item);
										}}
										style={{ padding: '6px 12px', fontSize: '0.9em' }}
									>
										Edit Details
									</Button>
									<Button 
										variant="secondary" 
										onClick={(e) => {
											e.stopPropagation();
											setRestockItemId(item.id);
											setRestockQuantity('');
										}}
										style={{ padding: '6px 12px', fontSize: '0.9em' }}
									>
										Restock
									</Button>
									<Button 
										variant="secondary" 
										onClick={(e) => {
											e.stopPropagation();
											deleteItem(item.id);
										}}
										style={{ padding: '6px 12px', fontSize: '0.9em', background: '#fee', color: '#c00', border: '1px solid #fcc' }}
									>
										Delete
									</Button>
								</div>
							</Card>
						))}
					</div>
				)}
			</Card>

			{message && (
				<div style={{ padding: 12, background: (typeof message === 'string' && message.includes('Failed')) ? '#fee' : '#efe', borderRadius: 4 }}>
					{typeof message === 'string' ? message : JSON.stringify(message)}
				</div>
			)}
			
			<div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', marginTop: 16 }}>
				<h2 style={{ margin: 0 }}>Wholesale Products</h2>
				<Button variant="secondary" onClick={() => setShowFilters(!showFilters)}>
					{showFilters ? 'Hide Filters' : 'Show Filters'}
				</Button>
			</div>
			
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
						<div className="row" style={{ alignItems: 'center' }}>
							<label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
								<input
									type="checkbox"
									checked={includeOutOfStock}
									onChange={(e) => setIncludeOutOfStock(e.target.checked)}
								/>
								<span>Include out of stock items</span>
							</label>
							<Button variant="secondary" onClick={() => {
								setMinPrice('');
								setMaxPrice('');
								setMinStock('');
								setIncludeOutOfStock(true);
							}}>Clear Filters</Button>
						</div>
						<p className="subtitle" style={{ margin: 0 }}>
							Showing {filteredItems.length} of {items.length} products
						</p>
					</div>
				</Card>
			)}
			
			{loading && <p>Loading...</p>}
			{filteredItems.length === 0 && !loading && (
				<p className="subtitle">
					{items.length === 0 
						? 'No wholesale products available at the moment.' 
						: 'No products match your filters. Try adjusting your criteria.'}
				</p>
			)}
			
			<div className="grid grid-3" style={{ gap: 16 }}>
				{filteredItems.map((item) => {
					const bulkTiers = item.bulkDiscounts?.sort((a, b) => a.minQty - b.minQty) || [];
					// Show discount price as main price if available, otherwise show regular price
					// discountPrice is the discounted/sale price (should be lower than price)
					const hasDiscount = item.discountPrice != null && item.discountPrice !== undefined && item.discountPrice > 0;
					const displayPrice = hasDiscount ? item.discountPrice : item.price;
					const originalPrice = hasDiscount ? item.price : null;
					
					return (
						<Card 
							key={item.id}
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
								onClick={() => openProductDetails(item)}
								style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 10, pointerEvents: 'auto', cursor: 'pointer' }}
							/>
							<div style={{ position: 'relative', zIndex: 11, pointerEvents: 'none' }}>
								{item.images && item.images.length > 0 && (
									<div style={{ marginBottom: 12 }}>
										<img src={resolveAssetUrl(item.images[0])} alt={item.title} style={{ width: '100%', height: 200, objectFit: 'cover', borderRadius: 8 }} onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
									</div>
								)}
								<h3>{item.title}</h3>
								<p className="subtitle">{item.category}</p>
								{item.price !== null && item.price !== undefined && (
									<p style={{ marginTop: 8, fontSize: '1.1em', fontWeight: 'bold' }}>
										₹{displayPrice}{originalPrice && <span style={{ textDecoration: 'line-through', color: 'var(--muted)', marginLeft: 8, fontSize: '0.9em', fontWeight: 'normal' }}>₹{originalPrice}</span>}
									</p>
								)}
							</div>
							<div style={{ marginTop: 8 }} />
						</Card>
					);
				})}
			</div>

			{/* Quote Request Modal */}
			{showQuoteModal && selectedItem && (
				<div style={{
					position: 'fixed',
					top: 0,
					left: 0,
					right: 0,
					bottom: 0,
					background: 'rgba(0,0,0,0.5)',
					display: 'flex',
					alignItems: 'center',
					justifyContent: 'center',
					zIndex: 1000,
				}}>
					<Card style={{ maxWidth: 500, width: '90%', maxHeight: '90vh', overflow: 'auto' }}>
						<h2>Request Custom Quote</h2>
						<div className="grid" style={{ gap: 12 }}>
							<p><strong>Item:</strong> {selectedItem.title}</p>
							<Input
								label="Requested Quantity"
								type="number"
								value={quoteQty || ''}
								onChange={(e) => setQuoteQty(Number(e.target.value))}
							/>
							<Input
								label="Your Proposed Price (optional)"
								type="number"
								placeholder="Leave empty for best price"
								value={quotePrice || ''}
								onChange={(e) => setQuotePrice(Number(e.target.value))}
							/>
							<textarea
								placeholder="Additional message (optional)"
								value={quoteMessage}
								onChange={(e) => setQuoteMessage(e.target.value)}
								style={{ padding: 8, minHeight: 100, fontFamily: 'inherit' }}
							/>
							<div className="row">
								<Button onClick={requestQuote}>Send Quote Request</Button>
								<Button variant="secondary" onClick={() => {
									setShowQuoteModal(false);
									setSelectedItem(null);
								}}>
									Cancel
								</Button>
							</div>
						</div>
					</Card>
				</div>
			)}

			{/* Contact Modal */}
			{showContactModal && selectedItem && (
				<div style={{
					position: 'fixed',
					top: 0,
					left: 0,
					right: 0,
					bottom: 0,
					background: 'rgba(0,0,0,0.5)',
					display: 'flex',
					alignItems: 'center',
					justifyContent: 'center',
					zIndex: 1000,
				}}>
					<Card style={{ maxWidth: 500, width: '90%', maxHeight: '90vh', overflow: 'auto' }}>
						<h2>Contact Wholesaler</h2>
						<div className="grid" style={{ gap: 12 }}>
							<p><strong>Item:</strong> {selectedItem.title}</p>
							<Input
								label="Subject"
								placeholder="e.g., Large order inquiry"
								value={contactSubject}
								onChange={(e) => setContactSubject(e.target.value)}
							/>
							<label className="field">
								<span className="label">Message</span>
								<textarea
									placeholder="Your message to the wholesaler..."
									value={contactMessage}
									onChange={(e) => setContactMessage(e.target.value)}
									className="input"
									style={{ padding: 8, minHeight: 150, fontFamily: 'inherit', resize: 'vertical' }}
								/>
							</label>
							<div className="row">
								<Button onClick={contactWholesaler}>Send Message</Button>
								<Button variant="secondary" onClick={() => {
									setShowContactModal(false);
									setSelectedItem(null);
								}}>
									Cancel
								</Button>
							</div>
						</div>
					</Card>
				</div>
			)}

			{/* Buy Now Modal */}
			{showBuyNowModal && selectedItem && (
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
						<h2 style={{ marginTop: 0 }}>Buy Now - {selectedItem.title}</h2>
						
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
											const val = Math.max(selectedItem.moq || 1, Math.min(selectedItem.stockQty, numValue));
											setBuyNowQty(val);
										}
									}}
									disabled={processingPayment}
									placeholder={`Min: ${selectedItem.moq || 1}`}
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
									Available: {selectedItem.stockQty} units
								</span>
							</div>
							{selectedItem.moq && selectedItem.moq > 1 && (
								<div style={{ 
									marginTop: 8, 
									padding: 8, 
									backgroundColor: buyNowQty < selectedItem.moq ? '#fef3c7' : '#d1fae5', 
									borderRadius: 4,
									border: `1px solid ${buyNowQty < selectedItem.moq ? '#f59e0b' : '#10b981'}`
								}}>
									<strong style={{ color: buyNowQty < selectedItem.moq ? '#f59e0b' : '#10b981' }}>
										{buyNowQty < selectedItem.moq ? '⚠️' : '✓'} Minimum Order Quantity (MOQ): {selectedItem.moq} units
									</strong>
									{buyNowQty < selectedItem.moq && (
										<p style={{ margin: '4px 0 0 0', fontSize: '0.85em', color: '#92400e' }}>
											Please increase quantity to at least {selectedItem.moq} units to proceed.
										</p>
									)}
								</div>
							)}
							{buyNowQty >= (selectedItem.moq || 1) && (
								<div style={{ marginTop: 8, fontSize: '0.9em', color: '#666' }}>
									Price: ₹{calculatePrice(selectedItem, buyNowQty).toFixed(2)}/unit × {buyNowQty} = ₹{(calculatePrice(selectedItem, buyNowQty) * buyNowQty).toFixed(2)}
								</div>
							)}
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

						{/* Delivery Address */}
						<div style={{ marginBottom: 20 }}>
							<strong style={{ display: 'block', marginBottom: 8 }}>Delivery Address *</strong>
							
							{/* Saved Addresses Selection */}
							{savedAddresses.length > 0 && (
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
									disabled={processingPayment || (!useNewAddress && selectedAddressId !== null)}
									required
								/>
								<div className="row">
									<Input
										label="City *"
										placeholder="City"
										value={deliveryAddress.city}
										onChange={(e) => setDeliveryAddress({ ...deliveryAddress, city: e.target.value })}
										disabled={processingPayment || (!useNewAddress && selectedAddressId !== null)}
										required
									/>
									<Input
										label="State *"
										placeholder="State"
										value={deliveryAddress.state}
										onChange={(e) => setDeliveryAddress({ ...deliveryAddress, state: e.target.value })}
										disabled={processingPayment || (!useNewAddress && selectedAddressId !== null)}
										required
									/>
								</div>
								<div className="row">
									<Input
										label="Zip Code *"
										placeholder="Zip Code"
										value={deliveryAddress.zipCode}
										onChange={(e) => setDeliveryAddress({ ...deliveryAddress, zipCode: e.target.value })}
										disabled={processingPayment || (!useNewAddress && selectedAddressId !== null)}
										required
									/>
									<Input
										label="Country"
										placeholder="Country"
										value={deliveryAddress.country || 'India'}
										onChange={(e) => setDeliveryAddress({ ...deliveryAddress, country: e.target.value })}
										disabled={processingPayment || (!useNewAddress && selectedAddressId !== null)}
									/>
								</div>
								<Input
									label="Address Label (optional)"
									placeholder="e.g., Home, Office, Warehouse"
									value={deliveryAddress.label || ''}
									onChange={(e) => setDeliveryAddress({ ...deliveryAddress, label: e.target.value })}
									disabled={processingPayment || (!useNewAddress && selectedAddressId !== null)}
								/>
							</div>
						</div>

						{/* Order Summary */}
						<div style={{ 
							marginBottom: 20, 
							padding: 12, 
							backgroundColor: '#f9fafb', 
							borderRadius: 8 
						}}>
							<strong style={{ display: 'block', marginBottom: 8 }}>Order Summary:</strong>
							<div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4 }}>
								<span>Quantity:</span>
								<strong>{buyNowQty} units</strong>
							</div>
							<div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4 }}>
								<span>Unit Price:</span>
								<strong>₹{calculatePrice(selectedItem, buyNowQty).toFixed(2)}</strong>
							</div>
							<div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4, paddingTop: 8, borderTop: '1px solid #ddd' }}>
								<span>Total:</span>
								<strong>₹{(calculatePrice(selectedItem, buyNowQty) * buyNowQty).toFixed(2)}</strong>
							</div>
							<div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4 }}>
								<span>Payment Method:</span>
								<strong>{paymentMethod === 'cod' ? 'Cash on Delivery' : 'Online Payment'}</strong>
							</div>
						</div>

						{/* Action Buttons */}
						<div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
							<Button
								variant="secondary"
								onClick={() => setShowBuyNowModal(false)}
								disabled={processingPayment}
							>
								Cancel
							</Button>
							<Button
								onClick={buyNowCheckout}
								disabled={processingPayment || buyNowQty < (selectedItem.moq || 1) || buyNowQty > selectedItem.stockQty || !deliveryAddress.street || !deliveryAddress.city || !deliveryAddress.state || !deliveryAddress.zipCode}
							>
								{processingPayment ? 'Processing...' : paymentMethod === 'online' ? 'Pay Now' : 'Place Order'}
							</Button>
						</div>
					</Card>
				</div>
			)}

			{/* Edit Product Modal */}
			{editingProduct && (
				<div style={{
					position: 'fixed',
					top: 0,
					left: 0,
					right: 0,
					bottom: 0,
					background: 'rgba(0, 0, 0, 0.5)',
					display: 'flex',
					alignItems: 'center',
					justifyContent: 'center',
					zIndex: 1000
				}}>
					<Card style={{ maxWidth: 520, width: '90%', maxHeight: '90vh', overflowY: 'auto' }}>
						<h2 style={{ marginTop: 0 }}>Edit Product Details</h2>
						<div className="grid" style={{ gap: 12 }}>
							<div className="row">
								<Input label="Title" value={editTitle} onChange={(e) => setEditTitle(e.target.value)} />
								<Input label="Category" value={editCategory} onChange={(e) => setEditCategory(e.target.value)} />
							</div>
							<div className="row">
								<label className="field">
									<span className="label">Price</span>
									<input
										type="text"
										value={editPrice || ''}
										onChange={(e) => {
											const inputValue = e.target.value;
											if (inputValue === '') {
												setEditPrice('');
												return;
											}
											if (!/^\d*\.?\d*$/.test(inputValue)) {
												return;
											}
											const numValue = parseFloat(inputValue);
											if (!isNaN(numValue)) {
												setEditPrice(numValue);
											} else {
												setEditPrice('');
											}
										}}
										onBlur={(e) => {
											const numValue = parseFloat(e.target.value);
											if (!isNaN(numValue) && numValue > 0) {
												setEditPrice(numValue);
											} else {
												setEditPrice('');
											}
										}}
										className="input"
									/>
								</label>
								<label className="field">
									<span className="label">Discounted Price</span>
									<input
										type="text"
										value={editDiscountPrice || ''}
										placeholder="Leave empty to remove"
										onChange={(e) => {
											const inputValue = e.target.value;
											if (inputValue === '') {
												setEditDiscountPrice('');
												return;
											}
											if (!/^\d*\.?\d*$/.test(inputValue)) {
												return;
											}
											const numValue = parseFloat(inputValue);
											if (!isNaN(numValue)) {
												setEditDiscountPrice(numValue);
											} else {
												setEditDiscountPrice('');
											}
										}}
										onBlur={(e) => {
											const numValue = parseFloat(e.target.value);
											if (!isNaN(numValue) && numValue > 0) {
												setEditDiscountPrice(numValue);
											} else {
												setEditDiscountPrice('');
											}
										}}
										className="input"
									/>
								</label>
							</div>
							<div className="row">
								<label className="field">
									<span className="label">Stock Qty</span>
									<input
										type="text"
										value={editStock || ''}
										onChange={(e) => {
											const inputValue = e.target.value;
											if (inputValue === '') {
												setEditStock('');
												return;
											}
											if (!/^\d+$/.test(inputValue)) {
												return;
											}
											const numValue = parseInt(inputValue);
											if (!isNaN(numValue)) {
												setEditStock(numValue);
											}
										}}
										onBlur={(e) => {
											const numValue = parseInt(e.target.value);
											if (!isNaN(numValue) && numValue >= 0) {
												setEditStock(numValue);
											} else {
												setEditStock('');
											}
										}}
										className="input"
									/>
								</label>
								<label className="field">
									<span className="label">MOQ</span>
									<input
										type="text"
										value={editMoq || ''}
										onChange={(e) => {
											const inputValue = e.target.value;
											if (inputValue === '') {
												setEditMoq('');
												return;
											}
											if (!/^\d+$/.test(inputValue)) {
												return;
											}
											const numValue = parseInt(inputValue);
											if (!isNaN(numValue)) {
												setEditMoq(numValue);
											}
										}}
										onBlur={(e) => {
											const numValue = parseInt(e.target.value);
											if (!isNaN(numValue) && numValue > 0) {
												setEditMoq(numValue);
											} else {
												setEditMoq('');
											}
										}}
										className="input"
									/>
								</label>
							</div>
							<div>
								<label className="label" style={{ display: 'block', marginBottom: 8 }}>Description</label>
								<textarea
									value={editDescription}
									onChange={(e) => setEditDescription(e.target.value)}
									className="input"
									style={{ minHeight: 120, resize: 'vertical' }}
								/>
							</div>
							<div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
								<Button variant="secondary" onClick={closeEditProduct} disabled={updatingProduct}>Cancel</Button>
								<Button onClick={handleUpdateProduct} disabled={updatingProduct}>
									{updatingProduct ? 'Saving...' : 'Save Changes'}
								</Button>
							</div>
						</div>
					</Card>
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
									{selectedProduct.category}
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
								</div>

								{/* Action Buttons - Only show for wholesale products */}
								{selectedProduct.isWholesale && (
									<div style={{ marginBottom: 24, padding: 16, backgroundColor: '#f3f4f6', borderRadius: 8 }}>
										<h3 style={{ marginTop: 0, marginBottom: 12 }}>Wholesale Actions</h3>
										<div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
										<label className="label" style={{ display: 'block', marginBottom: 8 }}>
											Order Quantity (MOQ: {selectedProduct.moq})
										</label>
										<input
											type="text"
											placeholder={`${selectedProduct.moq} units minimum`}
											value={orderQty || ''}
											onChange={(e) => {
												const inputValue = e.target.value;
												// Allow empty string for typing
												if (inputValue === '') {
													setOrderQty(0);
													return;
												}
												// Only allow numbers
												if (!/^\d+$/.test(inputValue)) {
													return;
												}
												const numValue = parseInt(inputValue);
												if (!isNaN(numValue)) {
													// Allow any number while typing, validation happens on blur/submit
													setOrderQty(numValue);
												}
											}}
											onBlur={(e) => {
												// Ensure value is within bounds when user leaves the field
												const numValue = parseInt(e.target.value) || 0;
												if (numValue > 0) {
													const val = Math.max(selectedProduct.moq || 1, Math.min(selectedProduct.stockQty, numValue));
													setOrderQty(val);
												}
											}}
											style={{ 
												width: '100%',
												padding: '8px',
												border: '1px solid var(--border)',
												borderRadius: '4px',
												fontFamily: 'inherit',
												fontSize: 'inherit'
											}}
										/>
										{orderQty > 0 && (
											<div style={{ fontSize: '0.9em', color: orderQty < (selectedProduct.moq || 1) ? '#b45309' : '#374151' }}>
												{orderQty < (selectedProduct.moq || 1)
													? `⚠️ Quantity must be at least ${selectedProduct.moq} units`
													: `Price: ₹${calculatePrice(selectedProduct, orderQty).toFixed(2)}/unit × ${orderQty} = ₹${(calculatePrice(selectedProduct, orderQty) * orderQty).toFixed(2)}`}
											</div>
										)}
										<div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
											<Button
												onClick={() => {
													if (!selectedProduct) return;
													setSelectedItem(selectedProduct);
													addToCart(selectedProduct, orderQty);
												}}
												disabled={
													selectedProduct.stockQty === 0 ||
													!orderQty ||
													orderQty < (selectedProduct.moq || 1) ||
													orderQty > selectedProduct.stockQty
												}
												style={{ flex: 1 }}
											>
												Add to Cart
											</Button>
											<Button
												onClick={() => openBuyNow(selectedProduct)}
												disabled={
													selectedProduct.stockQty === 0 ||
													!!(selectedProduct.moq && selectedProduct.moq > selectedProduct.stockQty)
												}
												style={{ flex: 1 }}
											>
												Buy Now
											</Button>
											<Button
												variant="secondary"
												onClick={() => {
													setSelectedItem(selectedProduct);
													setQuoteQty(selectedProduct.moq || 1);
													setShowQuoteModal(true);
												}}
												style={{ flex: 1 }}
											>
												Request Quote
											</Button>
											<Button
												variant="secondary"
												onClick={() => {
													setSelectedItem(selectedProduct);
													setShowContactModal(true);
												}}
												style={{ flex: 1 }}
											>
												Contact
											</Button>
										</div>
									</div>
								</div>
								)}
							</div>
						</div>

						{/* Reviews Section */}
						<div style={{ marginTop: 32, borderTop: '1px solid var(--border)', paddingTop: 24 }}>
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

			{/* Restock Modal */}
			{restockItemId && (
				<div style={{
					position: 'fixed',
					top: 0,
					left: 0,
					right: 0,
					bottom: 0,
					background: 'rgba(0, 0, 0, 0.5)',
					display: 'flex',
					alignItems: 'center',
					justifyContent: 'center',
					zIndex: 1000
				}}>
					<Card style={{ maxWidth: 400, width: '90%' }}>
						<h2 style={{ marginTop: 0 }}>Restock Item</h2>
						<div className="grid" style={{ gap: 12 }}>
							<p className="subtitle">
								Enter the quantity to add to the current stock
							</p>
							<Input
								label="Quantity to Add"
								type="number"
								placeholder="Enter quantity"
								value={restockQuantity}
								onChange={(e) => setRestockQuantity(e.target.value === '' ? '' : Number(e.target.value))}
								min="1"
							/>
							{restockItemId && myProducts.find(i => i.id === restockItemId) && (
								<p style={{ fontSize: '0.9em', color: 'var(--muted)' }}>
									Current stock: {myProducts.find(i => i.id === restockItemId)?.stockQty || 0} units
								</p>
							)}
							<div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
								<Button
									variant="secondary"
									onClick={() => {
										setRestockItemId(null);
										setRestockQuantity('');
									}}
									disabled={restocking}
								>
									Cancel
								</Button>
								<Button
									onClick={handleRestock}
									disabled={restocking || restockQuantity === '' || Number(restockQuantity) <= 0}
								>
									{restocking ? 'Restocking...' : 'Add Stock'}
								</Button>
							</div>
						</div>
					</Card>
				</div>
			)}
		</div>
	);
}
