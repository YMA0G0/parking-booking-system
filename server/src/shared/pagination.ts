import { z } from "zod";
const schema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});
export function parsePagination(query: unknown) {
  const { page, pageSize } = schema.parse(query ?? {});
  return { page, pageSize, skip: (page - 1) * pageSize, take: pageSize };
}
export const pageResult = <T>(items: T[], total: number, p: { page: number; pageSize: number }) => ({
  items, total, page: p.page, pageSize: p.pageSize,
});
