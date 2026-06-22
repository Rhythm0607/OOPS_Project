import { Router } from 'express';
import { router as auth } from './auth.js';
import { router as items } from './items.js';
import { router as orders } from './orders.js';
import { router as cart } from './cart.js';
import { router as users } from './users.js';
import { router as quotes } from './quotes.js';
import { router as contacts } from './contacts.js';
import { router as search } from './search.js';
import { router as shops } from './shops.js';
import { router as payment } from './payment.js';
import { router as feedback } from './feedback.js';
import { router as upload } from './upload.js';

export const router = Router();

router.use('/auth', auth);
router.use('/items', items);
router.use('/orders', orders);
router.use('/cart', cart);
router.use('/users', users);
router.use('/quotes', quotes);
router.use('/contacts', contacts);
router.use('/search', search);
router.use('/shops', shops);
router.use('/payment', payment);
router.use('/feedback', feedback);
router.use('/upload', upload);
