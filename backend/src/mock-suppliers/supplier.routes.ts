import { Router, Request, Response } from 'express';
import { HotelRate } from '../types';

export const supplierRouter = Router();

let flakyACount = 0;
const delay = (ms: number) => new Promise((res) => setTimeout(res, ms));

supplierRouter.get('/supplierA/hotels', async (req: Request, res: Response) => {
  const { city, mode } = req.query;

  if (mode === 'delayA') {
    await delay(7000);
  } else {
    await delay(300);
  }

  if (mode === 'failA' || mode === 'failBoth') {
    return res.status(500).json({ error: 'Supplier A Internal Server Error' });
  }

  if (mode === 'flakyA') {
    flakyACount++;
    if (flakyACount % 3 !== 0) {
      return res.status(503).json({ error: 'Supplier A temporary failure' });
    }
  }

  if (mode === 'emptyBoth') {
    return res.json([]);
  }

  const hotels: HotelRate[] = [
    { hotelId: 'h1', name: `Grand ${city || 'City'} Plaza`, price: 180 },
    { hotelId: 'h2', name: `${city || 'City'} Central Inn`, price: 145 },
  ];
  res.json(hotels);
});

supplierRouter.get('/supplierB/hotels', async (req: Request, res: Response) => {
  const { city, mode } = req.query;

  await delay(400);

  if (mode === 'failBoth') {
    return res.status(500).json({ error: 'Supplier B Internal Server Error' });
  }

  if (mode === 'emptyBoth') {
    return res.json([]);
  }

  const hotels: HotelRate[] = [
    { hotelId: 'h1', name: `Grand ${city || 'City'} Plaza`, price: 165 },
    { hotelId: 'h3', name: `Budget Stay ${city || 'City'}`, price: 130 },
  ];
  res.json(hotels);
});
