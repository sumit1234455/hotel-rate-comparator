import { Worker } from '@temporalio/worker';
import * as activities from './activities/suppliers.activity';

async function run() {
  const worker = await Worker.create({
    workflowsPath: require.resolve('./workflows/hotelSearch.workflow'),
    activities,
    taskQueue: 'hotel-search-queue',
  });

  console.log('Temporal Worker started on task queue: hotel-search-queue');
  await worker.run();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
