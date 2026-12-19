// 點子板的伺服器程式：在 PactUI 的沙盒裡執行，只能用 ctx 提供的 Harness API。
"use strict";

async function idea(ctx, id) {
  const r = await ctx.records.get(id);
  if (!r) throw Object.assign(new Error("idea not found"), { code: "not_found" });
  return r;
}

module.exports = {
  actions: {
    async create_idea(input, ctx) {
      const all = await ctx.records.list({ collection: "idea" });
      const last = all.map((r) => r.data.rank).filter(Boolean).sort().pop() || null;
      return ctx.records.create("idea", {
        title: input.title,
        note: input.note || "",
        votes: 0,
        x: typeof input.x === "number" ? input.x : 40 + (all.length % 5) * 160,
        y: typeof input.y === "number" ? input.y : 40 + Math.floor(all.length / 5) * 110,
        rank: await ctx.util.rankBetween(last, null),
      });
    },
    async move(input, ctx) {
      await idea(ctx, input.recordId);
      return ctx.records.setState(input.recordId, input.to);
    },
    async vote(input, ctx) {
      const r = await idea(ctx, input.recordId);
      return ctx.records.update(r.id, { votes: (r.data.votes || 0) + 1 });
    },
    async place(input, ctx) {
      await idea(ctx, input.recordId);
      return ctx.records.update(input.recordId, { x: Math.round(input.x), y: Math.round(input.y) });
    },
  },
};
