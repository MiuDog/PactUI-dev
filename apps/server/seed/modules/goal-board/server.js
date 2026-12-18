// 目標看板的伺服器程式：在 PactUI 的沙盒裡執行，只能用 ctx 提供的 Harness API。
"use strict";

const PLAN = "計劃";
const TODO = "代辦";
const DOING = "進行";
const DONE = "完成";

async function lastRank(ctx, state) {
  const cards = await ctx.records.list({ collection: "card", state });
  const ranks = cards.map((c) => c.data.rank).filter(Boolean).sort();
  return ranks.length ? ranks[ranks.length - 1] : null;
}

async function rankFor(ctx, input, state) {
  const near = async (id) => (id ? (await ctx.records.get(id))?.data.rank ?? null : null);
  if (input.before || input.after) return ctx.util.rankBetween(await near(input.after), await near(input.before));
  return ctx.util.rankBetween(await lastRank(ctx, state), null);
}

async function card(ctx, id) {
  const c = await ctx.records.get(id);
  if (!c) throw Object.assign(new Error("card not found"), { code: "not_found" });
  return c;
}

module.exports = {
  actions: {
    async create_card(input, ctx) {
      const rank = await rankFor(ctx, {}, PLAN);
      return ctx.records.create(
        "card",
        {
          title: input.title,
          prompt: input.prompt,
          taskId: null,
          workerId: input.workerId || null,
          notBefore: input.notBefore || null,
          dispatchId: null,
          runId: null,
          error: null,
          rank,
        },
        PLAN,
      );
    },

    async move(input, ctx) {
      const c = await card(ctx, input.recordId);
      const patch = { rank: await rankFor(ctx, input, input.to) };
      const from = c.state;
      if (input.to === TODO && (from !== TODO || c.data.error)) {
        // 排進執行者的佇列；沒指定就用預設執行者。
        const d = await ctx.dispatch.create({
          prompt: c.data.prompt,
          workerId: c.data.workerId || undefined,
          notBefore: c.data.notBefore || null,
          recordId: c.id,
        });
        Object.assign(patch, { dispatchId: d.id, runId: null, error: null });
      } else if (input.to === PLAN && c.data.dispatchId) {
        const d = await ctx.dispatch.get(c.data.dispatchId);
        if (d && d.status === "queued") await ctx.dispatch.cancel(d.id);
        else if (d && d.status === "running") {
          throw Object.assign(new Error("the dispatch has started; cancel its run first"), { code: "dispatch_started", details: { runId: d.runId } });
        }
        Object.assign(patch, { dispatchId: null, error: null });
      }
      await ctx.records.update(c.id, patch);
      return ctx.records.setState(c.id, input.to);
    },

    async assign(input, ctx) {
      const c = await card(ctx, input.recordId);
      const workerId = input.workerId || null;
      if (c.data.dispatchId) {
        const d = await ctx.dispatch.get(c.data.dispatchId);
        if (d && d.status === "queued" && workerId) await ctx.dispatch.update(d.id, { workerId });
      }
      return ctx.records.update(c.id, { workerId });
    },
  },

  // 派工的進度帶動卡片。
  on: {
    async "dispatch.started"(event, ctx) {
      const c = await ctx.records.find("card", "dispatchId", event.payload.dispatchId);
      if (!c) return;
      await ctx.records.update(c.id, { runId: event.payload.runId, error: null });
      await ctx.records.setState(c.id, DOING);
    },
    async "dispatch.finished"(event, ctx) {
      const c = await ctx.records.find("card", "dispatchId", event.payload.dispatchId);
      if (c) await ctx.records.setState(c.id, DONE);
    },
    async "dispatch.failed"(event, ctx) {
      const c = await ctx.records.find("card", "dispatchId", event.payload.dispatchId);
      if (!c) return;
      await ctx.records.update(c.id, { error: event.payload.error.message });
      await ctx.records.setState(c.id, TODO);
    },
  },
};
