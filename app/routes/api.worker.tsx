import type { ActionFunctionArgs } from "react-router";
import { processNextJob } from "../lib/worker.server";

// Called by a scheduler (cron). Protected by a shared secret so the public cannot trigger jobs.
export const action = async ({ request }: ActionFunctionArgs) => {
  const secret = process.env.WORKER_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 });
  }
  const result = await processNextJob();
  return Response.json(result);
};
