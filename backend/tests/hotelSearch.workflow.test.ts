import { TestWorkflowEnvironment } from '@temporalio/testing';
import { Worker } from '@temporalio/worker';
import { hotelSearchWorkflow } from '../src/workflows/hotelSearch.workflow';
import { HotelRate, SearchRequest } from '../src/types';

const sampleReq: SearchRequest = {
  city: 'Paris',
  checkIn: '2026-06-01',
  checkOut: '2026-06-05',
};

describe('hotelSearchWorkflow scenarios', () => {
  let testEnv: TestWorkflowEnvironment;

  beforeAll(async () => {
    testEnv = await TestWorkflowEnvironment.createTimeSkipping();
  });

  afterAll(async () => {
    await testEnv?.teardown();
  });

  async function runWithMocks(
    fetchSupplierA: () => Promise<HotelRate[]>,
    fetchSupplierB: () => Promise<HotelRate[]>
  ) {
    const worker = await Worker.create({
      connection: testEnv.nativeConnection,
      taskQueue: 'test-hotel-queue',
      workflowsPath: require.resolve('../src/workflows/hotelSearch.workflow'),
      activities: { fetchSupplierA, fetchSupplierB },
    });

    return await worker.runUntil(
      testEnv.client.workflow.execute(hotelSearchWorkflow, {
        args: [sampleReq],
        taskQueue: 'test-hotel-queue',
        workflowId: `test-${Math.random()}`,
      })
    );
  }

  test('Basic: Supplier A cheaper', async () => {
    const result = await runWithMocks(
      async () => [{ hotelId: '1', name: 'Hotel A', price: 100 }],
      async () => [{ hotelId: '2', name: 'Hotel B', price: 150 }]
    );
    expect(result).toEqual({ hotelId: '1', name: 'Hotel A', price: 100, supplier: 'Supplier A' });
  });

  test('Basic: Supplier B cheaper', async () => {
    const result = await runWithMocks(
      async () => [{ hotelId: '1', name: 'Hotel A', price: 200 }],
      async () => [{ hotelId: '2', name: 'Hotel B', price: 120 }]
    );
    expect(result).toEqual({ hotelId: '2', name: 'Hotel B', price: 120, supplier: 'Supplier B' });
  });

  test('Basic: Both return same rate -> deterministic pick (Supplier A)', async () => {
    const result = await runWithMocks(
      async () => [{ hotelId: '1', name: 'Hotel A', price: 150 }],
      async () => [{ hotelId: '2', name: 'Hotel B', price: 150 }]
    );
    expect(result?.supplier).toBe('Supplier A');
  });

  test('Basic: Supplier A fails, B succeeds -> return B', async () => {
    const result = await runWithMocks(
      async () => { throw new Error('A down'); },
      async () => [{ hotelId: '2', name: 'Hotel B', price: 130 }]
    );
    expect(result).toEqual({ hotelId: '2', name: 'Hotel B', price: 130, supplier: 'Supplier B' });
  });

  test('Basic: Both fail -> return error', async () => {
    let caughtError: any;
    try {
      await runWithMocks(
        async () => { throw new Error('A down'); },
        async () => { throw new Error('B down'); }
      );
    } catch (err) {
      caughtError = err;
    }
    expect(caughtError?.cause?.message).toContain('Both hotel suppliers failed to respond.');
  });

  test('Basic: One returns empty -> use available result', async () => {
    const result = await runWithMocks(
      async () => [],
      async () => [{ hotelId: '2', name: 'Hotel B', price: 140 }]
    );
    expect(result?.supplier).toBe('Supplier B');
  });

  test('Basic: Both return empty -> return null (No hotels found)', async () => {
    const result = await runWithMocks(
      async () => [],
      async () => []
    );
    expect(result).toBeNull();
  });

  test('Advanced: Supplier A fails 2x before success -> succeeds via retry policy', async () => {
    let attempts = 0;
    const result = await runWithMocks(
      async () => {
        attempts++;
        if (attempts <= 2) throw new Error('Transient error');
        return [{ hotelId: '1', name: 'Hotel A', price: 99 }];
      },
      async () => [{ hotelId: '2', name: 'Hotel B', price: 200 }]
    );
    expect(attempts).toBe(3);
    expect(result?.supplier).toBe('Supplier A');
  });

  test('Advanced: One supplier takes >5s -> timeout cancels slow activity, returns other', async () => {
    const result = await runWithMocks(
      async () => {
        await new Promise((r) => setTimeout(r, 8000));
        return [{ hotelId: '1', name: 'Slow Hotel', price: 50 }];
      },
      async () => [{ hotelId: '2', name: 'Fast Hotel', price: 160 }]
    );
    expect(result?.supplier).toBe('Supplier B');
  });

  test('Advanced: User cancels workflow mid-way -> stops gracefully', async () => {
    const worker = await Worker.create({
      connection: testEnv.nativeConnection,
      taskQueue: 'cancel-queue',
      workflowsPath: require.resolve('../src/workflows/hotelSearch.workflow'),
      activities: {
        fetchSupplierA: async () => new Promise((r) => setTimeout(() => r([]), 10000)),
        fetchSupplierB: async () => new Promise((r) => setTimeout(() => r([]), 10000)),
      },
    });

    await worker.runUntil(async () => {
      const handle = await testEnv.client.workflow.start(hotelSearchWorkflow, {
        args: [sampleReq],
        taskQueue: 'cancel-queue',
        workflowId: 'cancel-test-wf',
      });
      await handle.cancel();

      let caughtError: any;
      try {
        await handle.result();
      } catch (err) {
        caughtError = err;
      }
      expect(caughtError?.cause?.message || caughtError?.message).toMatch(/cancel/i);
    });
  });
});