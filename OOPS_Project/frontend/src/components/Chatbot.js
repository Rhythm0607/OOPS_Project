import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useState, useRef, useEffect } from 'react';
import { Button } from './Button';
const faqs = [
    {
        question: "What is MOQ?",
        answer: "MOQ stands for Minimum Order Quantity. It's the minimum number of units you must purchase from a wholesaler. For example, if a product has an MOQ of 10, you need to order at least 10 units.",
        category: "General"
    },
    {
        question: "How do I place an order?",
        answer: "You can place an order by: 1) Adding items to your cart and proceeding to checkout, or 2) Using the 'Buy Now' button for immediate purchase. Make sure the quantity meets the MOQ requirements for wholesale products.",
        category: "Orders"
    },
    {
        question: "What payment methods are accepted?",
        answer: "We accept two payment methods: 1) Cash on Delivery (COD) - Pay when you receive your order, 2) Online Payment - Pay securely through our payment gateway. You'll be redirected to complete online payments.",
        category: "Payment"
    },
    {
        question: "How do I track my order?",
        answer: "Once your order is shipped, you'll receive a tracking number. You can view your order status and tracking information in the 'Orders' page. The order status will update from 'placed' → 'confirmed' → 'shipped' → 'delivered'.",
        category: "Orders"
    },
    {
        question: "Can I cancel my order?",
        answer: "Yes, you can cancel your order as long as it hasn't been delivered. Go to your Orders page and click 'Cancel Order' on orders that are still in 'placed' or 'confirmed' status.",
        category: "Orders"
    },
    {
        question: "What if I receive a damaged product?",
        answer: "You can request a replacement within 7 days of delivery. Go to your Orders page, find the delivered order, and click 'Request Replacement'. Select the items you want to replace and provide a reason.",
        category: "Returns"
    },
    {
        question: "How do bulk discounts work?",
        answer: "Bulk discounts are tiered pricing offered by wholesalers. When you order larger quantities, you get a better price per unit. For example, ordering 50+ units might give you a lower price than ordering 10 units. Check the product details for specific bulk discount tiers.",
        category: "Pricing"
    },
    {
        question: "What's the difference between retailer and wholesaler products?",
        answer: "Retailer products are sold directly to customers with no MOQ requirements. Wholesaler products are bulk items with MOQ requirements, typically offering better prices for larger quantities. Retailers often buy from wholesalers to resell.",
        category: "General"
    },
    {
        question: "How do I contact a seller?",
        answer: "You can contact sellers by: 1) Using the 'Contact' button on product details pages, 2) Requesting a custom quote for bulk orders, or 3) Checking the seller's contact information if available on their profile.",
        category: "Contact"
    },
    {
        question: "Can I save my delivery addresses?",
        answer: "Yes! When placing an order, you can save multiple delivery addresses. Saved addresses will appear in a dropdown for quick selection during checkout. You can manage your addresses in your Account settings.",
        category: "Account"
    },
    {
        question: "What happens if I don't meet the MOQ?",
        answer: "If your order quantity is below the MOQ, you won't be able to add the item to cart or complete the purchase. The system will show a warning and require you to increase the quantity to at least the MOQ amount.",
        category: "Orders"
    },
    {
        question: "How do I leave a product review?",
        answer: "After your order is delivered, you can leave a review. Go to your Orders page, find the delivered order, and click 'Leave Review' next to the product. You can rate from 1-5 stars and add a comment.",
        category: "Reviews"
    }
];
export function Chatbot() {
    const [isOpen, setIsOpen] = useState(false);
    const [messages, setMessages] = useState([
        {
            id: 1,
            text: "Hello! I'm your shopping assistant. How can I help you today? You can ask me questions or select from the FAQs below.",
            isUser: false,
            timestamp: new Date()
        }
    ]);
    const [inputValue, setInputValue] = useState('');
    const messagesEndRef = useRef(null);
    const inputRef = useRef(null);
    useEffect(() => {
        if (isOpen && messagesEndRef.current) {
            messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
        }
    }, [messages, isOpen]);
    useEffect(() => {
        if (isOpen && inputRef.current) {
            inputRef.current.focus();
        }
    }, [isOpen]);
    const findAnswer = (query) => {
        const lowerQuery = query.toLowerCase();
        // Direct match
        for (const faq of faqs) {
            if (faq.question.toLowerCase().includes(lowerQuery) || lowerQuery.includes(faq.question.toLowerCase().split(' ')[0])) {
                return faq.answer;
            }
        }
        // Keyword matching
        const keywords = {
            'moq': faqs.find(f => f.question.includes('MOQ'))?.answer || '',
            'order': faqs.find(f => f.category === 'Orders')?.answer || '',
            'payment': faqs.find(f => f.category === 'Payment')?.answer || '',
            'cancel': faqs.find(f => f.question.includes('cancel'))?.answer || '',
            'damaged': faqs.find(f => f.question.includes('damaged'))?.answer || '',
            'replacement': faqs.find(f => f.category === 'Returns')?.answer || '',
            'bulk': faqs.find(f => f.category === 'Pricing')?.answer || '',
            'discount': faqs.find(f => f.category === 'Pricing')?.answer || '',
            'track': faqs.find(f => f.question.includes('track'))?.answer || '',
            'review': faqs.find(f => f.category === 'Reviews')?.answer || '',
            'address': faqs.find(f => f.category === 'Account')?.answer || '',
            'contact': faqs.find(f => f.category === 'Contact')?.answer || ''
        };
        for (const [keyword, answer] of Object.entries(keywords)) {
            if (lowerQuery.includes(keyword) && answer) {
                return answer;
            }
        }
        return null;
    };
    const handleSendMessage = () => {
        if (!inputValue.trim())
            return;
        const userMessage = {
            id: messages.length + 1,
            text: inputValue,
            isUser: true,
            timestamp: new Date()
        };
        setMessages(prev => [...prev, userMessage]);
        setInputValue('');
        // Simulate bot thinking
        setTimeout(() => {
            const answer = findAnswer(inputValue);
            const botMessage = {
                id: messages.length + 2,
                text: answer || "I'm sorry, I couldn't find a specific answer to that question. Please try rephrasing or select one of the FAQ questions below. For more specific help, you can contact the seller directly.",
                isUser: false,
                timestamp: new Date()
            };
            setMessages(prev => [...prev, botMessage]);
        }, 500);
    };
    const handleFAQClick = (faq) => {
        const userMessage = {
            id: messages.length + 1,
            text: faq.question,
            isUser: true,
            timestamp: new Date()
        };
        setMessages(prev => [...prev, userMessage]);
        setTimeout(() => {
            const botMessage = {
                id: messages.length + 2,
                text: faq.answer,
                isUser: false,
                timestamp: new Date()
            };
            setMessages(prev => [...prev, botMessage]);
        }, 300);
    };
    const handleKeyPress = (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSendMessage();
        }
    };
    return (_jsxs(_Fragment, { children: [_jsx("button", { onClick: () => setIsOpen(!isOpen), style: {
                    position: 'fixed',
                    bottom: 20,
                    right: 20,
                    width: 60,
                    height: 60,
                    borderRadius: '50%',
                    backgroundColor: 'var(--primary)',
                    color: 'white',
                    border: 'none',
                    cursor: 'pointer',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '24px',
                    zIndex: 1000,
                    transition: 'transform 0.2s, box-shadow 0.2s'
                }, onMouseEnter: (e) => {
                    e.currentTarget.style.transform = 'scale(1.1)';
                    e.currentTarget.style.boxShadow = '0 6px 16px rgba(0,0,0,0.2)';
                }, onMouseLeave: (e) => {
                    e.currentTarget.style.transform = 'scale(1)';
                    e.currentTarget.style.boxShadow = '0 4px 12px rgba(0,0,0,0.15)';
                }, children: "\uD83D\uDCAC" }), isOpen && (_jsxs("div", { style: {
                    position: 'fixed',
                    bottom: 90,
                    right: 20,
                    width: 380,
                    height: 600,
                    maxHeight: '80vh',
                    backgroundColor: 'white',
                    borderRadius: '12px',
                    boxShadow: '0 8px 24px rgba(0,0,0,0.2)',
                    display: 'flex',
                    flexDirection: 'column',
                    zIndex: 1001,
                    overflow: 'hidden'
                }, children: [_jsxs("div", { style: {
                            backgroundColor: 'var(--primary)',
                            color: 'white',
                            padding: '16px',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            borderRadius: '12px 12px 0 0'
                        }, children: [_jsxs("div", { children: [_jsx("h3", { style: { margin: 0, fontSize: '18px' }, children: "Shopping Assistant" }), _jsx("p", { style: { margin: '4px 0 0 0', fontSize: '12px', opacity: 0.9 }, children: "We're here to help!" })] }), _jsx("button", { onClick: () => setIsOpen(false), style: {
                                    background: 'transparent',
                                    border: 'none',
                                    color: 'white',
                                    fontSize: '24px',
                                    cursor: 'pointer',
                                    padding: '4px 8px',
                                    borderRadius: '4px',
                                    transition: 'background 0.2s'
                                }, onMouseEnter: (e) => e.currentTarget.style.background = 'rgba(255,255,255,0.2)', onMouseLeave: (e) => e.currentTarget.style.background = 'transparent', children: "\u00D7" })] }), _jsxs("div", { style: {
                            flex: 1,
                            overflowY: 'auto',
                            padding: '16px',
                            backgroundColor: '#f5f5f5',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '12px'
                        }, children: [messages.map((message) => (_jsx("div", { style: {
                                    display: 'flex',
                                    justifyContent: message.isUser ? 'flex-end' : 'flex-start'
                                }, children: _jsx("div", { style: {
                                        maxWidth: '75%',
                                        padding: '10px 14px',
                                        borderRadius: '12px',
                                        backgroundColor: message.isUser ? 'var(--primary)' : 'white',
                                        color: message.isUser ? 'white' : 'var(--text)',
                                        boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
                                        wordWrap: 'break-word'
                                    }, children: message.text }) }, message.id))), _jsx("div", { ref: messagesEndRef })] }), _jsxs("div", { style: {
                            padding: '12px',
                            backgroundColor: 'white',
                            borderTop: '1px solid #e0e0e0',
                            maxHeight: '120px',
                            overflowY: 'auto'
                        }, children: [_jsx("p", { style: { margin: '0 0 8px 0', fontSize: '12px', fontWeight: 'bold', color: 'var(--muted)' }, children: "Quick FAQs:" }), _jsx("div", { style: { display: 'flex', flexDirection: 'column', gap: '4px' }, children: faqs.slice(0, 5).map((faq, idx) => (_jsx("button", { onClick: () => handleFAQClick(faq), style: {
                                        textAlign: 'left',
                                        padding: '6px 10px',
                                        backgroundColor: '#f0f0f0',
                                        border: 'none',
                                        borderRadius: '6px',
                                        cursor: 'pointer',
                                        fontSize: '12px',
                                        transition: 'background 0.2s'
                                    }, onMouseEnter: (e) => e.currentTarget.style.backgroundColor = '#e0e0e0', onMouseLeave: (e) => e.currentTarget.style.backgroundColor = '#f0f0f0', children: faq.question }, idx))) })] }), _jsxs("div", { style: {
                            padding: '12px',
                            backgroundColor: 'white',
                            borderTop: '1px solid #e0e0e0',
                            display: 'flex',
                            gap: '8px'
                        }, children: [_jsx("input", { ref: inputRef, type: "text", value: inputValue, onChange: (e) => setInputValue(e.target.value), onKeyPress: handleKeyPress, placeholder: "Type your question...", style: {
                                    flex: 1,
                                    padding: '10px',
                                    border: '1px solid #ddd',
                                    borderRadius: '20px',
                                    fontSize: '14px',
                                    outline: 'none'
                                } }), _jsx(Button, { onClick: handleSendMessage, disabled: !inputValue.trim(), style: {
                                    padding: '10px 20px',
                                    borderRadius: '20px',
                                    minWidth: 'auto'
                                }, children: "Send" })] })] }))] }));
}
