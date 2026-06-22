import { useState, useEffect } from 'react';
import { api, resolveAssetUrl } from '../shared/api';
import { Input } from '../components/Input';
import { Button } from '../components/Button';
import { Card } from '../components/Card';

interface Item {
	id: string;
	ownerId: string;
	title: string;
	category: string;
	price: number | null; // Can be null if not authenticated or not authorized
	discountPrice?: number | null;
	moq: number;
	bulkDiscounts?: Array<{ minQty: number; pricePerUnit: number }>;
	stockQty: number;
	isWholesale: boolean;
	images?: string[];
	description?: string;
}

interface BulkDiscountTier {
	minQty: number;
	pricePerUnit: number;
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

export function WholesalerDashboard() {
	const [title, setTitle] = useState('');
	const [category, setCategory] = useState('');
	const [price, setPrice] = useState<number | ''>('');
	const [moq, setMoq] = useState<number | ''>('');
	const [stockQty, setStockQty] = useState<number | ''>('');
	const [isWholesale, setIsWholesale] = useState(true);
	const [message, setMessage] = useState<string | undefined>();
	const [items, setItems] = useState<Item[]>([]);
	const [allItems, setAllItems] = useState<Item[]>([]);
	const [loading, setLoading] = useState(false);
	const [userRole, setUserRole] = useState<string | null>(null);
	const [currentUserId, setCurrentUserId] = useState<string | null>(null);
	
	// Bulk discount management
	const [bulkDiscounts, setBulkDiscounts] = useState<BulkDiscountTier[]>([]);
	const [discountMinQty, setDiscountMinQty] = useState<number | ''>('');
	const [bulkDiscountPrice, setBulkDiscountPrice] = useState<number | ''>('');
	const [editingId, setEditingId] = useState<string | null>(null);
	const [editItem, setEditItem] = useState<Item | null>(null);
	
	// Image management
	const [imageUrl, setImageUrl] = useState('');
	const [images, setImages] = useState<string[]>([]);
	const [uploadingImages, setUploadingImages] = useState(false);
	const [showUrlInput, setShowUrlInput] = useState(false);
	const [productDiscountPrice, setProductDiscountPrice] = useState<number | ''>('');
	const [description, setDescription] = useState('');
	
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
	
	// Image carousel state for product cards
	const [productImageIndices, setProductImageIndices] = useState<Map<string, number>>(new Map());

	useEffect(() => {
		checkAuth().then(() => {
			loadItems();
		});
	}, []);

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

	const checkAuth = async () => {
		try {
			const token = localStorage.getItem('token');
			if (token === 'MASTER') {
				const role = localStorage.getItem('masterRole') || 'wholesaler';
				setUserRole(role);
				setCurrentUserId('master');
				if (role !== 'wholesaler') {
					setMessage(`You are logged in as "${role}", but you need to be a "wholesaler". Please switch the master role on the Login page to "wholesaler".`);
				}
				return;
			}
			const res = await api.get('/users/me');
			setUserRole(res.data.role);
			setCurrentUserId(res.data.id);
			if (res.data.role !== 'wholesaler') {
				setMessage(`You are logged in as "${res.data.role}", but you need to be a "wholesaler". Please log out and register/login as a wholesaler.`);
			}
		} catch (e: any) {
			setMessage('Please log in to continue. Go to the Login page and enter your credentials.');
			console.error('Auth check failed:', e);
		}
	};

	const loadItems = async () => {
		setLoading(true);
		try {
			const res = await api.get('/items');
			const itemsData = res.data.items || [];
			setAllItems(itemsData);
			
			// Filter items owned by this wholesaler
			let userId = currentUserId;
			if (!userId) {
				try {
					const token = localStorage.getItem('token');
					if (token === 'MASTER') {
						userId = 'master';
					} else {
						const userRes = await api.get('/users/me');
						userId = userRes.data.id || userRes.data._id;
						setCurrentUserId(userId);
					}
				} catch (e) {
					console.error('Failed to get user info:', e);
				}
			}
			
			let filtered = itemsData as Item[];
			if (userId) {
				filtered = filtered.filter((i: Item) => i.ownerId === userId && i.isWholesale);
			} else {
				filtered = filtered.filter((i: Item) => i.isWholesale);
			}
			filtered = filtered.filter((i: Item) => i.price != null);
			setItems(filtered);
			
			// Debug logging
			console.log('Loaded items:', {
				total: itemsData.length,
				owned: userId ? filtered.length : undefined,
				userId
			});
		} catch (e: any) {
			setMessage(e?.response?.data?.error || e?.message || 'Failed to load items');
		} finally {
			setLoading(false);
		}
	};


	const addBulkDiscount = () => {
		const minQty = discountMinQty === '' ? 0 : Number(discountMinQty);
		const price = bulkDiscountPrice === '' ? 0 : Number(bulkDiscountPrice);
		const currentMoq = moq === '' ? 0 : Number(moq);
		
		if (minQty <= 0 || price <= 0) {
			setMessage('Please enter valid quantity and price');
			return;
		}
		if (minQty < currentMoq) {
			setMessage(`Bulk discount quantity must be at least MOQ (${currentMoq})`);
			return;
		}
		setBulkDiscounts([...bulkDiscounts, { minQty, pricePerUnit: price }]);
		setDiscountMinQty('');
		setBulkDiscountPrice('');
	};

	const removeBulkDiscount = (index: number) => {
		setBulkDiscounts(bulkDiscounts.filter((_, i) => i !== index));
	};

	const createItem = async () => {
		try {
			setMessage(undefined);
			setLoading(true);
			
			// Validate required fields
			if (!title || !title.trim()) {
				setMessage('Please enter a product title');
				setLoading(false);
				return;
			}
			if (!category || !category.trim()) {
				setMessage('Please enter a category');
				setLoading(false);
				return;
			}
			
			const priceNum = price === '' ? 0 : Number(price);
			const moqNum = moq === '' ? 1 : Number(moq);
			const stockQtyNum = stockQty === '' ? 0 : Number(stockQty);
			
			if (priceNum <= 0) {
				setMessage('Price must be greater than 0');
				setLoading(false);
				return;
			}
			if (moqNum <= 0) {
				setMessage('MOQ must be greater than 0');
				setLoading(false);
				return;
			}
			if (stockQtyNum < 0) {
				setMessage('Stock quantity cannot be negative');
				setLoading(false);
				return;
			}
			
			// Check if user is authenticated and is a wholesaler
			const token = localStorage.getItem('token');
			if (!token) {
				setMessage('You must be logged in as a wholesaler to create items');
				setLoading(false);
				return;
			}
			if (userRole !== 'wholesaler') {
				setMessage('You must be logged in as a wholesaler to create items');
				setLoading(false);
				return;
			}
			
			const itemData: any = {
				title: title.trim(),
				category: category.trim(),
				price: priceNum,
				moq: moqNum,
				stockQty: stockQtyNum,
				isWholesale,
			};
			
			if (bulkDiscounts.length > 0) {
				itemData.bulkDiscounts = bulkDiscounts;
			}
			
			if (productDiscountPrice !== '' && Number(productDiscountPrice) > 0) {
				itemData.discountPrice = Number(productDiscountPrice);
			}

			if (description.trim()) {
				itemData.description = description.trim();
			}
			
			if (images.length > 0) {
				itemData.images = images;
			}
			
			console.log('Creating item with data:', itemData);
			const res = await api.post('/items', itemData);
			console.log('Item created successfully:', res.data);
			
			setMessage(`Created item "${res.data.title}" successfully!`);
			setTitle('');
			setCategory('');
			setPrice('');
			setMoq('');
			setStockQty('');
			setBulkDiscounts([]);
			setIsWholesale(true);
			setImages([]);
			setImageUrl('');
			setShowUrlInput(false);
			setProductDiscountPrice('');
			setDescription('');
			
			// Refresh the items list
			await loadItems();
		} catch (e: any) {
			console.error('Error creating item:', e);
			const errorMessage = e?.response?.data?.error || e?.message || 'Failed to create item';
			
			if (e?.response?.status === 403) {
				const detailedError = e?.response?.data?.error || 'Forbidden';
				setMessage(`Forbidden: ${detailedError}. Please ensure you are logged in as a wholesaler. If you just logged in, try refreshing the page.`);
			} else if (e?.response?.status === 401) {
				setMessage('Unauthorized: Your session may have expired. Please log out and log in again.');
			} else if (e?.response?.data?.error && typeof e.response.data.error === 'object') {
				// Handle validation errors
				const validationErrors = Object.values(e.response.data.error).flat().join(', ');
				setMessage(`Validation error: ${validationErrors}`);
			} else {
				setMessage(`Error: ${errorMessage}`);
			}
		} finally {
			setLoading(false);
		}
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
			await loadItems();
		} catch (e: any) {
			setMessage(e?.response?.data?.error || e?.message || 'Failed to restock item');
		} finally {
			setRestocking(false);
		}
	};

