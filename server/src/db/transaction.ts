import { Prisma } from "@prisma/client";
import { prisma, type Tx } from "./prisma.js";

/**
 * Write transactions run one at a time inside this process (SQLite is a single-writer database, so this
 * avoids SQLITE_BUSY storms) and retry on transient lock errors. This is only a performance/stability layer:
 * correctness still comes from (a) atomic conditional updates (`updateMany ... where status = X`) and
 * (b) the partial unique indexes on ACTIVE bookings, which hold even with several processes.
 */
let chain: Promise<unknown> = Promise.resolve();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const isTransient = (e: unknown) =>
  e instanceof Prisma.PrismaClientKnownRequestError && (e.code === "P2034" || e.code === "P1008");

export function runWriteTx<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  const run = async (): Promise<T> => {
    for (let attempt = 0; ; attempt++) {
      try {
        return await prisma.$transaction(fn, { maxWait: 10_000, timeout: 10_000 });
      } catch (e) {
        if (attempt < 3 && isTransient(e)) { await sleep(25 * (attempt + 1)); continue; }
        throw e;
      }
    }
  };
  const p = chain.then(run);
  chain = p.catch(() => undefined);
  return p;
}
