import { proxyActivities, ApplicationFailure, isCancellation } from '@temporalio/workflow';
import type * as activities from '../activities/suppliers.activity';
import { BestRateResult, HotelRate, SearchRequest } from '../types';

const { fetchSupplierA, fetchSupplierB } = proxyActivities<typeof activities>({
  startToCloseTimeout: '5 seconds',
  retry: {
    initialInterval: '500ms',
    backoffCoefficient: 2,
    maximumAttempts: 3,
  },
});

export async function hotelSearchWorkflow(req: SearchRequest): Promise<BestRateResult | null> {
  const [resA, resB] = await Promise.allSettled([
    fetchSupplierA(req),
    fetchSupplierB(req),
  ]);

  if (
    (resA.status === 'rejected' && isCancellation(resA.reason)) ||
    (resB.status === 'rejected' && isCancellation(resB.reason))
  ) {
    throw ApplicationFailure.nonRetryable('Workflow was cancelled.');
  }

  const hotelsA: BestRateResult[] =
    resA.status === 'fulfilled' && Array.isArray(resA.value)
      ? resA.value.map((h) => ({ ...h, supplier: 'Supplier A' as const }))
      : [];

  const hotelsB: BestRateResult[] =
    resB.status === 'fulfilled' && Array.isArray(resB.value)
      ? resB.value.map((h) => ({ ...h, supplier: 'Supplier B' as const }))
      : [];

  if (resA.status === 'rejected' && resB.status === 'rejected') {
    throw ApplicationFailure.nonRetryable('Both hotel suppliers failed to respond.');
  }

  const allHotels = [...hotelsA, ...hotelsB];

  if (allHotels.length === 0) {
    return null;
  }

  return allHotels.reduce((cheapest, current) => {
    if (current.price < cheapest.price) {
      return current;
    }
    return cheapest;
  });
}