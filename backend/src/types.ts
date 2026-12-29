export interface SearchRequest {
  city: string;
  checkIn: string;
  checkOut: string;
  simulationMode?: 'normal' | 'delayA' | 'failA' | 'failBoth' | 'emptyBoth' | 'flakyA';
}

export interface HotelRate {
  hotelId: string;
  name: string;
  price: number;
}

export interface BestRateResult {
  hotelId: string;
  name: string;
  price: number;
  supplier: 'Supplier A' | 'Supplier B';
}