	const startEdit = (item: Item) => {
		setEditItem(item);
		setEditingId(item.id);
		setTitle(item.title);
		setCategory(item.category);
		setPrice(item.price ?? ''); // Handle null price
		setMoq(item.moq ?? '');
		setStockQty(item.stockQty ?? '');
		setBulkDiscounts(item.bulkDiscounts || []);
		setIsWholesale(item.isWholesale);
		setImages(item.images || []);
		setImageUrl('');
		setProductDiscountPrice(item.discountPrice ?? '');
		setDescription(item.description ?? '');
	};

	const cancelEdit = () => {
		setEditingId(null);
		setEditItem(null);
		setTitle('');
		setCategory('');
		setPrice('');
		setMoq('');
		setStockQty('');
		setBulkDiscounts([]);
		setIsWholesale(true);
		setImages([]);
		setImageUrl('');
		setProductDiscountPrice('');
		setDescription('');
	};

	const updateItem = async () => {
		if (!editingId || !editItem) return;
		try {
			const token = localStorage.getItem('token');
			const priceNum = price === '' ? 0 : Number(price);
			const moqNum = moq === '' ? 0 : Number(moq);
			const stockQtyNum = stockQty === '' ? 0 : Number(stockQty);
			
			const updateData: any = {
				title,
				category,
				price: priceNum,
				moq: moqNum,
				stockQty: stockQtyNum,
				isWholesale,
			};
			
			if (bulkDiscounts.length > 0) {
				updateData.bulkDiscounts = bulkDiscounts;
			}
			
			if (images.length > 0) {
				updateData.images = images;
			} else {
				updateData.images = [];
			}
			
			updateData.description = description.trim();

			if (productDiscountPrice === '') {
				updateData.discountPrice = null;
			} else {
				const discountNum = Number(productDiscountPrice);
				if (discountNum <= 0) {
					setMessage('Discounted price must be greater than 0');
					return;
				}
				updateData.discountPrice = discountNum;
			}
			
			await api.patch(`/items/${editingId}`, updateData);
			setMessage('Item updated');
			cancelEdit();
			loadItems();
		} catch (e: any) {
			setMessage(e?.response?.data?.error || e?.message || 'Failed to update');
		}
	};

