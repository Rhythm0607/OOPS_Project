import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useState, useEffect, useMemo } from 'react';
import { api, resolveAssetUrl } from '../shared/api';
import { Input } from '../components/Input';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
export function RetailerDashboard() {
    const [items, setItems] = useState([]); // Wholesale items to buy
    const [myProducts, setMyProducts] = useState([]); // Products I'm selling
    const [allItems, setAllItems] = useState([]); // All items for order lookup
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState();
    const [selectedItem, setSelectedItem] = useState(null);
    const [orderQty, setOrderQty] = useState(0);
    const [currentUserId, setCurrentUserId] = useState(null);
    // Add Item form (for retailer to sell)
    const [newTitle, setNewTitle] = useState('');
    const [newCategory, setNewCategory] = useState('');
    const [newPrice, setNewPrice] = useState('');
    const [newStock, setNewStock] = useState('');
    const [newMoq, setNewMoq] = useState('');
    const [newImageUrl, setNewImageUrl] = useState('');
    const [newImages, setNewImages] = useState([]);
    const [uploadingImages, setUploadingImages] = useState(false);
    const [showUrlInput, setShowUrlInput] = useState(false);
    const [newDiscountPrice, setNewDiscountPrice] = useState('');
    const [newDescription, setNewDescription] = useState('');
    const [editingProduct, setEditingProduct] = useState(null);
    const [editTitle, setEditTitle] = useState('');
    const [editCategory, setEditCategory] = useState('');
    const [editPrice, setEditPrice] = useState('');
    const [editStock, setEditStock] = useState('');
    const [editMoq, setEditMoq] = useState('');
    const [editDiscountPrice, setEditDiscountPrice] = useState('');
    const [editDescription, setEditDescription] = useState('');
    const [updatingProduct, setUpdatingProduct] = useState(false);
    // Restock modal
    const [restockItemId, setRestockItemId] = useState(null);
    const [restockQuantity, setRestockQuantity] = useState('');
    const [restocking, setRestocking] = useState(false);
    // Product details dialog
    const [selectedProduct, setSelectedProduct] = useState(null);
    const [productReviews, setProductReviews] = useState(null);
    const [loadingReviews, setLoadingReviews] = useState(false);
    const [currentImageIndex, setCurrentImageIndex] = useState(0);
    const [touchStart, setTouchStart] = useState(null);
    const [touchEnd, setTouchEnd] = useState(null);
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
    const [paymentMethod, setPaymentMethod] = useState('cod');
    const [processingPayment, setProcessingPayment] = useState(false);
    const [savedAddresses, setSavedAddresses] = useState([]);
    const [selectedAddressId, setSelectedAddressId] = useState(null);
    const [useNewAddress, setUseNewAddress] = useState(false);
    const [deliveryAddress, setDeliveryAddress] = useState({
        street: '',
        city: '',
        state: '',
        zipCode: '',
        country: 'India',
    });
    // Filter states
    const [minPrice, setMinPrice] = useState('');
    const [maxPrice, setMaxPrice] = useState('');
    const [minStock, setMinStock] = useState('');
    const [includeOutOfStock, setIncludeOutOfStock] = useState(true);
    const [showFilters, setShowFilters] = useState(false);
    // Image carousel state for product listings
    const [productImageIndices, setProductImageIndices] = useState(new Map());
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
        const handleKeyDown = (e) => {
            if (!selectedProduct.images)
                return;
            if (e.key === 'ArrowLeft' && currentImageIndex > 0) {
                e.preventDefault();
                setCurrentImageIndex(currentImageIndex - 1);
            }
            else if (e.key === 'ArrowRight' && currentImageIndex < selectedProduct.images.length - 1) {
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
        }
        catch (e) {
            console.error('Failed to load user info:', e);
        }
    };
    // Filter items based on criteria
    const filteredItems = useMemo(() => {
        return items.filter((item) => {
            // Price filter
            const price = item.price;
            if (price !== null && price !== undefined) {
                if (minPrice !== '' && price < Number(minPrice))
                    return false;
                if (maxPrice !== '' && price > Number(maxPrice))
                    return false;
            }
            // Stock quantity filter
            if (minStock !== '' && item.stockQty < Number(minStock))
                return false;
            // Out of stock filter
            if (!includeOutOfStock && item.stockQty === 0)
                return false;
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
            const filtered = itemsData.filter((i) => {
                return i.isWholesale && i.price !== null && i.price !== undefined;
            });
            setItems(filtered);
            // Also load my products if we have user ID
            if (currentUserId) {
                const myItems = itemsData.filter((i) => i.ownerId === currentUserId && !i.isWholesale);
                setMyProducts(myItems);
            }
            // Debug logging
            console.log('Retailer - Loaded items:', {
                total: itemsData.length,
                wholesale: itemsData.filter((i) => i.isWholesale).length,
                visible: filtered.length
            });
        }
        catch (e) {
            setMessage(e?.response?.data?.error || e?.message || 'Failed to load items');
        }
        finally {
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
            const myItems = allItems.filter((i) => i.ownerId === userId && !i.isWholesale);
            setMyProducts(myItems);
        }
        catch (e) {
            console.error('Failed to load my products:', e);
            // Don't throw - just log the error to prevent white screen
        }
    };
    const openEditProduct = (item) => {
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
        if (!editingProduct)
            return;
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
            const updateData = {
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
            }
            else {
                const discountNum = Number(editDiscountPrice);
                if (discountNum <= 0) {
                    setMessage('Discounted price must be greater than 0');
                    setUpdatingProduct(false);
                    return;
                }
                updateData.discountPrice = discountNum;
            }
            await api.patch(`/items/${editingProduct.id}`, updateData);
            setMessage('Product updated successfully');
            closeEditProduct();
            // Load items first, then load my products (which depends on allItems)
            await loadItems();
            await loadMyProducts();
        }
        catch (e) {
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
        }
        finally {
            setUpdatingProduct(false);
        }
    };
    const deleteItem = async (id) => {
        if (!confirm('Are you sure you want to delete this item?'))
            return;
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
        }
        catch (e) {
            setMessage(e?.response?.data?.error || e?.message || 'Failed to delete');
        }
    };
    const calculatePrice = (item, qty) => {
        if (!item.price)
            return 0; // Safety check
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
    const addToCart = async (item, qty) => {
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
        }
        catch (e) {
            setMessage(e?.response?.data?.error || e?.message || 'Failed to add to cart');
        }
    };
    const requestQuote = async () => {
        if (!selectedItem)
            return;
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
        }
        catch (e) {
            setMessage(e?.response?.data?.error || e?.message || 'Failed to request quote');
        }
    };
    const contactWholesaler = async () => {
        if (!selectedItem)
            return;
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
        }
        catch (e) {
            setMessage(e?.response?.data?.error || e?.message || 'Failed to send message');
        }
    };
    const openBuyNow = async (item) => {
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
            }
            else if (userRes.data.address) {
                setSelectedAddressId(null);
                setUseNewAddress(false);
                setDeliveryAddress({
                    street: userRes.data.address.street || '',
                    city: userRes.data.address.city || '',
                    state: userRes.data.address.state || '',
                    zipCode: userRes.data.address.zipCode || '',
                    country: userRes.data.address.country || 'India',
                });
            }
            else {
                setSelectedAddressId(null);
                setUseNewAddress(true);
                setDeliveryAddress({ street: '', city: '', state: '', zipCode: '', country: 'India' });
            }
        }
        catch (e) {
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
        }
        catch (e) {
            setMessage(e?.response?.data?.error || e?.message || 'Failed to restock item');
        }
        finally {
            setRestocking(false);
        }
    };
    const buyNowCheckout = async () => {
        if (!selectedItem)
            return;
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
            const orderData = {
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
            }
            else {
                setMessage(`Order #${res.data.id} placed successfully!`);
                setShowBuyNowModal(false);
                setBuyNowQty(0);
                setSelectedItem(null);
            }
        }
        catch (e) {
            setMessage(e?.response?.data?.error || e?.message || 'Failed to place order');
        }
        finally {
            setProcessingPayment(false);
        }
    };
    const openProductDetails = async (item) => {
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
            }
            catch (e) {
                // Reviews might not exist yet, that's okay
                setProductReviews({
                    feedbacks: [],
                    averageRating: 0,
                    totalReviews: 0,
                });
            }
        }
        catch (e) {
            setMessage(e?.response?.data?.error || e?.message || 'Failed to load product details');
        }
        finally {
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
    const onTouchStart = (e) => {
        setTouchEnd(null);
        setTouchStart(e.targetTouches[0].clientX);
    };
    const onTouchMove = (e) => {
        setTouchEnd(e.targetTouches[0].clientX);
    };
    const onTouchEnd = () => {
        if (!touchStart || !touchEnd)
            return;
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
    return (_jsxs("div", { className: "grid", style: { gap: 16 }, children: [_jsx("h1", { style: { margin: 0 }, children: "Retailer Dashboard" }), _jsx("p", { className: "subtitle", children: "Browse and purchase from wholesalers, and add your own products" }), _jsxs(Card, { children: [_jsx("h2", { style: { marginTop: 0 }, children: "Add Your Product" }), _jsxs("div", { className: "grid", style: { gap: 12 }, children: [_jsxs("div", { className: "row", children: [_jsx(Input, { label: "Title", placeholder: "Product title", value: newTitle, onChange: (e) => setNewTitle(e.target.value) }), _jsx(Input, { label: "Category", placeholder: "Category", value: newCategory, onChange: (e) => setNewCategory(e.target.value) })] }), _jsxs("div", { className: "row", children: [_jsxs("label", { className: "field", children: [_jsx("span", { className: "label", children: "Price" }), _jsx("input", { type: "text", placeholder: "0", value: newPrice || '', onChange: (e) => {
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
                                                    }
                                                    else {
                                                        setNewPrice('');
                                                    }
                                                }, onBlur: (e) => {
                                                    const numValue = parseFloat(e.target.value);
                                                    if (!isNaN(numValue) && numValue > 0) {
                                                        setNewPrice(numValue);
                                                    }
                                                    else {
                                                        setNewPrice('');
                                                    }
                                                }, className: "input" })] }), _jsxs("label", { className: "field", children: [_jsx("span", { className: "label", children: "Stock Qty" }), _jsx("input", { type: "text", placeholder: "0", value: newStock || '', onChange: (e) => {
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
                                                }, onBlur: (e) => {
                                                    const numValue = parseInt(e.target.value);
                                                    if (!isNaN(numValue) && numValue >= 0) {
                                                        setNewStock(numValue);
                                                    }
                                                    else if (e.target.value === '') {
                                                        setNewStock('');
                                                    }
                                                }, className: "input" })] }), _jsxs("label", { className: "field", children: [_jsx("span", { className: "label", children: "MOQ" }), _jsx("input", { type: "text", placeholder: "1", value: newMoq || '', onChange: (e) => {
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
                                                }, onBlur: (e) => {
                                                    const numValue = parseInt(e.target.value);
                                                    if (!isNaN(numValue) && numValue > 0) {
                                                        setNewMoq(numValue);
                                                    }
                                                    else if (e.target.value === '') {
                                                        setNewMoq('');
                                                    }
                                                }, className: "input" })] })] }), _jsx("div", { className: "row", children: _jsxs("label", { className: "field", children: [_jsx("span", { className: "label", children: "Discounted Price (optional)" }), _jsx("input", { type: "text", placeholder: "Leave empty for none", value: newDiscountPrice || '', onChange: (e) => {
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
                                                }
                                                else {
                                                    setNewDiscountPrice('');
                                                }
                                            }, onBlur: (e) => {
                                                const numValue = parseFloat(e.target.value);
                                                if (!isNaN(numValue) && numValue > 0) {
                                                    setNewDiscountPrice(numValue);
                                                }
                                                else {
                                                    setNewDiscountPrice('');
                                                }
                                            }, className: "input" })] }) }), _jsxs("div", { children: [_jsx("label", { className: "label", style: { display: 'block', marginBottom: 8 }, children: "Description (optional)" }), _jsx("textarea", { placeholder: "Describe your product, specifications, or offer details", value: newDescription, onChange: (e) => setNewDescription(e.target.value), className: "input", style: { minHeight: 100, resize: 'vertical' } })] }), _jsxs("div", { className: "row", children: [_jsxs("div", { style: { flex: 1 }, children: [_jsx("label", { className: "label", style: { display: 'block', marginBottom: 8 }, children: "Product Images" }), _jsx("input", { type: "file", accept: "image/*", multiple: true, onChange: async (e) => {
                                                    const files = e.target.files;
                                                    if (!files || files.length === 0)
                                                        return;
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
                                                        }
                                                        else {
                                                            console.error('Unexpected response format:', response.data);
                                                            setMessage('Upload succeeded but no URLs returned');
                                                        }
                                                        e.target.value = ''; // Reset input
                                                    }
                                                    catch (error) {
                                                        setMessage(error?.response?.data?.error || 'Failed to upload images');
                                                    }
                                                    finally {
                                                        setUploadingImages(false);
                                                    }
                                                }, disabled: uploadingImages, style: { width: '100%', padding: 8, border: '1px solid var(--border)', borderRadius: 4 } }), _jsx("p", { style: { fontSize: '0.85em', color: 'var(--muted)', marginTop: 4, marginBottom: 0 }, children: uploadingImages ? 'Uploading...' : 'You can select multiple images at once (max 5MB per image)' })] }), showUrlInput && (_jsxs("div", { style: { flex: 1 }, children: [_jsx(Input, { label: "Or Image URL", type: "url", placeholder: "https://example.com/image.jpg", value: newImageUrl, onChange: (e) => setNewImageUrl(e.target.value) }), _jsxs("div", { style: { display: 'flex', gap: 8, marginTop: 8 }, children: [_jsx(Button, { variant: "secondary", onClick: () => {
                                                            if (newImageUrl.trim()) {
                                                                setNewImages([...newImages, newImageUrl.trim()]);
                                                                setNewImageUrl('');
                                                            }
                                                        }, children: "Add URL" }), _jsx(Button, { variant: "secondary", onClick: () => {
                                                            setShowUrlInput(false);
                                                            setNewImageUrl('');
                                                        }, style: { background: 'transparent', color: 'var(--text)', border: '1px solid var(--border)' }, children: "Cancel" })] })] })), !showUrlInput && (_jsx(Button, { variant: "secondary", onClick: () => setShowUrlInput(true), style: { alignSelf: 'flex-end' }, children: "Or Use URL" }))] }), newImages.length > 0 && (_jsx("div", { style: { display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 8 }, children: newImages.map((url, idx) => (_jsxs("div", { style: { position: 'relative', display: 'inline-block' }, children: [_jsx("img", { src: resolveAssetUrl(url), alt: `Preview ${idx + 1}`, style: { width: 80, height: 80, objectFit: 'cover', borderRadius: 4, border: '1px solid #ddd' }, onError: (e) => {
                                                console.error('Image failed to load:', url);
                                                e.target.style.display = 'none';
                                            }, onLoad: () => console.log('Image loaded successfully:', url) }), _jsx("button", { onClick: () => setNewImages(newImages.filter((_, i) => i !== idx)), style: { position: 'absolute', top: -8, right: -8, background: '#f00', color: '#fff', border: 'none', borderRadius: '50%', width: 20, height: 20, cursor: 'pointer', fontSize: 14, lineHeight: '20px' }, children: "\u00D7" })] }, idx))) })), _jsx("div", { className: "row", children: _jsx(Button, { onClick: async () => {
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
                                            const itemData = {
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
                                        }
                                        catch (e) {
                                            console.error('Error creating item:', e);
                                            const errorMsg = e?.response?.data?.error || e?.response?.data?.message || e?.message || 'Failed to create item';
                                            // Handle validation errors
                                            if (e?.response?.data?.error && typeof e.response.data.error === 'object') {
                                                const validationErrors = Object.values(e.response.data.error).flat().join(', ');
                                                setMessage(`Validation error: ${validationErrors}`);
                                            }
                                            else {
                                                setMessage(`Error: ${errorMsg}`);
                                            }
                                        }
                                        finally {
                                            setLoading(false);
                                        }
                                    }, disabled: loading || uploadingImages, children: loading ? 'Creating...' : 'Add Item' }) })] })] }), _jsxs(Card, { children: [_jsx("h2", { style: { marginTop: 0 }, children: "My Products" }), myProducts.length === 0 ? (_jsx("p", { className: "subtitle", children: "You haven't added any products yet. Add products above to start selling." })) : (_jsx("div", { className: "grid grid-3", style: { gap: 16, marginTop: 16 }, children: myProducts.map((item) => (_jsxs(Card, { style: {
                                cursor: 'pointer',
                                transition: 'transform 0.2s, box-shadow 0.2s',
                                position: 'relative',
                            }, onMouseEnter: (e) => {
                                e.currentTarget.style.transform = 'translateY(-2px)';
                                e.currentTarget.style.boxShadow = '0 4px 12px rgba(0,0,0,0.15)';
                            }, onMouseLeave: (e) => {
                                e.currentTarget.style.transform = 'translateY(0)';
                                e.currentTarget.style.boxShadow = '';
                            }, children: [_jsx("div", { onClick: () => openProductDetails(item), style: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 10, pointerEvents: 'auto', cursor: 'pointer' } }), _jsxs("div", { style: { position: 'relative', zIndex: 11, pointerEvents: 'none' }, children: [item.images && item.images.length > 0 && (_jsx("div", { style: { marginBottom: 12, position: 'relative' }, children: _jsxs("div", { style: { position: 'relative', width: '100%', height: 200, overflow: 'hidden', borderRadius: 8, backgroundColor: '#f5f5f5' }, children: [_jsx("img", { src: resolveAssetUrl(item.images[productImageIndices.get(item.id) || 0]), alt: item.title, style: { width: '100%', height: 200, objectFit: 'cover', display: 'block' }, onError: (e) => { e.target.style.display = 'none'; } }), item.images.length > 1 && (_jsx("div", { style: {
                                                            position: 'absolute',
                                                            bottom: 8,
                                                            left: '50%',
                                                            transform: 'translateX(-50%)',
                                                            display: 'flex',
                                                            gap: 6,
                                                            zIndex: 12,
                                                        }, children: item.images.map((_, index) => (_jsx("button", { onClick: (e) => {
                                                                e.stopPropagation();
                                                                const newIndices = new Map(productImageIndices);
                                                                newIndices.set(item.id, index);
                                                                setProductImageIndices(newIndices);
                                                            }, style: {
                                                                width: (productImageIndices.get(item.id) || 0) === index ? 20 : 8,
                                                                height: 8,
                                                                borderRadius: 4,
                                                                border: 'none',
                                                                background: (productImageIndices.get(item.id) || 0) === index ? 'white' : 'rgba(255, 255, 255, 0.5)',
                                                                cursor: 'pointer',
                                                                transition: 'all 0.2s',
                                                                padding: 0,
                                                                pointerEvents: 'auto',
                                                            } }, index))) })), item.images.length > 1 && (_jsxs("div", { style: {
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
                                                        }, children: [(productImageIndices.get(item.id) || 0) + 1, " / ", item.images.length] })), item.images.length > 1 && (_jsxs(_Fragment, { children: [(productImageIndices.get(item.id) || 0) > 0 && (_jsx("button", { onClick: (e) => {
                                                                    e.stopPropagation();
                                                                    const currentIndex = productImageIndices.get(item.id) || 0;
                                                                    const newIndices = new Map(productImageIndices);
                                                                    newIndices.set(item.id, currentIndex - 1);
                                                                    setProductImageIndices(newIndices);
                                                                }, style: {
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
                                                                }, onMouseEnter: (e) => {
                                                                    e.currentTarget.style.background = 'rgba(0, 0, 0, 0.7)';
                                                                }, onMouseLeave: (e) => {
                                                                    e.currentTarget.style.background = 'rgba(0, 0, 0, 0.5)';
                                                                }, children: "\u2039" })), (productImageIndices.get(item.id) || 0) < item.images.length - 1 && (_jsx("button", { onClick: (e) => {
                                                                    e.stopPropagation();
                                                                    const currentIndex = productImageIndices.get(item.id) || 0;
                                                                    const newIndices = new Map(productImageIndices);
                                                                    newIndices.set(item.id, currentIndex + 1);
                                                                    setProductImageIndices(newIndices);
                                                                }, style: {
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
                                                                }, onMouseEnter: (e) => {
                                                                    e.currentTarget.style.background = 'rgba(0, 0, 0, 0.7)';
                                                                }, onMouseLeave: (e) => {
                                                                    e.currentTarget.style.background = 'rgba(0, 0, 0, 0.5)';
                                                                }, children: "\u203A" }))] }))] }) })), _jsx("h3", { children: item.title }), _jsx("p", { className: "subtitle", children: item.category }), item.price !== null && item.price !== undefined && (_jsxs("p", { style: { marginTop: 8, fontSize: '1.1em', fontWeight: 'bold' }, children: (() => {
                                                                    // Show discount price as main if available, otherwise show regular price
                                                                    // discountPrice is the discounted/sale price (should be lower than price)
                                                                    const hasDiscount = item.discountPrice != null && item.discountPrice !== undefined && item.discountPrice > 0;
                                                                    const displayPrice = hasDiscount ? item.discountPrice : item.price;
                                                                    const originalPrice = hasDiscount ? item.price : null;
                                                                    return [
                                                                        "\u20B9", displayPrice,
                                                                        originalPrice && _jsxs("span", { style: { textDecoration: 'line-through', color: 'var(--muted)', marginLeft: 8, fontSize: '0.9em', fontWeight: 'normal' }, children: ["\u20B9", originalPrice] })
                                                                    ];
                                                                })() }))] }), _jsxs("div", { style: { marginTop: 12, display: 'flex', gap: 8, flexWrap: 'wrap', position: 'relative', zIndex: 12, pointerEvents: 'auto' }, children: [_jsx(Button, { variant: "secondary", onClick: (e) => {
                                                e.stopPropagation();
                                                openEditProduct(item);
                                            }, style: { padding: '6px 12px', fontSize: '0.9em' }, children: "Edit Details" }), _jsx(Button, { variant: "secondary", onClick: (e) => {
                                                e.stopPropagation();
                                                setRestockItemId(item.id);
                                                setRestockQuantity('');
                                            }, style: { padding: '6px 12px', fontSize: '0.9em' }, children: "Restock" }), _jsx(Button, { variant: "secondary", onClick: (e) => {
                                                e.stopPropagation();
                                                deleteItem(item.id);
                                            }, style: { padding: '6px 12px', fontSize: '0.9em', background: '#fee', color: '#c00', border: '1px solid #fcc' }, children: "Delete" })] })] }, item.id))) }))] }), message && (_jsx("div", { style: { padding: 12, background: (typeof message === 'string' && message.includes('Failed')) ? '#fee' : '#efe', borderRadius: 4 }, children: typeof message === 'string' ? message : JSON.stringify(message) })), _jsxs("div", { className: "row", style: { justifyContent: 'space-between', alignItems: 'center', marginTop: 16 }, children: [_jsx("h2", { style: { margin: 0 }, children: "Wholesale Products" }), _jsx(Button, { variant: "secondary", onClick: () => setShowFilters(!showFilters), children: showFilters ? 'Hide Filters' : 'Show Filters' })] }), showFilters && (_jsxs(Card, { children: [_jsx("h3", { style: { marginTop: 0 }, children: "Filter Products" }), _jsxs("div", { className: "grid", style: { gap: 12 }, children: [_jsxs("div", { className: "row", children: [_jsx(Input, { label: "Min Price (\u20B9)", type: "number", placeholder: "0", value: minPrice, onChange: (e) => setMinPrice(e.target.value === '' ? '' : Number(e.target.value)) }), _jsx(Input, { label: "Max Price (\u20B9)", type: "number", placeholder: "No limit", value: maxPrice, onChange: (e) => setMaxPrice(e.target.value === '' ? '' : Number(e.target.value)) }), _jsx(Input, { label: "Min Stock Quantity", type: "number", placeholder: "0", value: minStock, onChange: (e) => setMinStock(e.target.value === '' ? '' : Number(e.target.value)) })] }), _jsxs("div", { className: "row", style: { alignItems: 'center' }, children: [_jsxs("label", { style: { display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }, children: [_jsx("input", { type: "checkbox", checked: includeOutOfStock, onChange: (e) => setIncludeOutOfStock(e.target.checked) }), _jsx("span", { children: "Include out of stock items" })] }), _jsx(Button, { variant: "secondary", onClick: () => {
                                            setMinPrice('');
                                            setMaxPrice('');
                                            setMinStock('');
                                            setIncludeOutOfStock(true);
                                        }, children: "Clear Filters" })] }), _jsxs("p", { className: "subtitle", style: { margin: 0 }, children: ["Showing ", filteredItems.length, " of ", items.length, " products"] })] })] })), loading && _jsx("p", { children: "Loading..." }), filteredItems.length === 0 && !loading && (_jsx("p", { className: "subtitle", children: items.length === 0
                    ? 'No wholesale products available at the moment.'
                    : 'No products match your filters. Try adjusting your criteria.' })), _jsx("div", { className: "grid grid-3", style: { gap: 16 }, children: filteredItems.map((item) => {
                    const bulkTiers = item.bulkDiscounts?.sort((a, b) => a.minQty - b.minQty) || [];
                    // Show discount price as main price if available, otherwise show regular price
                    // discountPrice is the discounted/sale price (should be lower than price)
                    const hasDiscount = item.discountPrice != null && item.discountPrice !== undefined && item.discountPrice > 0;
                    const displayPrice = hasDiscount ? item.discountPrice : item.price;
                    const originalPrice = hasDiscount ? item.price : null;
                    return (_jsxs(Card, { style: {
                            cursor: 'pointer',
                            transition: 'transform 0.2s, box-shadow 0.2s',
                            position: 'relative',
                        }, onMouseEnter: (e) => {
                            e.currentTarget.style.transform = 'translateY(-2px)';
                            e.currentTarget.style.boxShadow = '0 4px 12px rgba(0,0,0,0.15)';
                        }, onMouseLeave: (e) => {
                            e.currentTarget.style.transform = 'translateY(0)';
                            e.currentTarget.style.boxShadow = '';
                        }, children: [_jsx("div", { onClick: () => openProductDetails(item), style: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 10, pointerEvents: 'auto', cursor: 'pointer' } }), _jsxs("div", { style: { position: 'relative', zIndex: 11, pointerEvents: 'none' }, children: [item.images && item.images.length > 0 && (_jsx("div", { style: { marginBottom: 12 }, children: _jsx("img", { src: resolveAssetUrl(item.images[0]), alt: item.title, style: { width: '100%', height: 200, objectFit: 'cover', borderRadius: 8 }, onError: (e) => { e.target.style.display = 'none'; } }) })), _jsx("h3", { children: item.title }), _jsx("p", { className: "subtitle", children: item.category }), item.price !== null && item.price !== undefined && (_jsxs("p", { style: { marginTop: 8, fontSize: '1.1em', fontWeight: 'bold' }, children: ["\u20B9", displayPrice, originalPrice && _jsxs("span", { style: { textDecoration: 'line-through', color: 'var(--muted)', marginLeft: 8, fontSize: '0.9em', fontWeight: 'normal' }, children: ["\u20B9", originalPrice] })] }))] }), _jsx("div", { style: { marginTop: 8 } })] }, item.id));
                }) }), showQuoteModal && selectedItem && (_jsx("div", { style: {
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
                }, children: _jsxs(Card, { style: { maxWidth: 500, width: '90%', maxHeight: '90vh', overflow: 'auto' }, children: [_jsx("h2", { children: "Request Custom Quote" }), _jsxs("div", { className: "grid", style: { gap: 12 }, children: [_jsxs("p", { children: [_jsx("strong", { children: "Item:" }), " ", selectedItem.title] }), _jsx(Input, { label: "Requested Quantity", type: "number", value: quoteQty || '', onChange: (e) => setQuoteQty(Number(e.target.value)) }), _jsx(Input, { label: "Your Proposed Price (optional)", type: "number", placeholder: "Leave empty for best price", value: quotePrice || '', onChange: (e) => setQuotePrice(Number(e.target.value)) }), _jsx("textarea", { placeholder: "Additional message (optional)", value: quoteMessage, onChange: (e) => setQuoteMessage(e.target.value), style: { padding: 8, minHeight: 100, fontFamily: 'inherit' } }), _jsxs("div", { className: "row", children: [_jsx(Button, { onClick: requestQuote, children: "Send Quote Request" }), _jsx(Button, { variant: "secondary", onClick: () => {
                                                setShowQuoteModal(false);
                                                setSelectedItem(null);
                                            }, children: "Cancel" })] })] })] }) })), showContactModal && selectedItem && (_jsx("div", { style: {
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
                }, children: _jsxs(Card, { style: { maxWidth: 500, width: '90%', maxHeight: '90vh', overflow: 'auto' }, children: [_jsx("h2", { children: "Contact Wholesaler" }), _jsxs("div", { className: "grid", style: { gap: 12 }, children: [_jsxs("p", { children: [_jsx("strong", { children: "Item:" }), " ", selectedItem.title] }), _jsx(Input, { label: "Subject", placeholder: "e.g., Large order inquiry", value: contactSubject, onChange: (e) => setContactSubject(e.target.value) }), _jsxs("label", { className: "field", children: [_jsx("span", { className: "label", children: "Message" }), _jsx("textarea", { placeholder: "Your message to the wholesaler...", value: contactMessage, onChange: (e) => setContactMessage(e.target.value), className: "input", style: { padding: 8, minHeight: 150, fontFamily: 'inherit', resize: 'vertical' } })] }), _jsxs("div", { className: "row", children: [_jsx(Button, { onClick: contactWholesaler, children: "Send Message" }), _jsx(Button, { variant: "secondary", onClick: () => {
                                                setShowContactModal(false);
                                                setSelectedItem(null);
                                            }, children: "Cancel" })] })] })] }) })), showBuyNowModal && selectedItem && (_jsx("div", { style: {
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
                }, onClick: () => !processingPayment && setShowBuyNowModal(false), children: _jsxs(Card, { style: {
                        maxWidth: 600,
                        width: '90%',
                        maxHeight: '90vh',
                        overflow: 'auto',
                    }, onClick: (e) => e.stopPropagation(), children: [_jsxs("h2", { style: { marginTop: 0 }, children: ["Buy Now - ", selectedItem.title] }), _jsxs("div", { style: { marginBottom: 20 }, children: [_jsx("strong", { style: { display: 'block', marginBottom: 8 }, children: "Quantity:" }), _jsxs("div", { style: { display: 'flex', alignItems: 'center', gap: 12 }, children: [_jsx("input", { type: "text", value: buyNowQty || '', onChange: (e) => {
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
                                            }, onBlur: (e) => {
                                                const numValue = parseInt(e.target.value) || 0;
                                                if (numValue > 0) {
                                                    const val = Math.max(selectedItem.moq || 1, Math.min(selectedItem.stockQty, numValue));
                                                    setBuyNowQty(val);
                                                }
                                            }, disabled: processingPayment, placeholder: `Min: ${selectedItem.moq || 1}`, style: {
                                                width: 100,
                                                padding: '8px',
                                                border: '1px solid var(--border)',
                                                borderRadius: '4px',
                                                fontFamily: 'inherit',
                                                fontSize: 'inherit'
                                            } }), _jsxs("span", { className: "subtitle", style: { fontSize: '0.9em' }, children: ["Available: ", selectedItem.stockQty, " units"] })] }), selectedItem.moq && selectedItem.moq > 1 && (_jsxs("div", { style: {
                                        marginTop: 8,
                                        padding: 8,
                                        backgroundColor: buyNowQty < selectedItem.moq ? '#fef3c7' : '#d1fae5',
                                        borderRadius: 4,
                                        border: `1px solid ${buyNowQty < selectedItem.moq ? '#f59e0b' : '#10b981'}`
                                    }, children: [_jsxs("strong", { style: { color: buyNowQty < selectedItem.moq ? '#f59e0b' : '#10b981' }, children: [buyNowQty < selectedItem.moq ? '⚠️' : '✓', " Minimum Order Quantity (MOQ): ", selectedItem.moq, " units"] }), buyNowQty < selectedItem.moq && (_jsxs("p", { style: { margin: '4px 0 0 0', fontSize: '0.85em', color: '#92400e' }, children: ["Please increase quantity to at least ", selectedItem.moq, " units to proceed."] }))] })), buyNowQty >= (selectedItem.moq || 1) && (_jsxs("div", { style: { marginTop: 8, fontSize: '0.9em', color: '#666' }, children: ["Price: \u20B9", calculatePrice(selectedItem, buyNowQty).toFixed(2), "/unit \u00D7 ", buyNowQty, " = \u20B9", (calculatePrice(selectedItem, buyNowQty) * buyNowQty).toFixed(2)] }))] }), _jsxs("div", { style: { marginBottom: 20 }, children: [_jsx("strong", { style: { display: 'block', marginBottom: 8 }, children: "Payment Method:" }), _jsxs("div", { style: { display: 'flex', gap: 12 }, children: [_jsxs("label", { style: { display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }, children: [_jsx("input", { type: "radio", name: "paymentMethod", value: "cod", checked: paymentMethod === 'cod', onChange: (e) => setPaymentMethod(e.target.value), disabled: processingPayment }), _jsx("span", { children: "Cash on Delivery (COD)" })] }), _jsxs("label", { style: { display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }, children: [_jsx("input", { type: "radio", name: "paymentMethod", value: "online", checked: paymentMethod === 'online', onChange: (e) => setPaymentMethod(e.target.value), disabled: processingPayment }), _jsx("span", { children: "Online Payment" })] })] })] }), paymentMethod === 'online' && (_jsxs("div", { style: {
                                marginBottom: 20,
                                padding: 12,
                                backgroundColor: '#f0f9ff',
                                borderRadius: 8,
                                border: '1px solid #3b82f6'
                            }, children: [_jsx("strong", { style: { display: 'block', marginBottom: 4 }, children: "\uD83D\uDCB3 Online Payment" }), _jsx("p", { className: "subtitle", style: { margin: 0, fontSize: '0.9em' }, children: "You will be redirected to the payment gateway after placing the order. Payment verification will be required in your orders page." })] })), _jsxs("div", { style: { marginBottom: 20 }, children: [_jsx("strong", { style: { display: 'block', marginBottom: 8 }, children: "Delivery Address *" }), savedAddresses.length > 0 && (_jsxs("div", { style: { marginBottom: 12 }, children: [_jsx("label", { style: { display: 'block', marginBottom: 8, fontWeight: 500 }, children: "Select Saved Address:" }), _jsxs("select", { value: useNewAddress ? 'new' : (selectedAddressId || ''), onChange: (e) => {
                                                if (e.target.value === 'new') {
                                                    setUseNewAddress(true);
                                                    setSelectedAddressId(null);
                                                    setDeliveryAddress({ street: '', city: '', state: '', zipCode: '', country: 'India' });
                                                }
                                                else {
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
                                            }, disabled: processingPayment, style: { width: '100%', padding: '8px', borderRadius: 4, border: '1px solid #ddd' }, children: [savedAddresses.map(addr => (_jsxs("option", { value: addr.id, children: [addr.label ? `${addr.label} - ` : '', addr.street, ", ", addr.city, ", ", addr.state, " ", addr.zipCode] }, addr.id))), _jsx("option", { value: "new", children: "+ Add New Address" })] })] })), _jsxs("div", { style: { display: 'flex', flexDirection: 'column', gap: 8 }, children: [_jsx(Input, { label: "Street Address *", placeholder: "Street Address", value: deliveryAddress.street, onChange: (e) => setDeliveryAddress({ ...deliveryAddress, street: e.target.value }), disabled: processingPayment || (!useNewAddress && selectedAddressId !== null), required: true }), _jsxs("div", { className: "row", children: [_jsx(Input, { label: "City *", placeholder: "City", value: deliveryAddress.city, onChange: (e) => setDeliveryAddress({ ...deliveryAddress, city: e.target.value }), disabled: processingPayment || (!useNewAddress && selectedAddressId !== null), required: true }), _jsx(Input, { label: "State *", placeholder: "State", value: deliveryAddress.state, onChange: (e) => setDeliveryAddress({ ...deliveryAddress, state: e.target.value }), disabled: processingPayment || (!useNewAddress && selectedAddressId !== null), required: true })] }), _jsxs("div", { className: "row", children: [_jsx(Input, { label: "Zip Code *", placeholder: "Zip Code", value: deliveryAddress.zipCode, onChange: (e) => setDeliveryAddress({ ...deliveryAddress, zipCode: e.target.value }), disabled: processingPayment || (!useNewAddress && selectedAddressId !== null), required: true }), _jsx(Input, { label: "Country", placeholder: "Country", value: deliveryAddress.country || 'India', onChange: (e) => setDeliveryAddress({ ...deliveryAddress, country: e.target.value }), disabled: processingPayment || (!useNewAddress && selectedAddressId !== null) })] }), _jsx(Input, { label: "Address Label (optional)", placeholder: "e.g., Home, Office, Warehouse", value: deliveryAddress.label || '', onChange: (e) => setDeliveryAddress({ ...deliveryAddress, label: e.target.value }), disabled: processingPayment || (!useNewAddress && selectedAddressId !== null) })] })] }), _jsxs("div", { style: {
                                marginBottom: 20,
                                padding: 12,
                                backgroundColor: '#f9fafb',
                                borderRadius: 8
                            }, children: [_jsx("strong", { style: { display: 'block', marginBottom: 8 }, children: "Order Summary:" }), _jsxs("div", { style: { display: 'flex', justifyContent: 'space-between', marginTop: 4 }, children: [_jsx("span", { children: "Quantity:" }), _jsxs("strong", { children: [buyNowQty, " units"] })] }), _jsxs("div", { style: { display: 'flex', justifyContent: 'space-between', marginTop: 4 }, children: [_jsx("span", { children: "Unit Price:" }), _jsxs("strong", { children: ["\u20B9", calculatePrice(selectedItem, buyNowQty).toFixed(2)] })] }), _jsxs("div", { style: { display: 'flex', justifyContent: 'space-between', marginTop: 4, paddingTop: 8, borderTop: '1px solid #ddd' }, children: [_jsx("span", { children: "Total:" }), _jsxs("strong", { children: ["\u20B9", (calculatePrice(selectedItem, buyNowQty) * buyNowQty).toFixed(2)] })] }), _jsxs("div", { style: { display: 'flex', justifyContent: 'space-between', marginTop: 4 }, children: [_jsx("span", { children: "Payment Method:" }), _jsx("strong", { children: paymentMethod === 'cod' ? 'Cash on Delivery' : 'Online Payment' })] })] }), _jsxs("div", { style: { display: 'flex', gap: 8, justifyContent: 'flex-end' }, children: [_jsx(Button, { variant: "secondary", onClick: () => setShowBuyNowModal(false), disabled: processingPayment, children: "Cancel" }), _jsx(Button, { onClick: buyNowCheckout, disabled: processingPayment || buyNowQty < (selectedItem.moq || 1) || buyNowQty > selectedItem.stockQty || !deliveryAddress.street || !deliveryAddress.city || !deliveryAddress.state || !deliveryAddress.zipCode, children: processingPayment ? 'Processing...' : paymentMethod === 'online' ? 'Pay Now' : 'Place Order' })] })] }) })), editingProduct && (_jsx("div", { style: {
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
                }, children: _jsxs(Card, { style: { maxWidth: 520, width: '90%', maxHeight: '90vh', overflowY: 'auto' }, children: [_jsx("h2", { style: { marginTop: 0 }, children: "Edit Product Details" }), _jsxs("div", { className: "grid", style: { gap: 12 }, children: [_jsxs("div", { className: "row", children: [_jsx(Input, { label: "Title", value: editTitle, onChange: (e) => setEditTitle(e.target.value) }), _jsx(Input, { label: "Category", value: editCategory, onChange: (e) => setEditCategory(e.target.value) })] }), _jsxs("div", { className: "row", children: [_jsxs("label", { className: "field", children: [_jsx("span", { className: "label", children: "Price" }), _jsx("input", { type: "text", value: editPrice || '', onChange: (e) => {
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
                                                        }
                                                        else {
                                                            setEditPrice('');
                                                        }
                                                    }, onBlur: (e) => {
                                                        const numValue = parseFloat(e.target.value);
                                                        if (!isNaN(numValue) && numValue > 0) {
                                                            setEditPrice(numValue);
                                                        }
                                                        else {
                                                            setEditPrice('');
                                                        }
                                                    }, className: "input" })] }), _jsxs("label", { className: "field", children: [_jsx("span", { className: "label", children: "Discounted Price" }), _jsx("input", { type: "text", value: editDiscountPrice || '', placeholder: "Leave empty to remove", onChange: (e) => {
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
                                                        }
                                                        else {
                                                            setEditDiscountPrice('');
                                                        }
                                                    }, onBlur: (e) => {
                                                        const numValue = parseFloat(e.target.value);
                                                        if (!isNaN(numValue) && numValue > 0) {
                                                            setEditDiscountPrice(numValue);
                                                        }
                                                        else {
                                                            setEditDiscountPrice('');
                                                        }
                                                    }, className: "input" })] })] }), _jsxs("div", { className: "row", children: [_jsxs("label", { className: "field", children: [_jsx("span", { className: "label", children: "Stock Qty" }), _jsx("input", { type: "text", value: editStock || '', onChange: (e) => {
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
                                                    }, onBlur: (e) => {
                                                        const numValue = parseInt(e.target.value);
                                                        if (!isNaN(numValue) && numValue >= 0) {
                                                            setEditStock(numValue);
                                                        }
                                                        else {
                                                            setEditStock('');
                                                        }
                                                    }, className: "input" })] }), _jsxs("label", { className: "field", children: [_jsx("span", { className: "label", children: "MOQ" }), _jsx("input", { type: "text", value: editMoq || '', onChange: (e) => {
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
                                                    }, onBlur: (e) => {
                                                        const numValue = parseInt(e.target.value);
                                                        if (!isNaN(numValue) && numValue > 0) {
                                                            setEditMoq(numValue);
                                                        }
                                                        else {
                                                            setEditMoq('');
                                                        }
                                                    }, className: "input" })] })] }), _jsxs("div", { children: [_jsx("label", { className: "label", style: { display: 'block', marginBottom: 8 }, children: "Description" }), _jsx("textarea", { value: editDescription, onChange: (e) => setEditDescription(e.target.value), className: "input", style: { minHeight: 120, resize: 'vertical' } })] }), _jsxs("div", { style: { display: 'flex', gap: 8, justifyContent: 'flex-end' }, children: [_jsx(Button, { variant: "secondary", onClick: closeEditProduct, disabled: updatingProduct, children: "Cancel" }), _jsx(Button, { onClick: handleUpdateProduct, disabled: updatingProduct, children: updatingProduct ? 'Saving...' : 'Save Changes' })] })] })] }) })), selectedProduct && (_jsx("div", { style: {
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
                }, onClick: closeProductDetails, children: _jsxs(Card, { style: {
                        maxWidth: 900,
                        width: '100%',
                        maxHeight: '90vh',
                        overflowY: 'auto',
                        position: 'relative',
                    }, onClick: (e) => e.stopPropagation(), children: [_jsx("button", { onClick: closeProductDetails, style: {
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
                            }, onMouseEnter: (e) => {
                                e.currentTarget.style.background = 'rgba(0,0,0,0.1)';
                            }, onMouseLeave: (e) => {
                                e.currentTarget.style.background = 'transparent';
                            }, children: "\u00D7" }), _jsxs("div", { style: { display: 'flex', gap: 24, flexWrap: 'wrap' }, children: [_jsx("div", { style: { flex: '1 1 300px', minWidth: 300, position: 'relative' }, children: selectedProduct.images && selectedProduct.images.length > 0 ? (_jsxs("div", { style: {
                                            position: 'relative',
                                            width: '100%',
                                            backgroundColor: '#f5f5f5',
                                            borderRadius: 8,
                                            overflow: 'hidden',
                                        }, onTouchStart: onTouchStart, onTouchMove: onTouchMove, onTouchEnd: onTouchEnd, children: [_jsx("img", { src: resolveAssetUrl(selectedProduct.images[currentImageIndex]), alt: `${selectedProduct.title} - Image ${currentImageIndex + 1}`, style: {
                                                    width: '100%',
                                                    maxHeight: 500,
                                                    objectFit: 'contain',
                                                    display: 'block',
                                                }, onError: (e) => {
                                                    e.target.style.display = 'none';
                                                } }), selectedProduct.images.length > 1 && (_jsxs(_Fragment, { children: [currentImageIndex > 0 && (_jsx("button", { onClick: goToPreviousImage, style: {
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
                                                        }, onMouseEnter: (e) => {
                                                            e.currentTarget.style.background = 'rgba(0, 0, 0, 0.7)';
                                                        }, onMouseLeave: (e) => {
                                                            e.currentTarget.style.background = 'rgba(0, 0, 0, 0.5)';
                                                        }, children: "\u2039" })), currentImageIndex < selectedProduct.images.length - 1 && (_jsx("button", { onClick: goToNextImage, style: {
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
                                                        }, onMouseEnter: (e) => {
                                                            e.currentTarget.style.background = 'rgba(0, 0, 0, 0.7)';
                                                        }, onMouseLeave: (e) => {
                                                            e.currentTarget.style.background = 'rgba(0, 0, 0, 0.5)';
                                                        }, children: "\u203A" })), _jsx("div", { style: {
                                                            position: 'absolute',
                                                            bottom: 10,
                                                            left: '50%',
                                                            transform: 'translateX(-50%)',
                                                            display: 'flex',
                                                            gap: 8,
                                                            zIndex: 10,
                                                        }, children: selectedProduct.images.map((_, index) => (_jsx("button", { onClick: () => setCurrentImageIndex(index), style: {
                                                                width: currentImageIndex === index ? 24 : 8,
                                                                height: 8,
                                                                borderRadius: 4,
                                                                border: 'none',
                                                                background: currentImageIndex === index ? 'white' : 'rgba(255, 255, 255, 0.5)',
                                                                cursor: 'pointer',
                                                                transition: 'all 0.2s',
                                                                padding: 0,
                                                            } }, index))) }), _jsxs("div", { style: {
                                                            position: 'absolute',
                                                            top: 10,
                                                            right: 10,
                                                            background: 'rgba(0, 0, 0, 0.5)',
                                                            color: 'white',
                                                            padding: '4px 12px',
                                                            borderRadius: 12,
                                                            fontSize: '0.85em',
                                                            zIndex: 10,
                                                        }, children: [currentImageIndex + 1, " / ", selectedProduct.images.length] })] }))] })) : (_jsx("div", { style: {
                                            width: '100%',
                                            height: 400,
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            backgroundColor: '#f5f5f5',
                                            borderRadius: 8,
                                            color: 'var(--muted)',
                                        }, children: "No Image Available" })) }), _jsxs("div", { style: { flex: '1 1 400px', minWidth: 300 }, children: [_jsx("h1", { style: { marginTop: 0, marginBottom: 8 }, children: selectedProduct.title }), _jsx("p", { className: "subtitle", style: { marginBottom: 16, fontSize: '1.1em' }, children: selectedProduct.category }), _jsx("div", { style: { marginBottom: 16 }, children: selectedProduct.price !== null && selectedProduct.price !== undefined && (_jsxs("div", { style: { display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap'                                                         }, children: (() => {
                                                            // Show discount price as main if available, otherwise show regular price
                                                            // discountPrice is the discounted/sale price (should be lower than price)
                                                            const hasDiscount = selectedProduct.discountPrice != null && selectedProduct.discountPrice !== undefined && selectedProduct.discountPrice > 0;
                                                            const displayPrice = hasDiscount ? selectedProduct.discountPrice : selectedProduct.price;
                                                            const originalPrice = hasDiscount ? selectedProduct.price : null;
                                                            return [
                                                                _jsxs("span", { style: { fontSize: '1.8em', fontWeight: 'bold', color: 'var(--primary)' }, children: ["\u20B9", displayPrice] }),
                                                                originalPrice && _jsxs("span", { style: {
                                                                    fontSize: '1.3em',
                                                                    textDecoration: 'line-through',
                                                                    color: 'var(--muted)'
                                                                }, children: ["\u20B9", originalPrice] }),
                                                                _jsx("span", { className: "subtitle", children: "per unit" })
                                                            ];
                                                        })() })) }), selectedProduct.description && (_jsxs("div", { style: { marginBottom: 24 }, children: [_jsx("h3", { style: { marginBottom: 8 }, children: "Description" }), _jsx("p", { style: { lineHeight: 1.6, color: 'var(--text)', whiteSpace: 'pre-wrap' }, children: selectedProduct.description })] })), _jsxs("div", { style: { marginBottom: 24, padding: 16, backgroundColor: '#f9f9f9', borderRadius: 8 }, children: [_jsxs("p", { style: { margin: '4px 0' }, children: [_jsx("strong", { children: "MOQ:" }), " ", selectedProduct.moq, " units"] }), _jsxs("p", { style: { margin: '4px 0' }, children: [_jsx("strong", { children: "Stock:" }), " ", selectedProduct.stockQty, " units"] }), selectedProduct.bulkDiscounts && selectedProduct.bulkDiscounts.length > 0 && (_jsxs("div", { style: { marginTop: 8 }, children: [_jsx("strong", { children: "Bulk Discounts:" }), selectedProduct.bulkDiscounts
                                                            .sort((a, b) => a.minQty - b.minQty)
                                                            .map((tier, idx) => (_jsxs("div", { style: { marginLeft: 16, color: '#666', marginTop: 4 }, children: [tier.minQty, "+ units: \u20B9", tier.pricePerUnit, "/unit"] }, idx)))] }))] }), selectedProduct.isWholesale && (_jsxs("div", { style: { marginBottom: 24, padding: 16, backgroundColor: '#f3f4f6', borderRadius: 8 }, children: [_jsx("h3", { style: { marginTop: 0, marginBottom: 12 }, children: "Wholesale Actions" }), _jsxs("div", { style: { display: 'flex', flexDirection: 'column', gap: 12 }, children: [_jsxs("label", { className: "label", style: { display: 'block', marginBottom: 8 }, children: ["Order Quantity (MOQ: ", selectedProduct.moq, ")"] }), _jsx("input", { type: "text", placeholder: `${selectedProduct.moq} units minimum`, value: orderQty || '', onChange: (e) => {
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
                                                            }, onBlur: (e) => {
                                                                // Ensure value is within bounds when user leaves the field
                                                                const numValue = parseInt(e.target.value) || 0;
                                                                if (numValue > 0) {
                                                                    const val = Math.max(selectedProduct.moq || 1, Math.min(selectedProduct.stockQty, numValue));
                                                                    setOrderQty(val);
                                                                }
                                                            }, style: {
                                                                width: '100%',
                                                                padding: '8px',
                                                                border: '1px solid var(--border)',
                                                                borderRadius: '4px',
                                                                fontFamily: 'inherit',
                                                                fontSize: 'inherit'
                                                            } }), orderQty > 0 && (_jsx("div", { style: { fontSize: '0.9em', color: orderQty < (selectedProduct.moq || 1) ? '#b45309' : '#374151' }, children: orderQty < (selectedProduct.moq || 1)
                                                                ? `⚠️ Quantity must be at least ${selectedProduct.moq} units`
                                                                : `Price: ₹${calculatePrice(selectedProduct, orderQty).toFixed(2)}/unit × ${orderQty} = ₹${(calculatePrice(selectedProduct, orderQty) * orderQty).toFixed(2)}` })), _jsxs("div", { className: "row", style: { gap: 8, flexWrap: 'wrap' }, children: [_jsx(Button, { onClick: () => {
                                                                        if (!selectedProduct)
                                                                            return;
                                                                        setSelectedItem(selectedProduct);
                                                                        addToCart(selectedProduct, orderQty);
                                                                    }, disabled: selectedProduct.stockQty === 0 ||
                                                                        !orderQty ||
                                                                        orderQty < (selectedProduct.moq || 1) ||
                                                                        orderQty > selectedProduct.stockQty, style: { flex: 1 }, children: "Add to Cart" }), _jsx(Button, { onClick: () => openBuyNow(selectedProduct), disabled: selectedProduct.stockQty === 0 ||
                                                                        !!(selectedProduct.moq && selectedProduct.moq > selectedProduct.stockQty), style: { flex: 1 }, children: "Buy Now" }), _jsx(Button, { variant: "secondary", onClick: () => {
                                                                        setSelectedItem(selectedProduct);
                                                                        setQuoteQty(selectedProduct.moq || 1);
                                                                        setShowQuoteModal(true);
                                                                    }, style: { flex: 1 }, children: "Request Quote" }), _jsx(Button, { variant: "secondary", onClick: () => {
                                                                        setSelectedItem(selectedProduct);
                                                                        setShowContactModal(true);
                                                                    }, style: { flex: 1 }, children: "Contact" })] })] })] }))] })] }), _jsxs("div", { style: { marginTop: 32, borderTop: '1px solid var(--border)', paddingTop: 24 }, children: [_jsx("h2", { style: { marginTop: 0, marginBottom: 16 }, children: "Reviews" }), loadingReviews ? (_jsx("p", { className: "subtitle", children: "Loading reviews..." })) : productReviews && productReviews.totalReviews > 0 ? (_jsxs(_Fragment, { children: [_jsx("div", { style: {
                                                display: 'flex',
                                                gap: 16,
                                                alignItems: 'center',
                                                marginBottom: 24,
                                                padding: 16,
                                                backgroundColor: '#fff7ed',
                                                borderRadius: 8,
                                            }, children: _jsxs("div", { style: { textAlign: 'center' }, children: [_jsx("div", { style: { fontSize: '2.5em', fontWeight: 'bold', color: '#fbbf24' }, children: productReviews.averageRating.toFixed(1) }), _jsxs("div", { style: { fontSize: '1.2em', color: '#fbbf24', marginTop: 4 }, children: ['★'.repeat(Math.round(productReviews.averageRating)), '☆'.repeat(5 - Math.round(productReviews.averageRating))] }), _jsxs("p", { className: "subtitle", style: { marginTop: 8, marginBottom: 0 }, children: [productReviews.totalReviews, " ", productReviews.totalReviews === 1 ? 'review' : 'reviews'] })] }) }), _jsx("div", { style: { display: 'flex', flexDirection: 'column', gap: 16 }, children: productReviews.feedbacks.map((review) => (_jsxs(Card, { style: { padding: 16 }, children: [_jsxs("div", { style: { display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }, children: [_jsxs("div", { style: { fontSize: '1.2em', color: '#fbbf24' }, children: ['★'.repeat(review.rating), '☆'.repeat(5 - review.rating)] }), _jsx("strong", { children: review.userName || 'Anonymous' }), _jsx("span", { className: "subtitle", style: { fontSize: '0.85em' }, children: new Date(review.createdAt).toLocaleDateString() })] }), review.comment && (_jsx("p", { style: { margin: 0, lineHeight: 1.6 }, children: review.comment })), !review.comment && (_jsx("p", { className: "subtitle", style: { fontStyle: 'italic', margin: 0 }, children: "No comment provided" }))] }, review.id))) })] })) : (_jsx("p", { className: "subtitle", children: "No reviews yet. Be the first to review this product!" }))] })] }) })), restockItemId && (_jsx("div", { style: {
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
                }, children: _jsxs(Card, { style: { maxWidth: 400, width: '90%' }, children: [_jsx("h2", { style: { marginTop: 0 }, children: "Restock Item" }), _jsxs("div", { className: "grid", style: { gap: 12 }, children: [_jsx("p", { className: "subtitle", children: "Enter the quantity to add to the current stock" }), _jsx(Input, { label: "Quantity to Add", type: "number", placeholder: "Enter quantity", value: restockQuantity, onChange: (e) => setRestockQuantity(e.target.value === '' ? '' : Number(e.target.value)), min: "1" }), restockItemId && myProducts.find(i => i.id === restockItemId) && (_jsxs("p", { style: { fontSize: '0.9em', color: 'var(--muted)' }, children: ["Current stock: ", myProducts.find(i => i.id === restockItemId)?.stockQty || 0, " units"] })), _jsxs("div", { style: { display: 'flex', gap: 8, justifyContent: 'flex-end' }, children: [_jsx(Button, { variant: "secondary", onClick: () => {
                                                setRestockItemId(null);
                                                setRestockQuantity('');
                                            }, disabled: restocking, children: "Cancel" }), _jsx(Button, { onClick: handleRestock, disabled: restocking || restockQuantity === '' || Number(restockQuantity) <= 0, children: restocking ? 'Restocking...' : 'Add Stock' })] })] })] }) }))] }));
}
