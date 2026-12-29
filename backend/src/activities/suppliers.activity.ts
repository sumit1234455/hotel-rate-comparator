import axios from 'axios';
import { Context } from '@temporalio/activity';
import { HotelRate, SearchRequest } from '../types';

const BASE_URL = process.env.SUPPLIER_BASE_URL || 'http://localhost:4000';

export async function fetchSupplierA(req: SearchRequest): Promise<HotelRate[]> {
  const { cancellationSignal } = Context.current();
  const response = await axios.get<HotelRate[]>(`${BASE_URL}/supplierA/hotels`, {
    params: { city: req.city, checkIn: req.checkIn, checkOut: req.checkOut, mode: req.simulationMode },
    signal: cancellationSignal,
  });
  return response.data;
}

export async function fetchSupplierB(req: SearchRequest): Promise<HotelRate[]> {
  const { cancellationSignal } = Context.current();
  const response = await axios.get<HotelRate[]>(`${BASE_URL}/supplierB/hotels`, {
    params: { city: req.city, checkIn: req.checkIn, checkOut: req.checkOut, mode: req.simulationMode },
    signal: cancellationSignal,
  });
  return response.data;
}
