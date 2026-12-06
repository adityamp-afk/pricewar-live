const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json());

const activeCarts = new Map();

// Serve static PWA files
app.get('/manifest.json', (req, res) => res.sendFile(path.join(__dirname, 'manifest.json')));
app.get('/sw.js', (req, res) => res.sendFile(path.join(__dirname, 'sw.js')));
app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'index.html')));
app.get('/brand', (req, res) => res.sendFile(path.join(__dirname, 'dashboard.html')));

// 1. Shopper Phone posts live cart / shared link
app.post('/api/cart-intent', (req, res) => {
  const sessionId = req.body.sessionId || `CART-${Math.floor(1000 + Math.random() * 9000)}`;
  const existing = activeCarts.get(sessionId);

  const cartSession = {
    sessionId,
    timestamp: new Date().toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata' }),
    deviceModel: req.body.deviceModel || 'Android Device',
    city: 'Bengaluru',
    productQuery: req.body.productQuery || 'Unknown Item',
    lowestCompetitorApp: req.body.lowestCompetitorApp || 'Myntra',
    lowestCompetitorPrice: req.body.lowestCompetitorPrice || 1499,
    cartValueINR: req.body.cartValueINR || 1599,
    brandCounterOffer: existing?.brandCounterOffer || null
  };

  activeCarts.set(sessionId, cartSession);
  res.json({ status: 'live', sessionId });
});

// 2. Shopper Phone polls every 1.5s for live Brand Counter-Offer
app.get('/api/cart-status/:sessionId', (req, res) => {
  const session = activeCarts.get(req.params.sessionId);
  if (!session) return res.status(404).json({ error: 'Not found' });
  res.json(session);
});

// 3. Brand Control Room reads all active carts
app.get('/api/brand/live-carts', (req, res) => {
  res.json(Array.from(activeCarts.values()).reverse());
});

// 4. Brand Control Room pushes winning coupon to Shopper Phone
app.post('/api/brand/counter-offer', (req, res) => {
  const { sessionId, brandName, offerPrice, promoCode } = req.body;
  const session = activeCarts.get(sessionId);
  if (!session) return res.status(404).json({ error: 'Expired' });

  session.brandCounterOffer = {
    brandName: brandName || 'Official Brand D2C',
    offerPrice: Number(offerPrice),
    promoCode: promoCode || 'BEAT250',
    checkoutUrl: `https://www.google.com/search?q=${encodeURIComponent(session.productQuery + ' official store')}`
  };

  activeCarts.set(sessionId, session);
  res.json({ status: 'pushed', session });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`PriceWar Live running on port ${PORT}`));