	const deleteItem = async (id: string) => {
		if (!confirm('Are you sure you want to delete this item?')) return;
		try {
			await api.delete(`/items/${id}`);
			setMessage('Item deleted');
			loadItems();
			if (selectedProduct?.id === id) {
				setSelectedProduct(null);
			}
		} catch (e: any) {
			setMessage(e?.response?.data?.error || e?.message || 'Failed to delete');
		}
	};

	const openProductDetails = async (item: Item) => {
		setSelectedProduct(item);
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
			<h1 style={{ margin: 0 }}>Wholesaler Dashboard</h1>
			
			<Card>
				<h2>{editingId ? 'Edit Product' : 'Add New Product'}</h2>
				<div className="grid" style={{ gap: 12 }}>
					<div className="row">
						<Input id="w-title" label="Title" placeholder="Product Title" value={title} onChange={(e) => setTitle(e.target.value)} />
						<Input id="w-category" label="Category" placeholder="Category" value={category} onChange={(e) => setCategory(e.target.value)} />
					</div>
					<div className="row">
						<label className="field">
							<span className="label">Base Price (per unit)</span>
							<input
								id="w-price"
								type="text"
								placeholder="Price"
								value={price || ''}
								onChange={(e) => {
									const inputValue = e.target.value;
									if (inputValue === '') {
										setPrice('');
										return;
									}
									if (!/^\d*\.?\d*$/.test(inputValue)) {
										return;
									}
									const numValue = parseFloat(inputValue);
									if (!isNaN(numValue)) {
										setPrice(numValue);
									} else {
										setPrice('');
									}
								}}
								onBlur={(e) => {
									const numValue = parseFloat(e.target.value);
									if (!isNaN(numValue) && numValue > 0) {
										setPrice(numValue);
									} else {
										setPrice('');
									}
								}}
								className="input"
							/>
						</label>
						<label className="field">
							<span className="label">MOQ (Minimum Order Quantity)</span>
							<input
								id="w-moq"
								type="text"
								placeholder="MOQ"
								value={moq || ''}
								onChange={(e) => {
									const inputValue = e.target.value;
									if (inputValue === '') {
										setMoq('');
										return;
									}
									if (!/^\d+$/.test(inputValue)) {
										return;
									}
									const numValue = parseInt(inputValue);
									if (!isNaN(numValue)) {
										setMoq(numValue);
									}
								}}
								onBlur={(e) => {
									const numValue = parseInt(e.target.value);
									if (!isNaN(numValue) && numValue > 0) {
										setMoq(numValue);
									} else if (e.target.value === '') {
										setMoq('');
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
								id="w-discount"
								type="text"
								placeholder="Leave empty for none"
								value={productDiscountPrice || ''}
								onChange={(e) => {
									const inputValue = e.target.value;
									if (inputValue === '') {
										setProductDiscountPrice('');
										return;
									}
									if (!/^\d*\.?\d*$/.test(inputValue)) {
										return;
									}
									const numValue = parseFloat(inputValue);
									if (!isNaN(numValue)) {
										setProductDiscountPrice(numValue);
									} else {
										setProductDiscountPrice('');
									}
								}}
								onBlur={(e) => {
									const numValue = parseFloat(e.target.value);
									if (!isNaN(numValue) && numValue > 0) {
										setProductDiscountPrice(numValue);
									} else {
										setProductDiscountPrice('');
									}
								}}
								className="input"
							/>
						</label>
					</div>
					<div>
						<label className="label" style={{ display: 'block', marginBottom: 8 }}>Description (optional)</label>
						<textarea
							id="w-description"
							placeholder="Add key details, specifications, or promotional info"
							value={description}
							onChange={(e) => setDescription(e.target.value)}
							className="input"
							style={{ minHeight: 100, resize: 'vertical' }}
						/>
					</div>
					<div className="row">
						<label className="field">
							<span className="label">Stock Quantity</span>
							<input
								id="w-stock"
								type="text"
								placeholder="Stock"
								value={stockQty || ''}
								onChange={(e) => {
									const inputValue = e.target.value;
									if (inputValue === '') {
										setStockQty('');
										return;
									}
									if (!/^\d+$/.test(inputValue)) {
										return;
									}
									const numValue = parseInt(inputValue);
									if (!isNaN(numValue)) {
										setStockQty(numValue);
									}
								}}
								onBlur={(e) => {
									const numValue = parseInt(e.target.value);
									if (!isNaN(numValue) && numValue >= 0) {
										setStockQty(numValue);
									} else if (e.target.value === '') {
										setStockQty('');
									}
								}}
								className="input"
							/>
						</label>
						<div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
							<input type="checkbox" id="w-wholesale" checked={isWholesale} onChange={(e) => setIsWholesale(e.target.checked)} />
							<label htmlFor="w-wholesale">Wholesale Product</label>
						</div>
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
											setImages([...images, ...response.data.urls]);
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
								<Input id="w-image" label="Or Image URL" type="url" placeholder="https://example.com/image.jpg" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} />
								<div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
									<Button variant="secondary" onClick={() => {
										if (imageUrl.trim()) {
											setImages([...images, imageUrl.trim()]);
											setImageUrl('');
										}
									}}>Add URL</Button>
									<Button variant="secondary" onClick={() => {
										setShowUrlInput(false);
										setImageUrl('');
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
					{images.length > 0 && (
						<div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12, marginTop: 8 }}>
							{images.map((url, idx) => (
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
										onClick={() => setImages(images.filter((_, i) => i !== idx))} 
										style={{ position: 'absolute', top: -8, right: -8, background: '#f00', color: '#fff', border: 'none', borderRadius: '50%', width: 20, height: 20, cursor: 'pointer', fontSize: 14, lineHeight: '20px' }}
									>×</button>
								</div>
							))}
						</div>
					)}
					
					<div style={{ borderTop: '1px solid #eee', paddingTop: 12 }}>
						<h3 style={{ margin: '0 0 8px 0' }}>Bulk Discounts (Tiered Pricing)</h3>
						<div className="row" style={{ gap: 8, marginBottom: 8 }}>
							<label className="field" style={{ flex: 1 }}>
								<span className="label">Min Quantity</span>
								<input
									id="disc-minqty"
									type="text"
									placeholder="e.g., 50"
									value={discountMinQty || ''}
									onChange={(e) => {
										const inputValue = e.target.value;
										if (inputValue === '') {
											setDiscountMinQty('');
											return;
										}
										if (!/^\d+$/.test(inputValue)) {
											return;
										}
										const numValue = parseInt(inputValue);
										if (!isNaN(numValue)) {
											setDiscountMinQty(numValue);
										}
									}}
									onBlur={(e) => {
										const numValue = parseInt(e.target.value);
										if (!isNaN(numValue) && numValue > 0) {
											setDiscountMinQty(numValue);
										} else {
											setDiscountMinQty('');
										}
									}}
									className="input"
								/>
							</label>
							<label className="field" style={{ flex: 1 }}>
								<span className="label">Price per Unit</span>
								<input
									id="disc-price"
									type="text"
									placeholder="e.g., 8.50"
									value={bulkDiscountPrice || ''}
									onChange={(e) => {
										const inputValue = e.target.value;
										if (inputValue === '') {
											setBulkDiscountPrice('');
											return;
										}
										if (!/^\d*\.?\d*$/.test(inputValue)) {
											return;
										}
										const numValue = parseFloat(inputValue);
										if (!isNaN(numValue)) {
											setBulkDiscountPrice(numValue);
										} else {
											setBulkDiscountPrice('');
										}
									}}
									onBlur={(e) => {
										const numValue = parseFloat(e.target.value);
										if (!isNaN(numValue) && numValue > 0) {
											setBulkDiscountPrice(numValue);
										} else {
											setBulkDiscountPrice('');
										}
									}}
									className="input"
								/>
							</label>
							<Button onClick={addBulkDiscount} variant="secondary" style={{ alignSelf: 'flex-end' }}>
								Add Tier
							</Button>
						</div>
						{bulkDiscounts.length > 0 && (
							<div style={{ marginTop: 8 }}>
								{bulkDiscounts
									.sort((a, b) => a.minQty - b.minQty)
									.map((tier, idx) => (
										<div key={idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: 8, background: '#f5f5f5', marginBottom: 4 }}>
											<span>{tier.minQty}+ units: ${tier.pricePerUnit}/unit</span>
											<Button onClick={() => removeBulkDiscount(idx)} variant="secondary" style={{ padding: '4px 8px' }}>
												Remove
											</Button>
										</div>
									))}
							</div>
						)}
					</div>
					
					<div className="row">
						{editingId ? (
							<>
								<Button onClick={updateItem} disabled={loading || uploadingImages}>Update Product</Button>
								<Button onClick={cancelEdit} variant="secondary" disabled={loading || uploadingImages}>Cancel</Button>
							</>
						) : (
							<Button onClick={createItem} disabled={loading || uploadingImages}>
								{loading ? 'Creating...' : 'Add Product'}
							</Button>
						)}
						{message && <span className="subtitle" style={{ color: message.includes('Error') || message.includes('Failed') || message.includes('Forbidden') || message.includes('Unauthorized') ? 'var(--error)' : 'inherit' }}>{message}</span>}
					</div>
				</div>
			</Card>

			<Card>
				<h2 style={{ marginTop: 0 }}>Your Products</h2>
				{loading && <p>Loading...</p>}
				{items.length === 0 && !loading && (
					<p className="subtitle">No products yet. Add your first product above.</p>
				)}
				{items.length > 0 && !loading && (
					<div style={{ 
						display: 'grid', 
						gridTemplateColumns: 'repeat(5, 1fr)', 
						gap: 16, 
						marginTop: 16
					}}>
						{items.map((item) => (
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
											startEdit(item);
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
														{tier.minQty}+ units: ${tier.pricePerUnit}/unit
													</div>
												))}
										</div>
									)}
								</div>

								{/* Action Buttons */}
								<div style={{ marginBottom: 24, padding: 16, backgroundColor: '#f3f4f6', borderRadius: 8 }}>
									<h3 style={{ marginTop: 0, marginBottom: 12 }}>Product Management</h3>
									<div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
										<Button
											onClick={() => {
												startEdit(selectedProduct);
												closeProductDetails();
											}}
											variant="secondary"
											style={{ flex: 1 }}
										>
											Edit
										</Button>
										<Button
											onClick={() => {
												setRestockItemId(selectedProduct.id);
												setRestockQuantity('');
												closeProductDetails();
											}}
											variant="secondary"
											style={{ flex: 1 }}
										>
											Restock
										</Button>
										<Button
											onClick={() => {
												if (confirm('Are you sure you want to delete this product?')) {
													deleteItem(selectedProduct.id);
													closeProductDetails();
												}
											}}
											variant="secondary"
											style={{ flex: 1, backgroundColor: '#fee', color: '#c00', borderColor: '#c00' }}
										>
											Delete
										</Button>
									</div>
								</div>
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
							<label className="field">
								<span className="label">Quantity to Add</span>
								<input
									type="text"
									placeholder="Enter quantity"
									value={restockQuantity || ''}
									onChange={(e) => {
										const inputValue = e.target.value;
										if (inputValue === '') {
											setRestockQuantity('');
											return;
										}
										if (!/^\d+$/.test(inputValue)) {
											return;
										}
										const numValue = parseInt(inputValue);
										if (!isNaN(numValue)) {
											setRestockQuantity(numValue);
										}
									}}
									onBlur={(e) => {
										const numValue = parseInt(e.target.value);
										if (!isNaN(numValue) && numValue > 0) {
											setRestockQuantity(numValue);
										} else {
											setRestockQuantity('');
										}
									}}
									className="input"
								/>
							</label>
							{restockItemId && items.find(i => i.id === restockItemId) && (
								<p style={{ fontSize: '0.9em', color: 'var(--muted)' }}>
									Current stock: {items.find(i => i.id === restockItemId)?.stockQty || 0} units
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
