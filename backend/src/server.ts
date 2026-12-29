import express, { Request, Response } from 'express';
import cors from 'cors';
import { Connection, Client } from '@temporalio/client';
import { randomUUID } from 'crypto';
import { supplierRouter } from './mock-suppliers/supplier.routes';
import { hotelSearchWorkflow } from './workflows/hotelSearch.workflow';
import { SearchRequest } from './types';

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());
app.use(supplierRouter);

let temporalClient: Client;

async function initTemporal() {
  const connection = await Connection.connect({ address: process.env.TEMPORAL_ADDRESS || 'localhost:7233' });
  temporalClient = new Client({ connection });
}

app.post('/api/search-hotels', async (req: Request, res: Response) => {
  const { city, checkIn, checkOut, simulationMode } = req.body as SearchRequest;

  if (!city || !checkIn || !checkOut) {
    return res.status(400).json({ error: 'city, checkIn, and checkOut are required.' });
  }

  const workflowId = `hotel-search-${randomUUID()}`;

  try {
    const handle = await temporalClient.workflow.start(hotelSearchWorkflow, {
      args: [{ city, checkIn, checkOut, simulationMode }],
      taskQueue: 'hotel-search-queue',
      workflowId,
    });

    req.on('close', async () => {
      if (!res.writableEnded) {
        try {
          await handle.cancel();
        } catch {}
      }
    });

    const result = await handle.result();

    if (!result) {
      return res.status(200).json({ message: 'No hotels found', data: null });
    }

    return res.status(200).json({ data: result });
  } catch (err: any) {
    console.error('Workflow failed:', err.message);
    return res.status(502).json({ error: err.message || 'Failed to fetch hotel rates' });
  }
});

initTemporal()
  .then(() => {
    app.listen(PORT, () => console.log(`Backend server running on http://localhost:${PORT}`));
  })
  .catch((err) => {
    console.error('Failed to connect to Temporal:', err);
    process.exit(1);
  });
